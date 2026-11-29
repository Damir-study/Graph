#include "../../../include/PackageManager/Installer/PackageInstaller.hpp"

#include <fstream>
#include <system_error>

PackageInstaller::PackageInstaller(std::filesystem::path sandbox_dir)
    : sandbox_root(std::move(sandbox_dir)) {
    std::error_code ec;
    std::filesystem::create_directories(sandbox_root, ec);
}

std::expected<void, std::string> PackageInstaller::install(const Package& pkg, InstalledRegistry& registry) {
    auto val_res = pkg.validate();
    if (!val_res) return std::unexpected(val_res.error());

    const auto& files = pkg.get_files();
    const auto& replaces = pkg.get_replaces();

    // 1. Предварительная проверка прав на пути файлов по реестру
    for (int i = 0; i < files.get_length(); ++i) {
        if (registry.has_file_owner(files[i].path)) {
            auto owner = registry.get_file_owner(files[i].path);
            if (owner && *owner != pkg.get_name()) {
                bool allowed = false;
                for (int r = 0; r < replaces.get_length(); ++r) {
                    if (replaces[r] == *owner) {
                        allowed = true;
                        break;
                    }
                }
                if (!allowed) {
                    return std::unexpected("Путь к файлу '" + files[i].path + "' уже занят установленным пакетом '" + *owner + "'");
                }
            }
        }
    }

    RollbackJournal journal;
    std::error_code ec;

    // 2. Развертывание файлов пакета в песочнице
    for (int i = 0; i < files.get_length(); ++i) {
        const PackageFile& file = files[i];
        std::filesystem::path target_path = sandbox_root / file.path;

        // Создаем недостающие промежуточные папки и регистрируем их в журнале
        std::filesystem::path current_dir = target_path.parent_path();
        mutable_array_sequence<std::filesystem::path> new_dirs;

        while (!current_dir.empty() && current_dir != sandbox_root && !std::filesystem::exists(current_dir, ec)) {
            new_dirs.append(current_dir);
            current_dir = current_dir.parent_path();
        }

        // Создаем папки от корня к целевому каталогу
        for (int d = new_dirs.get_length() - 1; d >= 0; --d) {
            std::filesystem::create_directory(new_dirs[d], ec);
            if (ec) {
                journal.rollback();
                return std::unexpected("Не удалось создать директорию '" + new_dirs[d].string() + "': " + ec.message());
            }
            journal.record_directory(new_dirs[d]);
        }

        // Записываем файл на диск
        std::ofstream out(target_path, std::ios::binary);
        if (!out.is_open()) {
            journal.rollback();
            return std::unexpected("Не удалось создать файл на диске: " + target_path.string());
        }

        out.write(file.content.data(), static_cast<std::streamsize>(file.content.size()));
        out.close();

        journal.record_file(target_path);

        // Если файл помечен как исполняемый — выставляем права chmod +x (0755)
        if (file.executable) {
            std::filesystem::permissions(
                target_path,
                std::filesystem::perms::owner_all |
                std::filesystem::perms::group_read | std::filesystem::perms::group_exec |
                std::filesystem::perms::others_read | std::filesystem::perms::others_exec,
                std::filesystem::perm_options::replace,
                ec
            );
            if (ec) {
                journal.rollback();
                return std::unexpected("Не удалось задать права доступа файлу '" + target_path.string() + "': " + ec.message());
            }
        }
    }

    // 3. Фиксация в реестре установленных пакетов
    auto reg_res = registry.record_install(pkg);
    if (!reg_res) {
        journal.rollback();
        return std::unexpected(reg_res.error());
    }

    // 4. Транзакция успешна — закрываем журнал (файлы сохраняются)
    journal.commit();
    return {};
}

std::expected<void, std::string> PackageInstaller::uninstall(const std::string& package_name, InstalledRegistry& registry) {
    if (!registry.is_installed(package_name)) {
        return std::unexpected("Пакет '" + package_name + "' не установлен в системе");
    }

    auto pkg_res = registry.get_installed(package_name);
    if (!pkg_res) {
        return std::unexpected(pkg_res.error());
    }

    const Package& pkg = *pkg_res;
    const auto& files = pkg.get_files();
    std::error_code ec;

    // 1. Физическое удаление файлов с диска
    for (int i = 0; i < files.get_length(); ++i) {
        std::filesystem::path target_path = sandbox_root / files[i].path;
        if (std::filesystem::exists(target_path, ec)) {
            std::filesystem::remove(target_path, ec);
        }

        // Очищаем пустые родительские каталоги вплоть до корня песочницы
        std::filesystem::path parent = target_path.parent_path();
        while (!parent.empty() && parent != sandbox_root) {
            if (std::filesystem::exists(parent, ec) && std::filesystem::is_empty(parent, ec)) {
                std::filesystem::remove(parent, ec);
                parent = parent.parent_path();
            } else {
                break;
            }
        }
    }

    // 2. Снятие с учета в реестре
    auto rem_res = registry.record_remove(package_name);
    if (!rem_res) {
        return std::unexpected(rem_res.error());
    }

    return {};
}

std::expected<void, std::string> PackageInstaller::clean_sandbox() {
    std::error_code ec;
    if (std::filesystem::exists(sandbox_root, ec)) {
        std::filesystem::remove_all(sandbox_root, ec);
        if (ec) {
            return std::unexpected("Ошибка очистки песочницы: " + ec.message());
        }
    }
    std::filesystem::create_directories(sandbox_root, ec);
    return {};
}

const std::filesystem::path& PackageInstaller::get_sandbox_root() const {
    return sandbox_root;
}

bool PackageInstaller::is_sandbox_empty() const {
    std::error_code ec;
    if (!std::filesystem::exists(sandbox_root, ec)) return true;
    return std::filesystem::is_empty(sandbox_root, ec);
}
