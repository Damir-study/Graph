CXX = clang++
CXXFLAGS = -std=c++23 -Wall -Wextra -pedantic-errors
GTEST_DIR = googletest/googletest
INCLUDES = -I. -isystem $(GTEST_DIR)/include -isystem $(GTEST_DIR)

TARGET = graph_tests

.PHONY: all test cli web app run clean

all: $(TARGET) cli

PM_SRCS = src/PackageManager/Models/Version.cpp \
          src/PackageManager/Models/Requirement.cpp \
          src/PackageManager/Models/Package.cpp \
          src/PackageManager/Catalog/PackageCatalog.cpp \
          src/PackageManager/Storage/InstalledRegistry.cpp \
          src/PackageManager/Resolver/DependencyResolver.cpp \
          src/PackageManager/Installer/RollbackJournal.cpp \
          src/PackageManager/Installer/PackageInstaller.cpp \
          src/PackageManager/PackageManager/PackageManager.cpp \
          src/PackageManager/Benchmark/BenchmarkRunner.cpp

$(TARGET): tests.cpp $(PM_SRCS) $(GTEST_DIR)/src/gtest-all.cc $(GTEST_DIR)/src/gtest_main.cc
	$(CXX) $(CXXFLAGS) $(INCLUDES) tests.cpp $(PM_SRCS) $(GTEST_DIR)/src/gtest-all.cc $(GTEST_DIR)/src/gtest_main.cc -pthread -o $(TARGET)

cli:
	cmake -B build && cmake --build build --target package_manager_cli

test: $(TARGET)
	./$(TARGET)

web-build: cli
	cd web && npm run build

# Запуск в окне десктопного приложения (Electron Desktop App)
app: web-build
	cd web && npm run app

# Запуск в локальном браузере
web: web-build
	@echo "Starting Package Manager Web GUI on http://localhost:3001 ..."
	@open http://localhost:3001 2>/dev/null || true
	node web/server.js

dev: cli
	cd web && npm run dev

clean:
	rm -rf $(TARGET) *.o *.dSYM build sandbox_data installed_registry.bin
