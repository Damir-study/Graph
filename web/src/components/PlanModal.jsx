import React from 'react';
import { X, Check, AlertTriangle, Trash2, ArrowDownToLine, Loader2 } from 'lucide-react';

export default function PlanModal({
  isOpen,
  onClose,
  plan,
  targetPkgName,
  targetVersion,
  onExecuteInstall,
  loading,
  error,
  theme
}) {
  if (!isOpen) return null;
  const isLight = theme === 'light';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm select-none">
      <div className={`border rounded-xl shadow-2xl max-w-lg w-full overflow-hidden flex flex-col transition-colors duration-150 ${
        isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-800 text-slate-100'
      }`}>
        {/* Header */}
        <div className={`px-5 py-4 border-b flex items-center justify-between ${
          isLight ? 'border-slate-200 bg-slate-50' : 'border-slate-800 bg-slate-900'
        }`}>
          <div>
            <h3 className="font-semibold text-sm">
              План установки: <span className="font-mono text-blue-600 dark:text-blue-400">{targetPkgName} {targetVersion ? `v${targetVersion}` : ''}</span>
            </h3>
            <p className={`text-[11px] mt-0.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
              Порядок разрешения зависимостей
            </p>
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
        <div className="p-5 overflow-y-auto max-h-[60vh] space-y-4 text-xs">
          {error && (
            <div className={`p-3 rounded-lg border flex items-start gap-2.5 ${
              isLight ? 'bg-red-50 border-red-200 text-red-800' : 'bg-red-950/40 border-red-800/60 text-red-300'
            }`}>
              <AlertTriangle className="w-4 h-4 shrink-0 text-red-500 mt-0.5" />
              <div>
                <span className="font-semibold">Ошибка разрешения:</span>
                <p className="mt-0.5 text-[11px] leading-relaxed">{error}</p>
              </div>
            </div>
          )}

          {plan && plan.success && (
            <>
              {/* Packages to remove */}
              {plan.remove_order && plan.remove_order.length > 0 && (
                <div>
                  <div className="text-[11px] font-medium text-amber-600 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <Trash2 className="w-3.5 h-3.5" />
                    Шаг 1. Предварительное удаление (по replaces):
                  </div>
                  <div className="space-y-1.5">
                    {plan.remove_order.map((name, i) => (
                      <div key={i} className={`p-2 rounded border flex items-center justify-between font-mono ${
                        isLight ? 'bg-amber-50 border-amber-200 text-amber-900' : 'bg-amber-950/20 border-amber-900/30 text-amber-300'
                      }`}>
                        <span>{name}</span>
                        <span className="text-[10px] text-amber-600 font-sans">будет удален</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Install Order */}
              <div>
                <div className={`text-[11px] font-semibold uppercase tracking-wider mb-2 flex items-center gap-1.5 ${
                  isLight ? 'text-blue-700' : 'text-blue-400'
                }`}>
                  <ArrowDownToLine className="w-3.5 h-3.5" />
                  Порядок установки ({plan.install_order.length}):
                </div>
                <div className="space-y-1.5">
                  {plan.install_order.map((pkg, idx) => {
                    const isTarget = pkg.name === targetPkgName;
                    return (
                      <div
                        key={pkg.name}
                        className={`p-2.5 rounded border flex items-center justify-between font-mono ${
                          isTarget
                            ? isLight
                              ? 'bg-blue-50 border-blue-400 text-blue-900 shadow-sm'
                              : 'bg-blue-600/15 border-blue-500/50 text-blue-300'
                            : isLight
                              ? 'bg-slate-50 border-slate-200 text-slate-800'
                              : 'bg-slate-950/60 border-slate-800 text-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-sans ${
                            isLight ? 'bg-slate-200 text-slate-700' : 'bg-slate-800 text-slate-400'
                          }`}>
                            {idx + 1}
                          </span>
                          <span className="font-semibold">{pkg.name}</span>
                          <span className={`text-[10px] ${isLight ? 'text-slate-500' : 'text-slate-500'}`}>v{pkg.version}</span>
                        </div>
                        {isTarget ? (
                          <span className="text-[10px] text-blue-600 dark:text-blue-400 uppercase tracking-wider font-sans font-bold">
                            Целевой
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-400 font-sans">
                            Зависимость
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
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
            className={`px-3 py-1.5 rounded-md text-xs transition ${
              isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Отмена
          </button>
          {plan && plan.success && (
            <button
              onClick={() => onExecuteInstall(targetPkgName, targetVersion)}
              disabled={loading}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-md text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white transition shadow-sm disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Установка в песочницу...
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Подтвердить установку
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
