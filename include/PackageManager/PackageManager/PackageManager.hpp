#ifndef PM_PACKAGE_MANAGER_HPP
#define PM_PACKAGE_MANAGER_HPP

#include "../Models/Package.hpp"
#include "../Models/Requirement.hpp"
#include "../Catalog/PackageCatalog.hpp"
#include "../Storage/InstalledRegistry.hpp"
#include "../Resolver/DependencyResolver.hpp"
#include "../Installer/PackageInstaller.hpp"

#include <expected>
#include <filesystem>
#include <string>

class PackageManager {
private:
    PackageCatalog catalog;
    InstalledRegistry registry;
    PackageInstaller installer;
    std::filesystem::path state_file;

public:
    PackageManager(std::filesystem::path sandbox_dir = "./sandbox",
                   std::filesystem::path state_file_name = "registry.db");

    // Построение плана установки
    std::expected<ResolutionPlan, std::string> plan_install(const std::string& package_name);
    std::expected<ResolutionPlan, std::string> plan_install(const Requirement& req);

    // Исполнение утверждённого плана (вытеснение старых пакетов + физическая установка)
    std::expected<void, std::string> execute_plan(const ResolutionPlan& plan);

    // Полный пайплайн установки
    std::expected<void, std::string> install(const std::string& package_name);
    std::expected<void, std::string> install(const Requirement& req);

    // Полный пайплайн удаления
    std::expected<void, std::string> uninstall(const std::string& package_name);

    // Построение плана каскадного удаления и его исполнение
    std::expected<RemovalPlan, std::string> plan_remove(const std::string& package_name) const;
    std::expected<mutable_array_sequence<std::string>, std::string> uninstall_cascade(
        const std::string& package_name, bool remove_unused_deps = false);
    std::expected<mutable_array_sequence<std::string>, std::string> uninstall_all();

    // Сохранение и загрузка состояния базы данных с диска
    std::expected<void, std::string> save_state();
    std::expected<void, std::string> load_state();

    // Получение графов плана
    DirectedGraph<std::string, int> get_dependency_graph(const ResolutionPlan& plan) const;
    UndirectedGraph<std::string, int> get_conflict_graph(const ResolutionPlan& plan) const;

    // Геттеры компонентов
    PackageCatalog& get_catalog();
    const PackageCatalog& get_catalog() const;

    InstalledRegistry& get_registry();
    const InstalledRegistry& get_registry() const;

    PackageInstaller& get_installer();
    const PackageInstaller& get_installer() const;
};

#endif // PM_PACKAGE_MANAGER_HPP
