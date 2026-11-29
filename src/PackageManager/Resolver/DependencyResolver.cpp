#include "../../../include/PackageManager/Resolver/DependencyResolver.hpp"

DependencyResolver::DependencyResolver(const PackageCatalog& catalog, const InstalledRegistry& registry)
    : catalog(catalog), registry(registry) {}

std::expected<ResolutionPlan, std::string> DependencyResolver::resolve_install(const std::string& package_name) {
    auto req_res = Requirement::parse(package_name);
    if (!req_res) {
        return std::unexpected(req_res.error());
    }
    return resolve_install(*req_res);
}

std::expected<ResolutionPlan, std::string> DependencyResolver::resolve_install(const Requirement& root_req) {
    auto match_res = catalog.find_best_match(root_req);
    if (!match_res) {
        return std::unexpected(match_res.error());
    }
    return resolve_install(*match_res);
}

std::expected<ResolutionPlan, std::string> DependencyResolver::resolve_install(const Package& target_pkg) {
    auto val_res = target_pkg.validate();
    if (!val_res) return std::unexpected(val_res.error());

    // 0. Проверяем, не установлен ли уже сам целевой пакет той же версии
    if (registry.is_installed(target_pkg.get_name())) {
        auto inst_pkg_res = registry.get_installed(target_pkg.get_name());
        if (inst_pkg_res && inst_pkg_res->get_version() == target_pkg.get_version()) {
            return std::unexpected("Пакет " + target_pkg.to_string() + " уже установлен в системе");
        }
    }

    // Словарь выбранных для установки пакетов
    Dictionary<std::string, Package> to_install_map(
        new BinaryTreeDictionaryStorage<std::string, Package>(
            new BalancedTree<DictionaryPair<std::string, Package>>()));

    mutable_array_sequence<std::string> to_install_names;

    // Направленный граф зависимостей (A -> B означает: A зависит от B)
    DirectedGraph<std::string, int> dep_graph;

    // Очередь для поиска всех зависимостей в ширину (BFS)
    mutable_array_sequence<Package> queue;
    queue.append(target_pkg);

    to_install_map.add(target_pkg.get_name(), target_pkg);
    to_install_names.append(target_pkg.get_name());
    dep_graph.add_vertex(target_pkg.get_name());

    int queue_head = 0;
    while (queue_head < queue.get_length()) {
        Package current_pkg = queue[queue_head++];
        const auto& deps = current_pkg.get_dependencies();

        for (int i = 0; i < deps.get_length(); ++i) {
            const Requirement& req = deps[i];

            // 1. Если пакет с таким именем уже выбран для установки в этом плане
            if (to_install_map.contains_key(req.package_name)) {
                const Package& chosen = to_install_map.get(req.package_name);
                if (!req.satisfies(chosen.get_version())) {
                    return std::unexpected("Конфликт версий зависимостей: пакету '" + current_pkg.get_name() +
                                           "' требуется '" + req.to_string() + "', но выбрана версия " +
                                           chosen.get_version().to_string());
                }
                dep_graph.add_edge(current_pkg.get_name(), req.package_name, 1);
                continue;
            }

            // 2. Если пакет уже установлен в системе и удовлетворяет требованию
            if (registry.is_installed(req.package_name)) {
                auto inst_pkg_res = registry.get_installed(req.package_name);
                if (inst_pkg_res && req.satisfies(inst_pkg_res->get_version())) {
                    if (!dep_graph.contains_vertex(req.package_name)) {
                        dep_graph.add_vertex(req.package_name);
                    }
                    dep_graph.add_edge(current_pkg.get_name(), req.package_name, 1);
                    continue; // Зависимость уже закрыта установленным пакетом
                }
            }

            // 3. Иначе ищем наилучшую подходящую версию в каталоге
            auto match_res = catalog.find_best_match(req);
            if (!match_res) {
                return std::unexpected("Не удалось разрешить зависимость '" + req.to_string() + "' для пакета '" +
                                       current_pkg.get_name() + "': " + match_res.error());
            }

            Package dep_pkg = *match_res;
            to_install_map.add(dep_pkg.get_name(), dep_pkg);
            to_install_names.append(dep_pkg.get_name());

            if (!dep_graph.contains_vertex(dep_pkg.get_name())) {
                dep_graph.add_vertex(dep_pkg.get_name());
            }
            dep_graph.add_edge(current_pkg.get_name(), dep_pkg.get_name(), 1);

            queue.append(dep_pkg);
        }
    }

    // 4. Проверка на циклы в графе зависимостей (DAG)
    if (dep_graph.has_cycle()) {
        return std::unexpected("Обнаружена циклическая зависимость в графе пакетов");
    }

    // 5. Проверка конфликтов между пакетами плана установки
    for (int i = 0; i < to_install_names.get_length(); ++i) {
        const Package& pkg_a = to_install_map.get(to_install_names[i]);
        const auto& conflicts = pkg_a.get_conflicts();

        for (int c = 0; c < conflicts.get_length(); ++c) {
            const Requirement& conf_req = conflicts[c];

            // Конфликт с другим устанавливаемым пакетом
            if (to_install_map.contains_key(conf_req.package_name)) {
                const Package& pkg_b = to_install_map.get(conf_req.package_name);
                if (conf_req.satisfies(pkg_b.get_version())) {
                    return std::unexpected("Конфликт пакетов: '" + pkg_a.get_name() + "' конфликтует с '" +
                                           pkg_b.to_string() + "'");
                }
            }

            // Конфликт с уже установленным в системе пакетом
            if (registry.is_installed(conf_req.package_name)) {
                bool is_replaced = false;
                for (int r = 0; r < pkg_a.get_replaces().get_length(); ++r) {
                    if (pkg_a.get_replaces()[r] == conf_req.package_name) {
                        is_replaced = true;
                        break;
                    }
                }

                if (!is_replaced) {
                    auto inst_res = registry.get_installed(conf_req.package_name);
                    if (inst_res && conf_req.satisfies(inst_res->get_version())) {
                        return std::unexpected("Конфликт с установленным пакетом: '" + pkg_a.get_name() +
                                               "' конфликтует с установленным '" + inst_res->to_string() + "'");
                    }
                }
            }
        }
    }

    // 6. Проверка: не конфликтует ли какой-либо установленный пакет с новыми
    const auto& inst_names = registry.get_installed_names();
    for (int i = 0; i < inst_names.get_length(); ++i) {
        const std::string& inst_name = inst_names[i];
        auto inst_pkg_res = registry.get_installed(inst_name);
        if (!inst_pkg_res) continue;

        const Package& inst_pkg = *inst_pkg_res;
        const auto& conflicts = inst_pkg.get_conflicts();

        for (int c = 0; c < conflicts.get_length(); ++c) {
            const Requirement& conf_req = conflicts[c];
            if (to_install_map.contains_key(conf_req.package_name)) {
                const Package& new_pkg = to_install_map.get(conf_req.package_name);

                // Если новый пакет вытесняет этот установленный пакет через replaces, конфликта нет
                bool is_replaced = false;
                for (int r = 0; r < new_pkg.get_replaces().get_length(); ++r) {
                    if (new_pkg.get_replaces()[r] == inst_name) {
                        is_replaced = true;
                        break;
                    }
                }

                if (!is_replaced && conf_req.satisfies(new_pkg.get_version())) {
                    return std::unexpected("Установленный пакет '" + inst_pkg.to_string() +
                                           "' конфликтует с устанавливаемым '" + new_pkg.to_string() + "'");
                }
            }
        }
    }

    // 7. Построение топологического порядка установки
    ResolutionPlan plan;

    Dictionary<std::string, bool> visited(
        new BinaryTreeDictionaryStorage<std::string, bool>(
            new BalancedTree<DictionaryPair<std::string, bool>>()));

    // Вспомогательный стек для нерекурсивного DFS обхода зависимостей
    struct DfsFrame {
        std::string vertex;
        int next_child;
    };

    for (int i = 0; i < to_install_names.get_length(); ++i) {
        const std::string& start_node = to_install_names[i];
        if (visited.contains_key(start_node)) continue;

        mutable_array_sequence<DfsFrame> stack;
        stack.append(DfsFrame{start_node, 0});

        while (stack.get_length() > 0) {
            DfsFrame& top = stack[stack.get_length() - 1];
            const std::string u = top.vertex;

            auto neighbors_res = dep_graph.get_neighbors(u);
            const auto* neighbors_ptr = neighbors_res ? &(*neighbors_res) : nullptr;
            int neighbors_len = neighbors_ptr ? neighbors_ptr->get_length() : 0;

            if (top.next_child < neighbors_len) {
                std::string v = (*neighbors_ptr)[top.next_child++].vertex;
                // Идем только по вершинам, которые реально нужно установить
                if (to_install_map.contains_key(v) && !visited.contains_key(v)) {
                    stack.append(DfsFrame{v, 0});
                }
            } else {
                if (!visited.contains_key(u)) {
                    visited.add(u, true);
                    plan.install_order.append(to_install_map.get(u));
                }
                stack.pop();
            }
        }
    }

    // 8. Определение пакетов, которые необходимо удалить (по replaces)
    for (int i = 0; i < to_install_names.get_length(); ++i) {
        const Package& p = to_install_map.get(to_install_names[i]);
        const auto& replaces = p.get_replaces();
        for (int r = 0; r < replaces.get_length(); ++r) {
            const std::string& rep_name = replaces[r];
            if (registry.is_installed(rep_name)) {
                bool already_in_remove = false;
                for (int x = 0; x < plan.remove_order.get_length(); ++x) {
                    if (plan.remove_order[x] == rep_name) {
                        already_in_remove = true;
                        break;
                    }
                }
                if (!already_in_remove) {
                    plan.remove_order.append(rep_name);
                }
            }
        }
    }

    return plan;
}

