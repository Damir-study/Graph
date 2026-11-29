#include "../../../include/PackageManager/Benchmark/BenchmarkRunner.hpp"

#include <chrono>
#include <fstream>

PackageCatalog BenchmarkRunner::generate_synthetic_catalog(int package_count) {
    PackageCatalog catalog;

    for (int i = 0; i < package_count; ++i) {
        std::string name = "pkg_" + std::to_string(i);
        Package p(name, Version(1, 0, 0), "Синтетический тестовый пакет #" + std::to_string(i));

        p.add_file("bin/" + name, "#!/bin/sh\necho " + name, true);
        p.add_file("lib/" + name + ".txt", "data", false);

        // Формируем направленный ациклический граф (DAG)
        // Каждый пакет i зависит только от пакетов с меньшим индексом j < i
        if (i > 0) {
            p.add_dependency(Requirement("pkg_" + std::to_string(i - 1)));
        }
        if (i >= 3) {
            p.add_dependency(Requirement("pkg_" + std::to_string(i / 2)));
        }
        if (i >= 7) {
            p.add_dependency(Requirement("pkg_" + std::to_string(i / 3)));
        }

        catalog.add_package(p);
    }

    return catalog;
}

BenchmarkResult BenchmarkRunner::run_single(int package_count) {
    PackageCatalog catalog = generate_synthetic_catalog(package_count);
    InstalledRegistry registry;
    DependencyResolver resolver(catalog, registry);

    std::string root_package = "pkg_" + std::to_string(package_count - 1);

    // 1. Замер времени полного разрешения зависимостей
    auto t1 = std::chrono::high_resolution_clock::now();
    auto plan_res = resolver.resolve_install(root_package);
    auto t2 = std::chrono::high_resolution_clock::now();
    double res_us = std::chrono::duration<double, std::micro>(t2 - t1).count();

    DirectedGraph<std::string, int> graph;
    if (plan_res) {
        graph = resolver.build_dependency_graph(*plan_res);
    }

    // 2. Замер времени проверки ацикличности (Cycle Detection)
    auto t3 = std::chrono::high_resolution_clock::now();
    bool cycle = graph.has_cycle();
    (void)cycle;
    auto t4 = std::chrono::high_resolution_clock::now();
    double cycle_us = std::chrono::duration<double, std::micro>(t4 - t3).count();

    // 3. Замер времени топологической сортировки (Topological Sort)
    auto t5 = std::chrono::high_resolution_clock::now();
    auto topo = graph.topological_sort();
    (void)topo;
    auto t6 = std::chrono::high_resolution_clock::now();
    double topo_us = std::chrono::duration<double, std::micro>(t6 - t5).count();

    BenchmarkResult res;
    res.package_count = package_count;
    res.edge_count = static_cast<int>(graph.get_edge_count());
    res.cycle_detection_us = cycle_us;
    res.topological_sort_us = topo_us;
    res.resolution_time_us = res_us;

    return res;
}

const mutable_array_sequence<BenchmarkResult>& BenchmarkRunner::run(const mutable_array_sequence<int>& sizes) {
    results = mutable_array_sequence<BenchmarkResult>();
    for (int i = 0; i < sizes.get_length(); ++i) {
        BenchmarkResult r = run_single(sizes[i]);
        results.append(r);
    }
    return results;
}

std::expected<void, std::string> BenchmarkRunner::export_csv(const std::string& filepath) const {
    std::ofstream out(filepath);
    if (!out.is_open()) {
        return std::unexpected("Не удалось создать CSV файл: " + filepath);
    }

    out << "PackageCount,EdgeCount,CycleDetectionUs,TopologicalSortUs,ResolutionTimeUs\n";
    for (int i = 0; i < results.get_length(); ++i) {
        const auto& r = results[i];
        out << r.package_count << ","
            << r.edge_count << ","
            << r.cycle_detection_us << ","
            << r.topological_sort_us << ","
            << r.resolution_time_us << "\n";
    }

    out.close();
    return {};
}

const mutable_array_sequence<BenchmarkResult>& BenchmarkRunner::get_results() const {
    return results;
}

void BenchmarkRunner::clear() {
    results = mutable_array_sequence<BenchmarkResult>();
}
