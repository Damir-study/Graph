#ifndef PM_BENCHMARK_RUNNER_HPP
#define PM_BENCHMARK_RUNNER_HPP

#include "../Catalog/PackageCatalog.hpp"
#include "../Storage/InstalledRegistry.hpp"
#include "../Resolver/DependencyResolver.hpp"
#include "../../../Sequence/mutable_array_sequence.h"

#include <chrono>
#include <expected>
#include <string>

// Результат замера производительности для одного размера графа пакетов
struct BenchmarkResult {
    int package_count = 0;           // Число пакетов в репозитории
    int edge_count = 0;              // Число связей зависимостей (ребер графа)
    double cycle_detection_us = 0.0; // Время проверки ацикличности (мкс)
    double topological_sort_us = 0.0;// Время топологической сортировки (мкс)
    double resolution_time_us = 0.0; // Время полного разрешения зависимостей (мкс)
};

// Модуль нагрузочного тестирования.
// Автоматически генерирует синтетические репозитории (от 10 до 400+ пакетов),
// измеряет время работы алгоритмов
// и экспортирует результаты в CSV-файл для построения графиков в отчёт.
class BenchmarkRunner {
private:
    mutable_array_sequence<BenchmarkResult> results;

public:
    BenchmarkRunner() = default;

    // Генерация синтетического репозитория из N пакетов с ветвистым DAG зависимостей
    static PackageCatalog generate_synthetic_catalog(int package_count);

    // Запуск одного теста для заданного числа пакетов
    BenchmarkResult run_single(int package_count);

    // Запуск серии тестов для разных размеров графа (например, 10, 25, 50, 100, 200)
    const mutable_array_sequence<BenchmarkResult>& run(const mutable_array_sequence<int>& sizes);

    // Экспорт накопленных результатов в CSV файл
    std::expected<void, std::string> export_csv(const std::string& filepath) const;

    // Геттеры
    const mutable_array_sequence<BenchmarkResult>& get_results() const;
    void clear();
};

#endif // PM_BENCHMARK_RUNNER_HPP
