#ifndef PM_ROLLBACK_JOURNAL_HPP
#define PM_ROLLBACK_JOURNAL_HPP

#include "../../../Sequence/mutable_array_sequence.h"

#include <filesystem>
#include <string>

// Журнал отката:
// Если во время установки любого файла произойдет сбой,
// журнал гарантирует удаление всех уже созданных файлов и папок в обратном порядке.
class RollbackJournal {
private:
    mutable_array_sequence<std::filesystem::path> created_files;
    mutable_array_sequence<std::filesystem::path> created_directories;

public:
    RollbackJournal() = default;

    // Регистрация созданного файла
    void record_file(const std::filesystem::path& path);

    // Регистрация созданной директории
    void record_directory(const std::filesystem::path& path);

    // Откат транзакции: удаление созданных файлов и пустых папок в обратном порядке
    void rollback();

    // Фиксация транзакции: очистка журнала (файлы остаются на диске)
    void commit();

    // Количество отслеживаемых файлов в журнале
    std::size_t get_tracked_files_count() const;
    std::size_t get_tracked_directories_count() const;
};

#endif // PM_ROLLBACK_JOURNAL_HPP
