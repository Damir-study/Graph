import React, { useState, useMemo } from 'react';
import { Search, CheckCircle2 } from 'lucide-react';

const CATEGORIES = [
  { id: 'all', label: 'Все' },
  { id: 'core', label: 'Core', pkgs: ['glibc', 'musl', 'zlib', 'bzip2', 'xz-utils', 'tar'] },
  { id: 'crypto', label: 'Crypto', pkgs: ['ca-certificates', 'openssl', 'libressl', 'gnutls', 'pcre2', 'zstd'] },
  { id: 'web', label: 'Web', pkgs: ['libcurl', 'curl', 'wget', 'nginx', 'apache2', 'caddy'] },
  { id: 'dev', label: 'Dev', pkgs: ['binutils', 'gcc', 'llvm', 'clang', 'python3', 'nodejs'] },
  { id: 'data', label: 'Data', pkgs: ['sqlite3', 'postgresql', 'mysql', 'mariadb', 'redis', 'memcached'] },
  { id: 'tools', label: 'Tools', pkgs: ['libpng', 'freetype', 'ffmpeg', 'git', 'neovim', 'vim'] },
];

export default function PackageList({
  packages,
  installedPackages = [],
  installedNames = [],
  selectedPkg,
  onSelectPkg,
  theme
}) {
  const isLight = theme === 'light';
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');

  const filteredPackages = useMemo(() => {
    return packages.filter(pkg => {
      // Category match
      if (activeCategory !== 'all') {
        const cat = CATEGORIES.find(c => c.id === activeCategory);
        if (cat && !cat.pkgs.includes(pkg.name)) return false;
      }
      // Search match
      if (search.trim()) {
        const q = search.toLowerCase();
        return pkg.name.toLowerCase().includes(q) || (pkg.description && pkg.description.toLowerCase().includes(q));
      }
      return true;
    });
  }, [packages, activeCategory, search]);

  return (
    <aside className={`w-72 border-r flex flex-col h-full select-none shrink-0 transition-colors duration-150 ${
      isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/60 border-slate-800'
    }`}>
      {/* Search Bar */}
      <div className={`p-3 border-b ${isLight ? 'border-slate-200 bg-white/50' : 'border-slate-800'}`}>
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder={`Поиск среди ${packages.length} пакетов...`}
            value={search}
            onChange={e => setSearch(e.target.value)}
            className={`w-full border rounded-md pl-8 pr-3 py-1.5 text-xs transition focus:outline-none focus:border-blue-500 ${
              isLight
                ? 'bg-white border-slate-300 text-slate-900 placeholder-slate-400'
                : 'bg-slate-950 border-slate-800 text-slate-200 placeholder-slate-500'
            }`}
          />
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap gap-1 mt-2.5">
          {CATEGORIES.map(cat => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={`text-[11px] px-2 py-0.5 rounded transition ${
                activeCategory === cat.id
                  ? isLight
                    ? 'bg-blue-100 text-blue-700 border border-blue-300 font-semibold'
                    : 'bg-blue-600/30 text-blue-400 border border-blue-500/40 font-medium'
                  : isLight
                    ? 'bg-slate-200/70 text-slate-600 hover:text-slate-900 border border-transparent'
                    : 'bg-slate-800/60 text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Package Rows */}
      <div className={`flex-1 overflow-y-auto divide-y ${isLight ? 'divide-slate-200/70' : 'divide-slate-800/50'}`}>
        {filteredPackages.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-400">
            Ничего не найдено
          </div>
        ) : (
          filteredPackages.map(pkg => {
            const installedItem = (installedPackages || []).find(p => p.name === pkg.name);
            const isInstalled = Boolean(installedItem);
            const isSameVersion = installedItem && installedItem.version === pkg.version;
            const isSelected = selectedPkg && selectedPkg.name === pkg.name;
            const hasMultiple = pkg.availableVersions && pkg.availableVersions.length > 1;

            return (
              <div
                key={pkg.name}
                onClick={() => onSelectPkg(pkg)}
                className={`p-2.5 cursor-pointer transition flex items-center justify-between text-xs ${
                  isSelected
                    ? isLight
                      ? 'bg-blue-50/90 border-l-2 border-blue-600 pl-2'
                      : 'bg-blue-600/15 border-l-2 border-blue-500 pl-2'
                    : isLight
                      ? 'hover:bg-slate-100'
                      : 'hover:bg-slate-800/40'
                }`}
              >
                <div className="min-w-0 pr-2">
                  <div className="flex items-center gap-1.5">
                    <span className={`font-mono font-medium truncate ${
                      isSelected
                        ? isLight ? 'text-blue-700' : 'text-blue-400'
                        : isLight ? 'text-slate-900' : 'text-slate-200'
                    }`}>
                      {pkg.name}
                    </span>
                    <span className={`font-mono text-[10px] ${isLight ? 'text-slate-500' : 'text-slate-500'}`}>
                      v{pkg.version}
                    </span>
                    {hasMultiple && (
                      <span className={`text-[9px] px-1 rounded font-mono ${
                        isLight ? 'bg-blue-100 text-blue-700 font-semibold' : 'bg-blue-950/60 text-blue-300 font-medium'
                      }`} title={`${pkg.availableVersions.length} версий доступно`}>
                        {pkg.availableVersions.length}v
                      </span>
                    )}
                  </div>
                  <p className={`text-[11px] truncate mt-0.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                    {pkg.description}
                  </p>
                </div>

                {isInstalled ? (
                  <span className={`shrink-0 flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded border ${
                    isSameVersion
                      ? isLight
                        ? 'text-emerald-700 bg-emerald-50 border-emerald-300 font-medium'
                        : 'text-emerald-400 bg-emerald-950/60 border-emerald-800/50'
                      : isLight
                        ? 'text-indigo-700 bg-indigo-50 border-indigo-300 font-medium'
                        : 'text-indigo-300 bg-indigo-950/60 border-indigo-800/50'
                  }`}>
                    <CheckCircle2 className="w-2.5 h-2.5" />
                    {isSameVersion ? 'установлен' : `v${installedItem.version}`}
                  </span>
                ) : (
                  <span className={`shrink-0 text-[10px] font-mono ${isLight ? 'text-slate-400' : 'text-slate-500'}`}>
                    {pkg.dependencies ? `${pkg.dependencies.length} dep` : '0 dep'}
                  </span>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Footer stats */}
      <div className={`p-2.5 border-t text-[11px] flex justify-between ${
        isLight ? 'border-slate-200 text-slate-500 bg-slate-100/60' : 'border-slate-800 text-slate-500 bg-slate-950/40'
      }`}>
        <span>Показано: {filteredPackages.length}</span>
        <span>Всего: {packages.length}</span>
      </div>
    </aside>
  );
}
