import React from 'react';
import { Package, CheckCircle2, AlertOctagon, RefreshCw, FileCode, ArrowDownToLine, Trash2, ArrowUpRight, Layers } from 'lucide-react';

export default function PackageDetails({
  pkg,
  installedPackages = [],
  onOpenPlan,
  onUninstall,
  onJumpToPkg,
  onVersionChange,
  actionLoading,
  theme
}) {
  const isLight = theme === 'light';

  if (!pkg) {
    return (
      <aside className={`w-80 border-l p-6 flex flex-col items-center justify-center text-center h-full select-none shrink-0 transition-colors duration-150 ${
        isLight ? 'bg-slate-50 border-slate-200 text-slate-400' : 'bg-slate-900/60 border-slate-800 text-slate-500'
      }`}>
        <Package className="w-8 h-8 mb-2 stroke-[1.5]" />
        <p className="text-xs">Выберите пакет в списке или на графе для просмотра деталей</p>
      </aside>
    );
  }

  const hasMultipleVersions = pkg.availableVersions && pkg.availableVersions.length > 1;
  const installedItem = (installedPackages || []).find(p => p.name === pkg.name);
  const installedVersion = installedItem ? installedItem.version : null;
  const isThisVersionInstalled = Boolean(installedItem && installedItem.version === pkg.version);
  const hasDifferentVersionInstalled = Boolean(installedItem && installedItem.version !== pkg.version);

  return (
    <aside className={`w-80 border-l flex flex-col h-full select-none shrink-0 transition-colors duration-150 ${
      isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-slate-900/60 border-slate-800 text-slate-100'
    }`}>
      {/* Header */}
      <div className={`p-4 border-b ${isLight ? 'border-slate-200 bg-white/50' : 'border-slate-800'}`}>
        <div className="flex items-start justify-between gap-2">
          <div className="w-full">
            <h2 className="font-mono text-base font-semibold">{pkg.name}</h2>
            <div className="flex items-center gap-2 mt-2">
              {/* Version dropdown or static badge */}
              {hasMultipleVersions ? (
                <div className="relative inline-block">
                  <select
                    value={pkg.version}
                    onChange={(e) => onVersionChange && onVersionChange(pkg.name, e.target.value)}
                    className={`font-mono text-xs font-semibold px-2 py-0.5 pr-5 rounded border appearance-none cursor-pointer focus:outline-none transition ${
                      isLight
                        ? 'bg-white text-blue-700 border-blue-300 hover:border-blue-400 shadow-sm'
                        : 'bg-slate-800 text-blue-300 border-slate-700 hover:border-blue-500'
                    }`}
                  >
                    {pkg.availableVersions.map((ver, idx) => {
                      const isVerInstalled = installedVersion === ver;
                      const isLatest = idx === 0;
                      let tag = '';
                      if (isVerInstalled) tag = ' (установлена)';
                      else if (isLatest) tag = ' (актуальная)';
                      return (
                        <option key={ver} value={ver} className={isLight ? 'bg-white text-slate-900' : 'bg-slate-900 text-slate-100'}>
                          v{ver}{tag}
                        </option>
                      );
                    })}
                  </select>
                  <span className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] text-blue-500">
                    ▾
                  </span>
                </div>
              ) : (
                <span className={`font-mono text-xs px-1.5 py-0.5 rounded border ${
                  isLight ? 'bg-slate-200 text-slate-700 border-slate-300' : 'bg-slate-800 text-slate-400 border-slate-700'
                }`}>
                  v{pkg.version}
                </span>
              )}

              {/* Status Badge */}
              {isThisVersionInstalled ? (
                <span className={`flex items-center gap-1 text-[11px] px-2 py-0.5 rounded border ${
                  isLight
                    ? 'text-emerald-700 bg-emerald-50 border-emerald-300 font-medium'
                    : 'text-emerald-400 bg-emerald-950/60 border-emerald-800/60'
                }`}>
                  <CheckCircle2 className="w-3 h-3" />
                  Установлен
                </span>
              ) : hasDifferentVersionInstalled ? (
                <span className={`flex items-center gap-1 text-[11px] px-2 py-0.5 rounded border ${
                  isLight
                    ? 'text-indigo-700 bg-indigo-50 border-indigo-300 font-medium'
                    : 'text-indigo-300 bg-indigo-950/60 border-indigo-800/60'
                }`} title={`В системе установлена версия v${installedVersion}`}>
                  В системе: v{installedVersion}
                </span>
              ) : (
                <span className={`text-[11px] px-2 py-0.5 rounded ${
                  isLight ? 'bg-slate-200 text-slate-600' : 'bg-slate-800/80 text-slate-400'
                }`}>
                  Доступен
                </span>
              )}
            </div>
          </div>
        </div>

        <p className={`text-xs mt-3 leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
          {pkg.description || 'Описание отсутствует'}
        </p>

        {/* Action Button */}
        <div className="mt-4 space-y-2">
          {isThisVersionInstalled ? (
            <button
              onClick={() => onUninstall(pkg.name)}
              disabled={actionLoading}
              className={`w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-md text-xs font-medium border transition disabled:opacity-50 ${
                isLight
                  ? 'bg-red-50 hover:bg-red-100 text-red-700 border-red-200 shadow-sm'
                  : 'bg-red-950/40 hover:bg-red-900/50 text-red-400 border-red-800/50'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              {actionLoading ? 'Удаление...' : `Удалить v${pkg.version} из системы`}
            </button>
          ) : hasDifferentVersionInstalled ? (
            <>
              <button
                onClick={() => onOpenPlan(pkg.name, pkg.version)}
                disabled={actionLoading}
                className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-md bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition shadow-sm disabled:opacity-50"
              >
                <ArrowDownToLine className="w-3.5 h-3.5" />
                {actionLoading ? 'Анализ...' : `Обновить до v${pkg.version} (без удаления)`}
              </button>
              <div className="flex items-center justify-between text-[11px] px-0.5">
                <button
                  onClick={() => onVersionChange && onVersionChange(pkg.name, installedVersion)}
                  className={`underline transition ${isLight ? 'text-slate-500 hover:text-slate-800' : 'text-slate-400 hover:text-slate-200'}`}
                >
                  К установленной v{installedVersion}
                </button>
                <button
                  onClick={() => onUninstall(pkg.name)}
                  disabled={actionLoading}
                  className="text-red-400 hover:text-red-300 transition flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" />
                  Удалить v{installedVersion}
                </button>
              </div>
            </>
          ) : (
            <button
              onClick={() => onOpenPlan(pkg.name, pkg.version)}
              disabled={actionLoading}
              className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-md bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition shadow-sm disabled:opacity-50"
            >
              <ArrowDownToLine className="w-3.5 h-3.5" />
              {actionLoading ? 'Анализ...' : `Рассчитать план (v${pkg.version})`}
            </button>
          )}
        </div>
      </div>

      {/* Content list */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
        {/* Dependencies */}
        <div>
          <div className={`text-[11px] font-medium uppercase tracking-wider mb-2 ${
            isLight ? 'text-slate-500' : 'text-slate-400'
          }`}>
            Зависимости ({pkg.dependencies ? pkg.dependencies.length : 0})
          </div>
          {pkg.dependencies && pkg.dependencies.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {pkg.dependencies.map((d, i) => (
                <button
                  key={i}
                  onClick={() => onJumpToPkg(d.name)}
                  className={`flex items-center gap-1 px-2 py-1 rounded font-mono text-[11px] border transition group ${
                    isLight
                      ? 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300 shadow-sm'
                      : 'bg-slate-800/80 hover:bg-slate-700/80 text-slate-300 border-slate-700'
                  }`}
                >
                  <span className="font-semibold">{d.name}</span>
                  <span className={`font-sans text-[10px] ${isLight ? 'text-slate-500' : 'text-slate-500'}`}>
                    {d.op} {d.version}
                  </span>
                  <ArrowUpRight className="w-2.5 h-2.5 text-slate-400 group-hover:text-slate-600" />
                </button>
              ))}
            </div>
          ) : (
            <span className="text-slate-400 italic text-[11px]">Нет зависимостей (базовый пакет)</span>
          )}
        </div>

        {/* Conflicts */}
        {pkg.conflicts && pkg.conflicts.length > 0 && (
          <div>
            <div className="text-[11px] font-medium text-red-500 uppercase tracking-wider mb-2 flex items-center gap-1">
              <AlertOctagon className="w-3 h-3" />
              Конфликтует с
            </div>
            <div className="space-y-1">
              {pkg.conflicts.map((c, i) => (
                <div key={i} className={`px-2.5 py-1 rounded text-[11px] font-mono border ${
                  isLight
                    ? 'bg-red-50 border-red-200 text-red-700'
                    : 'bg-red-950/30 border-red-900/40 text-red-300'
                }`}>
                  {c.name} {c.op !== 'ANY' && `(${c.op} ${c.version})`}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Replaces */}
        {pkg.replaces && pkg.replaces.length > 0 && (
          <div>
            <div className="text-[11px] font-medium text-amber-500 uppercase tracking-wider mb-2 flex items-center gap-1">
              <RefreshCw className="w-3 h-3" />
              Вытесняет (Replaces)
            </div>
            <div className="space-y-1">
              {pkg.replaces.map((r, i) => (
                <div key={i} className={`px-2.5 py-1 rounded text-[11px] font-mono border ${
                  isLight
                    ? 'bg-amber-50 border-amber-200 text-amber-800'
                    : 'bg-amber-950/30 border-amber-900/40 text-amber-300'
                }`}>
                  {r}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Dependencies across ALL versions of this package */}
        {pkg.allVersionsData && pkg.allVersionsData.length > 0 && (
          <div>
            <div className={`text-[11px] font-medium uppercase tracking-wider mb-2 flex items-center gap-1 ${
              isLight ? 'text-slate-500' : 'text-slate-400'
            }`}>
              <Layers className="w-3 h-3" />
              Зависимости по версиям ({pkg.allVersionsData.length})
            </div>
            <div className="space-y-2">
              {pkg.allVersionsData.map((vPkg) => {
                const isActiveVer = vPkg.version === pkg.version;
                const isInstVer = installedVersion === vPkg.version;
                const vDeps = vPkg.dependencies || [];
                const vConfs = vPkg.conflicts || [];
                return (
                  <div
                    key={vPkg.version}
                    className={`rounded-md border p-2 transition ${
                      isActiveVer
                        ? isLight
                          ? 'bg-blue-50/70 border-blue-300 shadow-sm'
                          : 'bg-blue-950/30 border-blue-700/70'
                        : isLight
                          ? 'bg-white border-slate-200'
                          : 'bg-slate-950/60 border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5 mb-1.5">
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => onVersionChange && onVersionChange(pkg.name, vPkg.version)}
                          className={`font-mono text-[11px] font-bold transition ${
                            isActiveVer
                              ? isLight ? 'text-blue-700' : 'text-blue-300'
                              : isLight ? 'text-slate-800 hover:text-blue-600' : 'text-slate-200 hover:text-blue-400'
                          }`}
                          title="Переключиться на эту версию"
                        >
                          v{vPkg.version}
                        </button>
                        {isActiveVer && (
                          <span className={`text-[9px] px-1.5 py-0.5 rounded font-medium ${
                            isLight ? 'bg-blue-100 text-blue-700' : 'bg-blue-900/60 text-blue-300'
                          }`}>
                            выбрана
                          </span>
                        )}
                        {isInstVer && (
                          <span className={`text-[9px] px-1.5 py-0.5 rounded font-medium ${
                            isLight ? 'bg-emerald-100 text-emerald-700' : 'bg-emerald-950/80 text-emerald-400'
                          }`}>
                            установлена
                          </span>
                        )}
                      </div>
                      <span className={`text-[10px] font-mono ${isLight ? 'text-slate-400' : 'text-slate-500'}`}>
                        {vDeps.length} dep
                      </span>
                    </div>

                    {vDeps.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {vDeps.map((d, idx) => (
                          <button
                            key={idx}
                            onClick={() => onJumpToPkg(d.name)}
                            className={`px-1.5 py-0.5 rounded font-mono text-[10px] border transition ${
                              isLight
                                ? 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                                : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700/80'
                            }`}
                          >
                            {d.name}{' '}
                            <span className={isLight ? 'text-slate-400' : 'text-slate-500'}>
                              {d.op}{d.version}
                            </span>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[10px] text-slate-400 italic">Нет зависимостей</span>
                    )}

                    {vConfs.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {vConfs.map((c, idx) => (
                          <span
                            key={idx}
                            className={`px-1.5 py-0.5 rounded font-mono text-[10px] border ${
                              isLight
                                ? 'bg-red-50 border-red-200 text-red-700'
                                : 'bg-red-950/40 border-red-900/50 text-red-300'
                            }`}
                          >
                            конфликт: {c.name}{c.op !== 'ANY' ? ` ${c.op}${c.version}` : ''}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Sandbox Files */}
        <div>
          <div className={`text-[11px] font-medium uppercase tracking-wider mb-2 flex items-center gap-1 ${
            isLight ? 'text-slate-500' : 'text-slate-400'
          }`}>
            <FileCode className="w-3 h-3" />
            Файлы пакета ({pkg.files ? pkg.files.length : 0})
          </div>
          {pkg.files && pkg.files.length > 0 ? (
            <div className={`rounded border p-2 space-y-1 font-mono text-[11px] ${
              isLight ? 'bg-white border-slate-200 text-slate-700' : 'bg-slate-950 border-slate-800 text-slate-300'
            }`}>
              {pkg.files.map((f, i) => (
                <div key={i} className="flex items-center justify-between">
                  <span className="truncate">{f.path}</span>
                  {f.executable && (
                    <span className={`text-[9px] px-1 rounded ml-1 font-sans ${
                      isLight ? 'bg-slate-100 text-slate-600' : 'bg-slate-800 text-slate-400'
                    }`}>
                      exec
                    </span>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <span className="text-slate-400 italic text-[11px]">Нет файлов</span>
          )}
        </div>
      </div>
    </aside>
  );
}
