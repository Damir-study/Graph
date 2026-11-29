#ifndef PM_DEPENDENCY_RESOLVER_HPP
#define PM_DEPENDENCY_RESOLVER_HPP

#include "../Models/Package.hpp"
#include "../Models/Requirement.hpp"
#include "../Models/Version.hpp"
#include "../Catalog/PackageCatalog.hpp"
#include "../Storage/InstalledRegistry.hpp"
#include "../../Graph/DirectedGraph.hpp"
#include "../../Graph/UndirectedGraph.hpp"
#include "../../../Sequence/mutable_array_sequence.h"

#include <expected>
#include <string>

// План выполнения установки
struct ResolutionPlan {
    mutable_array_sequence<Package> install_order;     // Пакеты в порядке топологической установки (зависимости раньше)
    mutable_array_sequence<std::string> remove_order;  // Пакеты, которые должны быть вытеснены/удалены (по replaces)
};

// План каскадного удаления пакета
struct RemovalPlan {
    std::string target_package;
    mutable_array_sequence<Package> remove_order;        // Пакеты для удаления в топологическом порядке (зависимые раньше целевого)
    mutable_array_sequence<Package> dependent_packages;  // Зависимые от целевого пакеты (будут удалены каскадно)
    mutable_array_sequence<Package> unused_deps;         // Зависимости, которые останутся неиспользуемыми (опциональное удаление)
};

class DependencyResolver {
private:
    const PackageCatalog& catalog;
    const InstalledRegistry& registry;

public:
    DependencyResolver(const PackageCatalog& catalog, const InstalledRegistry& registry);

    // Вычисление плана установки по имени, требованию или готовому пакету
    std::expected<ResolutionPlan, std::string> resolve_install(const std::string& package_name);
    std::expected<ResolutionPlan, std::string> resolve_install(const Requirement& root_req);
    std::expected<ResolutionPlan, std::string> resolve_install(const Package& target_pkg);

    // Проверка возможности безопасного удаления (с проверкой, что от пакета никто не зависит)
    std::expected<void, std::string> resolve_remove(const std::string& package_name);

    // Вычисление плана каскадного удаления (включая все пакеты, зависящие от целевого, и осиротевшие зависимости)
    std::expected<RemovalPlan, std::string> resolve_remove_cascade(const std::string& package_name) const;

    // Построение графов
    DirectedGraph<std::string, int> build_dependency_graph(const ResolutionPlan& plan) const;
    UndirectedGraph<std::string, int> build_conflict_graph(const ResolutionPlan& plan) const;
};

#endif // PM_DEPENDENCY_RESOLVER_HPP
