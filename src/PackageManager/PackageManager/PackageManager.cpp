#include "../../../include/PackageManager/PackageManager/PackageManager.hpp"

#include <fstream>
#include <system_error>

PackageManager::PackageManager(std::filesystem::path sandbox_dir, std::filesystem::path state_file_name)
    : catalog(),
      registry(),
      installer(sandbox_dir),
      state_file(sandbox_dir / state_file_name) {
    // При создании пробуем восстановить состояние реестра, если файл уже существует
    load_state();
}

std::expected<ResolutionPlan, std::string> PackageManager::plan_install(const std::string& package_name) {
    DependencyResolver resolver(catalog, registry);
    return resolver.resolve_install(package_name);
}

std::expected<ResolutionPlan, std::string> PackageManager::plan_install(const Requirement& req) {
    DependencyResolver resolver(catalog, registry);
    return resolver.resolve_install(req);
}

std::expected<void, std::string> PackageManager::execute_plan(const ResolutionPlan& plan) {
    // 1. Сначала удаляем вытесняемые устаревшие пакеты
    for (int i = 0; i < plan.remove_order.get_length(); ++i) {
        const std::string& old_pkg = plan.remove_order[i];
        if (registry.is_installed(old_pkg)) {
            auto uninst_res = installer.uninstall(old_pkg, registry);
            if (!uninst_res) return uninst_res;
        }
    }

    // 2. Устанавливаем новые пакеты по топологическому порядку
    for (int i = 0; i < plan.install_order.get_length(); ++i) {
        const Package& pkg = plan.install_order[i];
        auto inst_res = installer.install(pkg, registry);
        if (!inst_res) return inst_res;
    }

    // 3. Сохраняем обновленное состояние реестра на диск
    save_state();
    return {};
}

std::expected<void, std::string> PackageManager::install(const std::string& package_name) {
    auto plan_res = plan_install(package_name);
    if (!plan_res) {
        return std::unexpected(plan_res.error());
    }
    return execute_plan(*plan_res);
}

std::expected<void, std::string> PackageManager::install(const Requirement& req) {
    auto plan_res = plan_install(req);
    if (!plan_res) {
        return std::unexpected(plan_res.error());
    }
    return execute_plan(*plan_res);
}

std::expected<void, std::string> PackageManager::uninstall(const std::string& package_name) {
    DependencyResolver resolver(catalog, registry);
    auto rem_res = resolver.resolve_remove(package_name);
    if (!rem_res) {
        return std::unexpected(rem_res.error());
    }

    auto uninst_res = installer.uninstall(package_name, registry);
    if (!uninst_res) return uninst_res;

    save_state();
    return {};
}

std::expected<RemovalPlan, std::string> PackageManager::plan_remove(const std::string& package_name) const {
    DependencyResolver resolver(catalog, registry);
    return resolver.resolve_remove_cascade(package_name);
}

std::expected<mutable_array_sequence<std::string>, std::string> PackageManager::uninstall_cascade(
    const std::string& package_name, bool remove_unused_deps) {
    DependencyResolver resolver(catalog, registry);
    auto plan_res = resolver.resolve_remove_cascade(package_name);
    if (!plan_res) {
        return std::unexpected(plan_res.error());
    }

    mutable_array_sequence<std::string> removed;
    const RemovalPlan& plan = *plan_res;

    // 1. Удаляем зависимые пакеты и сам целевой пакет в топологическом порядке
    for (int i = 0; i < plan.remove_order.get_length(); ++i) {
        const std::string& name = plan.remove_order[i].get_name();
        if (registry.is_installed(name)) {
            auto uninst_res = installer.uninstall(name, registry);
            if (!uninst_res) {
                save_state();
                return std::unexpected(uninst_res.error());
            }
            removed.append(name);
        }
    }

    // 2. Опционально удаляем осиротевшие зависимости, оставшиеся без потребителей
    if (remove_unused_deps) {
        for (int i = 0; i < plan.unused_deps.get_length(); ++i) {
            const std::string& dep_name = plan.unused_deps[i].get_name();
            if (registry.is_installed(dep_name)) {
                auto uninst_res = installer.uninstall(dep_name, registry);
                if (!uninst_res) {
                    save_state();
                    return std::unexpected(uninst_res.error());
                }
                removed.append(dep_name);
            }
        }
    }

    save_state();
    return removed;
}

std::expected<mutable_array_sequence<std::string>, std::string> PackageManager::uninstall_all() {
    mutable_array_sequence<std::string> removed;

    // Удаляем пакеты в обратном порядке зависимостей (листья первыми), пока реестр не станет пустым
    while (registry.get_count() > 0) {
        const auto& names = registry.get_installed_names();
        bool progress = false;

        for (int i = 0; i < names.get_length(); ++i) {
            const std::string candidate = names[i];
            DependencyResolver resolver(catalog, registry);
            if (resolver.resolve_remove(candidate)) {
                auto uninst_res = installer.uninstall(candidate, registry);
                if (!uninst_res) {
                    save_state();
                    return std::unexpected(uninst_res.error());
                }
                removed.append(candidate);
                progress = true;
                break; // Перезапуск цикла после модификации installed_names
            }
        }

        // Защита от гипотетических циклов: удаляем первый оставшийся узел напрямую
        if (!progress && names.get_length() > 0) {
            const std::string fallback = names[0];
            auto uninst_res = installer.uninstall(fallback, registry);
            if (!uninst_res) {
                save_state();
                return std::unexpected(uninst_res.error());
            }
            removed.append(fallback);
        }
    }

    save_state();
    return removed;
}

std::expected<void, std::string> PackageManager::save_state() {
    std::string data = registry.serialize();
    std::ofstream out(state_file, std::ios::binary);
    if (!out.is_open()) {
        return std::unexpected("Не удалось открыть файл для сохранения базы: " + state_file.string());
    }
    out.write(data.data(), static_cast<std::streamsize>(data.size()));
    out.close();
    return {};
}

std::expected<void, std::string> PackageManager::load_state() {
    std::error_code ec;
    if (!std::filesystem::exists(state_file, ec)) {
        return {}; // Файла ещё нет — чистый старт
    }

    std::ifstream in(state_file, std::ios::binary);
    if (!in.is_open()) {
        return std::unexpected("Не удалось открыть файл базы для чтения: " + state_file.string());
    }

    std::string data((std::istreambuf_iterator<char>(in)), {});
    auto des_res = InstalledRegistry::deserialize(data);
    if (!des_res) {
        return std::unexpected(des_res.error());
    }

    registry = std::move(*des_res);
    return {};
}

DirectedGraph<std::string, int> PackageManager::get_dependency_graph(const ResolutionPlan& plan) const {
    DependencyResolver resolver(catalog, registry);
    return resolver.build_dependency_graph(plan);
}

UndirectedGraph<std::string, int> PackageManager::get_conflict_graph(const ResolutionPlan& plan) const {
    DependencyResolver resolver(catalog, registry);
    return resolver.build_conflict_graph(plan);
}

PackageCatalog& PackageManager::get_catalog() { return catalog; }
const PackageCatalog& PackageManager::get_catalog() const { return catalog; }

InstalledRegistry& PackageManager::get_registry() { return registry; }
const InstalledRegistry& PackageManager::get_registry() const { return registry; }

PackageInstaller& PackageManager::get_installer() { return installer; }
const PackageInstaller& PackageManager::get_installer() const { return installer; }
