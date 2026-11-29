#include "../../../include/PackageManager/Installer/RollbackJournal.hpp"

#include <system_error>

void RollbackJournal::record_file(const std::filesystem::path& path) {
    created_files.append(path);
}

void RollbackJournal::record_directory(const std::filesystem::path& path) {
    created_directories.append(path);
}

void RollbackJournal::rollback() {
    std::error_code ec;

    // 1. Удаляем все созданные файлы в обратном порядке (LIFO)
    for (int i = created_files.get_length() - 1; i >= 0; --i) {
        std::filesystem::remove(created_files[i], ec);
    }
    created_files = mutable_array_sequence<std::filesystem::path>();

    // 2. Удаляем созданные папки в обратном порядке (если они пусты)
    for (int i = created_directories.get_length() - 1; i >= 0; --i) {
        if (std::filesystem::exists(created_directories[i], ec) &&
            std::filesystem::is_empty(created_directories[i], ec)) {
            std::filesystem::remove(created_directories[i], ec);
        }
    }
    created_directories = mutable_array_sequence<std::filesystem::path>();
}

void RollbackJournal::commit() {
    created_files = mutable_array_sequence<std::filesystem::path>();
    created_directories = mutable_array_sequence<std::filesystem::path>();
}

std::size_t RollbackJournal::get_tracked_files_count() const {
    return static_cast<std::size_t>(created_files.get_length());
}

std::size_t RollbackJournal::get_tracked_directories_count() const {
    return static_cast<std::size_t>(created_directories.get_length());
}
