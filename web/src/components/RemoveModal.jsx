import React, { useMemo } from 'react';
import { X, AlertTriangle, Trash2, Loader2, FileCode, Layers } from 'lucide-react';

export default function RemoveModal({
  isOpen,
  onClose,
  mode = 'single',
  plan,
  installedPackages = [],
  targetPkgName,
  includeUnused,
  setIncludeUnused,
  onConfirmSingle,
  onConfirmAll,
  loading,
  error,
  theme,
}) {
  if (!isOpen) return null;
  const isLight = theme === 'light';

  const isAllMode = mode === 'all';
  const hasDependents = Boolean(!isAllMode && plan && plan.dependent_packages && plan.dependent_packages.length > 0);
  const unusedDeps = !isAllMode && plan && plan.unused_deps ? plan.unused_deps : [];

  const packagesToRemove = useMemo(() => {
    if (isAllMode) {
      return installedPackages || [];
    }
    if (!plan || !plan.success) return [];
    const base = plan.remove_order || [];
    if (includeUnused && unusedDeps.length > 0) {
      return [...base, ...unusedDeps];
    }
    return base;
  }, [isAllMode, installedPackages, plan, includeUnused, unusedDeps]);

  const filesToRemove = useMemo(() => {
    const seen = new Set();
    const list = [];
    for (const p of packagesToRemove) {
      for (const f of p.files || []) {
        if (!seen.has(f.path)) {
          seen.add(f.path);
          list.push(f.path);
        }
      }
    }
    return list;
  }, [packagesToRemove]);

  const isCascade = isAllMode || hasDependents || (includeUnused && unusedDeps.length > 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm select-none">
      <div className={`border rounded-xl shadow-2xl max-w-lg w-full overflow-hidden flex flex-col transition-colors duration-150 ${
        isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-800 text-slate-100'
      }`}>
        {/* Header */}
        <div className={`px-5 py-4 border-b flex items-center justify-between ${
          isLight ? 'border-slate-200 bg-slate-50' : 'border-slate-800 bg-slate-900'
        }`}>
          <div className="flex items-center gap-2.5">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
              isCascade
                ? isLight ? 'bg-red-100 text-red-600' : 'bg-red-950/80 text-red-400 border border-red-900/60'
                : isLight ? 'bg-amber-100 text-amber-600' : 'bg-amber-950/60 text-amber-400 border border-amber-900/60'
            }`}>
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-semibold text-sm">
                {isAllMode ? (
                  'Полная очистка песочницы'
                ) : hasDependents ? (
                  <>
                    Каскадное удаление:{' '}
                    <span className="font-mono text-red-500">{targetPkgName}</span>
                  </>
                ) : (
                  <>
                    Удаление пакета:{' '}
                    <span className="font-mono text-red-500">{targetPkgName}</span>
                  </>
                )}
              </h3>
              <p className={`text-[11px] mt-0.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                {isAllMode
                  ? 'Будут удалены все установленные пакеты и их файлы на диске'
                  : hasDependents
                    ? 'Обнаружены пакеты, зависящие от удаляемого'
                    : 'Подтверждение удаления пакета и его файлов'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className={`p-1 rounded-md transition ${
              isLight ? 'text-slate-400 hover:text-slate-700 hover:bg-slate-200' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto max-h-[62vh] space-y-4 text-xs">
          {error && (
            <div className={`p-3 rounded-lg border flex items-start gap-2.5 ${
              isLight ? 'bg-red-50 border-red-200 text-red-800' : 'bg-red-950/40 border-red-800/60 text-red-300'
            }`}>
              <AlertTriangle className="w-4 h-4 shrink-0 text-red-500 mt-0.5" />
              <div>
                <span className="font-semibold">Ошибка при подготовке удаления:</span>
                <p className="mt-0.5 text-[11px] leading-relaxed">{error}</p>
              </div>
            </div>
          )}

          {loading && packagesToRemove.length === 0 && !error && (
            <div className="py-8 flex items-center justify-center gap-2 text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Анализ графа зависимостей...</span>
            </div>
          )}

          {!error && packagesToRemove.length > 0 && (
            <>
              {/* Cascade Warning Banner */}
              {(hasDependents || isAllMode) && (
                <div className={`p-3 rounded-lg border flex items-start gap-2.5 ${
                  isLight ? 'bg-red-50 border-red-200 text-red-900' : 'bg-red-950/35 border-red-900/60 text-red-200'
                }`}>
                  <AlertTriangle className="w-4 h-4 shrink-0 text-red-500 mt-0.5" />
                  <div className="text-[11px] leading-relaxed">
                    {isAllMode ? (
                      <>
                        <span className="font-semibold">Внимание!</span> Вы собираетесь полностью удалить все{' '}
                        <span className="font-bold">{packagesToRemove.length}</span> установленных пакетов и{' '}
                        <span className="font-bold">{filesToRemove.length}</span> файлов из песочницы.
                      </>
                    ) : (
                      <>
                        <span className="font-semibold">Предупреждение:</span> от пакета{' '}
                        <span className="font-mono font-semibold">{targetPkgName}</span> зависят другие установленные пакеты (
                        <span className="font-semibold">{plan.dependent_packages.length} шт.</span>). Чтобы удалить{' '}
                        <span className="font-mono font-semibold">{targetPkgName}</span>, система каскадно удалит их в обратном порядке зависимостей вместе со всеми файлами.
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* Packages Removal Order */}
              <div>
                <div className={`text-[11px] font-semibold uppercase tracking-wider mb-2 flex items-center gap-1.5 ${
                  isLight ? 'text-red-700' : 'text-red-400'
                }`}>
                  <Layers className="w-3.5 h-3.5" />
                  Будут удалены пакеты ({packagesToRemove.length}):
                </div>
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {packagesToRemove.map((pkg, idx) => {
                    const isTarget = !isAllMode && pkg.name === targetPkgName;
                    const isUnused = !isAllMode && unusedDeps.some(u => u.name === pkg.name);
                    return (
                      <div
                        key={pkg.name}
                        className={`p-2 rounded border flex items-center justify-between font-mono ${
                          isTarget
                            ? isLight
                              ? 'bg-red-50 border-red-300 text-red-900'
                              : 'bg-red-950/40 border-red-800/70 text-red-200'
                            : isUnused
                              ? isLight
                                ? 'bg-amber-50 border-amber-200 text-amber-900'
                                : 'bg-amber-950/25 border-amber-900/40 text-amber-300'
                              : isLight
                                ? 'bg-slate-50 border-slate-200 text-slate-800'
                                : 'bg-slate-950/60 border-slate-800 text-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`w-5 h-5 shrink-0 rounded-full flex items-center justify-center text-[10px] font-sans ${
                            isLight ? 'bg-slate-200 text-slate-700' : 'bg-slate-800 text-slate-400'
                          }`}>
                            {idx + 1}
                          </span>
                          <span className="font-semibold truncate">{pkg.name}</span>
                          <span className={`text-[10px] ${isLight ? 'text-slate-500' : 'text-slate-500'}`}>
                            v{pkg.version}
                          </span>
                        </div>
                        <span className={`text-[10px] font-sans shrink-0 ml-2 ${
                          isTarget
                            ? 'text-red-500 font-bold uppercase'
                            : isUnused
                              ? 'text-amber-500'
                              : 'text-slate-400'
                        }`}>
                          {isAllMode ? `${(pkg.files || []).length} файл.` : isTarget ? 'Целевой' : isUnused ? 'Неиспользуемая завис.' : 'Зависимый'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Optional Unused Dependencies Toggle */}
              {!isAllMode && unusedDeps.length > 0 && (
                <label className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition ${
                  isLight
                    ? 'bg-amber-50/60 border-amber-200 hover:bg-amber-50 text-slate-700'
                    : 'bg-amber-950/20 border-amber-900/40 hover:bg-amber-950/30 text-slate-300'
                }`}>
                  <input
                    type="checkbox"
                    checked={includeUnused}
                    onChange={(e) => setIncludeUnused(e.target.checked)}
                    className="mt-0.5 rounded border-slate-400 text-red-600 focus:ring-red-500"
                  />
                  <div className="text-[11px] leading-snug">
                    <span className="font-semibold">
                      Также удалить осиротевшие зависимости ({unusedDeps.length} шт.)
                    </span>
                    <p className={`mt-0.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                      Пакеты ({unusedDeps.map(u => u.name).join(', ')}), от которых после удаления больше никто не зависит.
                    </p>
                  </div>
                </label>
              )}

              {/* Files that will be deleted on disk */}
              <div>
                <div className={`text-[11px] font-medium uppercase tracking-wider mb-1.5 flex items-center gap-1.5 ${
                  isLight ? 'text-slate-500' : 'text-slate-400'
                }`}>
                  <FileCode className="w-3.5 h-3.5" />
                  Файлы к удалению с диска ({filesToRemove.length}):
                </div>
                {filesToRemove.length > 0 ? (
                  <div className={`rounded border p-2 max-h-28 overflow-y-auto font-mono text-[11px] space-y-0.5 ${
                    isLight ? 'bg-slate-50 border-slate-200 text-slate-600' : 'bg-slate-950 border-slate-800 text-slate-400'
                  }`}>
                    {filesToRemove.map(path => (
                      <div key={path} className="truncate">
                        {path}
                      </div>
                    ))}
                  </div>
                ) : (
                  <span className="text-slate-400 italic text-[11px]">Нет файлов на диске</span>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className={`px-5 py-3 border-t flex items-center justify-end gap-2 ${
          isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'
        }`}>
          <button
            onClick={onClose}
            disabled={loading}
            className={`px-3 py-1.5 rounded-md text-xs transition ${
              isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Отмена
          </button>
          {!error && packagesToRemove.length > 0 && (
            <button
              onClick={() => isAllMode ? onConfirmAll() : onConfirmSingle(targetPkgName, isCascade, includeUnused)}
              disabled={loading}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-md text-xs font-semibold bg-red-600 hover:bg-red-500 text-white transition shadow-sm disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Удаление...
                </>
              ) : (
                <>
                  <Trash2 className="w-3.5 h-3.5" />
                  {isAllMode
                    ? `Удалить всё (${packagesToRemove.length} пак.)`
                    : isCascade
                      ? `Каскадно удалить (${packagesToRemove.length} пак.)`
                      : 'Подтвердить удаление'}
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