std::expected<void, std::string> DependencyResolver::resolve_remove(const std::string& package_name) {

    if (!registry.is_installed(package_name)) {
        return std::unexpected("Пакет '" + package_name + "' не установлен в системе");
    }

    // Проверяем, не зависит ли кто-то из установленных пакетов от удаляемого
    const auto& inst_names = registry.get_installed_names();
    for (int i = 0; i < inst_names.get_length(); ++i) {
        const std::string& other_name = inst_names[i];
        if (other_name == package_name) continue;

        auto other_pkg_res = registry.get_installed(other_name);
        if (!other_pkg_res) continue;

        const auto& deps = other_pkg_res->get_dependencies();
        for (int d = 0; d < deps.get_length(); ++d) {
            if (deps[d].package_name == package_name) {
                return std::unexpected("Невозможно удалить пакет '" + package_name + "': от него зависит установленный пакет '" +
                                       other_pkg_res->to_string() + "'");
            }
        }
    }

    return {};
}

std::expected<RemovalPlan, std::string> DependencyResolver::resolve_remove_cascade(const std::string& package_name) const {
    if (!registry.is_installed(package_name)) {
        return std::unexpected("Пакет '" + package_name + "' не установлен в системе");
    }

    const auto& inst_names = registry.get_installed_names();

    // 1. Обратный граф установленных зависимостей: ребро D -> U означает "U зависит от D"
    DirectedGraph<std::string, int> rev_graph;
    for (int i = 0; i < inst_names.get_length(); ++i) {
        if (!rev_graph.contains_vertex(inst_names[i])) {
            rev_graph.add_vertex(inst_names[i]);
        }
    }

    for (int i = 0; i < inst_names.get_length(); ++i) {
        const std::string& u = inst_names[i];
        auto pkg_res = registry.get_installed(u);
        if (!pkg_res) continue;
        const auto& deps = pkg_res->get_dependencies();
        for (int d = 0; d < deps.get_length(); ++d) {
            const std::string& dep_name = deps[d].package_name;
            if (dep_name != u && registry.is_installed(dep_name)) {
                rev_graph.add_edge(dep_name, u, 1);
            }
        }
    }

    // 2. Пост-порядок DFS по rev_graph: сначала удаляем все зависимые пакеты, потом целевой
    RemovalPlan plan;
    plan.target_package = package_name;

    Dictionary<std::string, int> color(
        new BinaryTreeDictionaryStorage<std::string, int>(
            new BalancedTree<DictionaryPair<std::string, int>>()));
    Dictionary<std::string, bool> in_remove_set(
        new BinaryTreeDictionaryStorage<std::string, bool>(
            new BalancedTree<DictionaryPair<std::string, bool>>()));

    struct DfsFrame {
        std::string vertex;
        int next_child;
    };

    mutable_array_sequence<DfsFrame> stack;
    stack.append(DfsFrame{package_name, 0});
    color.add(package_name, 1);

    while (stack.get_length() > 0) {
        DfsFrame& top = stack[stack.get_length() - 1];
        const std::string u = top.vertex;

        auto neighbors_res = rev_graph.get_neighbors(u);
        const auto* neighbors_ptr = neighbors_res ? &(*neighbors_res) : nullptr;
        int len = neighbors_ptr ? neighbors_ptr->get_length() : 0;

        if (top.next_child < len) {
            std::string v = (*neighbors_ptr)[top.next_child++].vertex;
            if (!color.contains_key(v)) {
                color.add(v, 1);
                stack.append(DfsFrame{v, 0});
            }
        } else {
            color.get(u) = 2;
            auto pkg_res = registry.get_installed(u);
            if (pkg_res) {
                plan.remove_order.append(*pkg_res);
                in_remove_set.add(u, true);
                if (u != package_name) {
                    plan.dependent_packages.append(*pkg_res);
                }
            }
            stack.pop();
        }
    }

    // 3. Поиск осиротевших прямых/транзитивных зависимостей удаляемых пакетов
    Dictionary<std::string, bool> candidate_deps(
        new BinaryTreeDictionaryStorage<std::string, bool>(
            new BalancedTree<DictionaryPair<std::string, bool>>()));
    mutable_array_sequence<std::string> candidate_queue;

    for (int i = 0; i < plan.remove_order.get_length(); ++i) {
        const auto& deps = plan.remove_order[i].get_dependencies();
        for (int d = 0; d < deps.get_length(); ++d) {
            const std::string& dep_name = deps[d].package_name;
            if (registry.is_installed(dep_name) && !in_remove_set.contains_key(dep_name) &&
                !candidate_deps.contains_key(dep_name)) {
                candidate_deps.add(dep_name, true);
                candidate_queue.append(dep_name);
            }
        }
    }

    int q_head = 0;
    while (q_head < candidate_queue.get_length()) {
        std::string cur = candidate_queue[q_head++];
        auto pkg_res = registry.get_installed(cur);
        if (!pkg_res) continue;
        const auto& deps = pkg_res->get_dependencies();
        for (int d = 0; d < deps.get_length(); ++d) {
            const std::string& dep_name = deps[d].package_name;
            if (registry.is_installed(dep_name) && !in_remove_set.contains_key(dep_name) &&
                !candidate_deps.contains_key(dep_name)) {
                candidate_deps.add(dep_name, true);
                candidate_queue.append(dep_name);
            }
        }
    }

    Dictionary<std::string, bool> swept_set(
        new BinaryTreeDictionaryStorage<std::string, bool>(
            new BalancedTree<DictionaryPair<std::string, bool>>()));

    bool changed = true;
    while (changed) {
        changed = false;
        for (int i = 0; i < candidate_queue.get_length(); ++i) {
            const std::string& cand = candidate_queue[i];
            if (swept_set.contains_key(cand)) continue;

            bool has_remaining_user = false;
            for (int j = 0; j < inst_names.get_length(); ++j) {
                const std::string& other = inst_names[j];
                if (other == cand || in_remove_set.contains_key(other) || swept_set.contains_key(other)) {
                    continue;
                }
                auto other_pkg_res = registry.get_installed(other);
                if (!other_pkg_res) continue;
                const auto& deps = other_pkg_res->get_dependencies();
                for (int d = 0; d < deps.get_length(); ++d) {
                    if (deps[d].package_name == cand) {
                        has_remaining_user = true;
                        break;
                    }
                }
                if (has_remaining_user) break;
            }

            if (!has_remaining_user) {
                auto cand_pkg_res = registry.get_installed(cand);
                if (cand_pkg_res) {
                    plan.unused_deps.append(*cand_pkg_res);
                    swept_set.add(cand, true);
                    changed = true;
                }
            }
        }
    }

    return plan;
}

