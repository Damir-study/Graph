cmake_minimum_required(VERSION 3.20)
project(PackageManagerApp LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 23)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_EXPORT_COMPILE_COMMANDS ON)

# Исходные файлы фасадного ядра пакетного менеджера (Stage 1-5)
set(CORE_SOURCES
    src/PackageManager/Models/Version.cpp
    src/PackageManager/Models/Requirement.cpp
    src/PackageManager/Models/Package.cpp
    src/PackageManager/Catalog/PackageCatalog.cpp
    src/PackageManager/Storage/InstalledRegistry.cpp
    src/PackageManager/Resolver/DependencyResolver.cpp
    src/PackageManager/Installer/RollbackJournal.cpp
    src/PackageManager/Installer/PackageInstaller.cpp
    src/PackageManager/PackageManager/PackageManager.cpp
    src/PackageManager/Benchmark/BenchmarkRunner.cpp
)

include_directories(
    include
    .
    googletest/googletest/include
    googletest/googletest
)

# 1. Таргет юнит-тестов (GoogleTest)
add_executable(graph_tests
    tests.cpp
    ${CORE_SOURCES}
    googletest/googletest/src/gtest-all.cc
    googletest/googletest/src/gtest_main.cc
)
target_compile_options(graph_tests PRIVATE -Wall -Wextra)
target_link_libraries(graph_tests PRIVATE pthread)

# 2. Таргет CLI-движка для веб-интерфейса и консольного управления
add_executable(package_manager_cli
    src/cli_main.cpp
    ${CORE_SOURCES}
)
target_compile_options(package_manager_cli PRIVATE -Wall -Wextra)
target_link_libraries(package_manager_cli PRIVATE pthread)
