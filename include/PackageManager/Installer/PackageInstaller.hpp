#ifndef PM_PACKAGE_INSTALLER_HPP
#define PM_PACKAGE_INSTALLER_HPP

#include "../Models/Package.hpp"
#include "../Storage/InstalledRegistry.hpp"
#include "RollbackJournal.hpp"

#include <expected>
#include <filesystem>
#include <string>

class PackageInstaller {
private:
    std::filesystem::path sandbox_root;

public:
    PackageInstaller(std::filesystem::path sandbox_dir);

    // Установка пакета в песочницу с проверкой реестра и транзакционным откатом
    std::expected<void, std::string> install(const Package& pkg, InstalledRegistry& registry);

    // Физическое удаление файлов пакета из песочницы и снятие с учета в реестре
    std::expected<void, std::string> uninstall(const std::string& package_name, InstalledRegistry& registry);

    // Очистка всей песочницы (для тестов и сброса системы)
    std::expected<void, std::string> clean_sandbox();

    // Геттеры и вспомогательные методы
    const std::filesystem::path& get_sandbox_root() const;
    bool is_sandbox_empty() const;
};

#endif // PM_PACKAGE_INSTALLER_HPP