DirectedGraph<std::string, int> DependencyResolver::build_dependency_graph(const ResolutionPlan& plan) const {
    DirectedGraph<std::string, int> graph;

    for (int i = 0; i < plan.install_order.get_length(); ++i) {
        const std::string& name = plan.install_order[i].get_name();
        if (!graph.contains_vertex(name)) {
            graph.add_vertex(name);
        }
    }

    for (int i = 0; i < plan.install_order.get_length(); ++i) {
        const Package& pkg = plan.install_order[i];
        const auto& deps = pkg.get_dependencies();
        for (int d = 0; d < deps.get_length(); ++d) {
            const std::string& dep_name = deps[d].package_name;
            if (!graph.contains_vertex(dep_name)) {
                graph.add_vertex(dep_name);
            }
            graph.add_edge(pkg.get_name(), dep_name, 1);
        }
    }

    return graph;
}

UndirectedGraph<std::string, int> DependencyResolver::build_conflict_graph(const ResolutionPlan& plan) const {
    UndirectedGraph<std::string, int> graph;

    for (int i = 0; i < plan.install_order.get_length(); ++i) {
        const std::string& name = plan.install_order[i].get_name();
        if (!graph.contains_vertex(name)) {
            graph.add_vertex(name);
        }
    }

    for (int i = 0; i < plan.install_order.get_length(); ++i) {
        const Package& pkg = plan.install_order[i];
        const auto& confs = pkg.get_conflicts();
        for (int c = 0; c < confs.get_length(); ++c) {
            const std::string& conf_name = confs[c].package_name;
            if (graph.contains_vertex(conf_name)) {
                graph.add_edge(pkg.get_name(), conf_name, 1);
            }
        }
    }

    return graph;
}
