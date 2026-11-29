import React from 'react';
import { Layers, Activity, PackageCheck, Box, Sun, Moon } from 'lucide-react';

export default function Header({
  totalPackages,
  installedCount,
  activeTab,
  setActiveTab,
  theme,
  setTheme
}) {
  const isLight = theme === 'light';

  return (
    <header
      className={`h-14 border-b pl-20 pr-5 flex items-center justify-between select-none shrink-0 transition-colors duration-150 ${
        isLight
          ? 'bg-white/95 border-slate-200 text-slate-900 shadow-sm'
          : 'bg-slate-900/90 border-slate-800 text-slate-100'
      }`}
      style={{ WebkitAppRegion: 'drag' }}
    >
      <div className="flex items-center gap-3">
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
          isLight
            ? 'bg-blue-50 border border-blue-200 text-blue-600'
            : 'bg-blue-600/20 border border-blue-500/30 text-blue-400'
        }`}>
          <Layers className="w-4 h-4" />
        </div>
        <span className="font-semibold text-sm tracking-wide">Package Manager</span>
      </div>

      {/* Metrics Header */}
      <div className="flex items-center gap-5" style={{ WebkitAppRegion: 'no-drag' }}>
        <div className={`flex items-center gap-2 text-xs ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
          <Box className={`w-3.5 h-3.5 ${isLight ? 'text-slate-400' : 'text-slate-500'}`} />
          <span>Каталог:</span>
          <span className={`font-mono font-medium ${isLight ? 'text-slate-900' : 'text-slate-200'}`}>
            {totalPackages} пакетов
          </span>
        </div>
        <div className={`flex items-center gap-2 text-xs ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
          <PackageCheck className="w-3.5 h-3.5 text-emerald-500" />
          <span>Установлено:</span>
          <span className="font-mono font-medium text-emerald-600 dark:text-emerald-400">{installedCount}</span>
        </div>

        {/* Global Theme Toggle (Sun / Moon) */}
        <button
          onClick={() => setTheme(t => t === 'dark' ? 'light' : 'dark')}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border transition ${
            isLight
              ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
              : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
          }`}
          title="Сменить тему оформления всего приложения"
        >
          {isLight ? (
            <>
              <Moon className="w-3.5 h-3.5 text-indigo-600" />
              <span>Тёмная</span>
            </>
          ) : (
            <>
              <Sun className="w-3.5 h-3.5 text-amber-400" />
              <span>Светлая</span>
            </>
          )}
        </button>

        {/* Tab switch */}
        <div className={`flex items-center p-1 rounded-lg border text-xs ${
          isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-950 border-slate-800'
        }`}>
          <button
            onClick={() => setActiveTab('graph')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-md font-medium transition ${
              activeTab === 'graph'
                ? 'bg-blue-600 text-white shadow-sm'
                : isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Граф и пакеты
          </button>
          <button
            onClick={() => setActiveTab('benchmarks')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-md font-medium transition ${
              activeTab === 'benchmarks'
                ? 'bg-blue-600 text-white shadow-sm'
                : isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            Бенчмарки C++
          </button>
        </div>
      </div>
    </header>
  );
}
