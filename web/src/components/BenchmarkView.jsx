import React, { useState, useEffect } from 'react';
import { Activity, Play, RefreshCw, BarChart2, CheckCircle2 } from 'lucide-react';

export default function BenchmarkView({ theme }) {
  const isLight = theme === 'light';
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const runBenchmark = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/benchmark');
      const json = await res.json();
      if (json.results) {
        setData(json.results);
      } else {
        setError('Неверный формат ответа');
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runBenchmark();
  }, []);

  return (
    <div className={`flex-1 overflow-y-auto p-8 max-w-6xl mx-auto space-y-6 select-none transition-colors duration-150 ${
      isLight ? 'text-slate-900' : 'text-slate-100'
    }`}>
      {/* Header */}
      <div className={`flex items-center justify-between pb-5 border-b ${isLight ? 'border-slate-200' : 'border-slate-800'}`}>
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Activity className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            Нагрузочное тестирование C++ алгоритмов (Этап 5)
          </h2>
          <p className={`text-xs mt-1 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
            Замер времени выполнения топологической сортировки, проверки ацикличности и разрешения зависимостей на синтетических графах
          </p>
        </div>

        <button
          onClick={runBenchmark}
          disabled={loading}
          className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-md text-xs font-medium transition shadow-sm disabled:opacity-50"
        >
          {loading ? (
            <>
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              Выполнение замера...
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5" />
              Запустить стресс-тест
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="p-3 bg-red-100 border border-red-300 text-red-700 rounded text-xs">
          Ошибка: {error}
        </div>
      )}

      {/* KPI Cards */}
      {data && data.length > 0 && (
        <div className="grid grid-cols-3 gap-4">
          <div className={`p-4 rounded-lg border ${
            isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-slate-900 border-slate-800'
          }`}>
            <span className={`text-[11px] uppercase tracking-wider ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
              Максимальный граф
            </span>
            <div className="text-2xl font-mono font-semibold mt-1">
              {data[data.length - 1].n} <span className={`text-xs font-sans font-normal ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>пакетов</span>
            </div>
            <div className={`text-xs mt-1 font-mono ${isLight ? 'text-slate-500' : 'text-slate-500'}`}>
              {data[data.length - 1].edges} направленных рёбер
            </div>
          </div>

          <div className={`p-4 rounded-lg border ${
            isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-slate-900 border-slate-800'
          }`}>
            <span className={`text-[11px] uppercase tracking-wider ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
              Топологическая сортировка
            </span>
            <div className="text-2xl font-mono font-semibold text-emerald-600 dark:text-emerald-400 mt-1">
              {(data[data.length - 1].top_sort_us / 1000).toFixed(2)} <span className={`text-xs font-sans font-normal ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>мс</span>
            </div>
            <div className={`text-xs mt-1 ${isLight ? 'text-slate-500' : 'text-slate-500'}`}>
              Сложность: O(V + E) DFS
            </div>
          </div>

          <div className={`p-4 rounded-lg border ${
            isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-slate-900 border-slate-800'
          }`}>
            <span className={`text-[11px] uppercase tracking-wider ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
              Полное разрешение
            </span>
            <div className="text-2xl font-mono font-semibold text-blue-600 dark:text-blue-400 mt-1">
              {(data[data.length - 1].resolve_us / 1000).toFixed(2)} <span className={`text-xs font-sans font-normal ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>мс</span>
            </div>
            <div className={`text-xs mt-1 ${isLight ? 'text-slate-500' : 'text-slate-500'}`}>
              BFS + Cycle DFS + Topological DFS
            </div>
          </div>
        </div>
      )}

      {/* SVG Scaling Chart */}
      {data && data.length > 0 && (
        <div className={`p-5 rounded-lg border ${
          isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-slate-900 border-slate-800'
        }`}>
          <div className="flex items-center justify-between mb-4">
            <h3 className={`text-xs font-semibold uppercase tracking-wider flex items-center gap-2 ${
              isLight ? 'text-slate-800' : 'text-slate-200'
            }`}>
              <BarChart2 className="w-4 h-4 text-slate-400" />
              График масштабируемости времени от размера графа N
            </h3>
            <div className="flex items-center gap-4 text-[11px]">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-purple-500 rounded"></span>
                <span className={isLight ? 'text-slate-600' : 'text-slate-400'}>Проверка цикла (DFS)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-emerald-500 rounded"></span>
                <span className={isLight ? 'text-slate-600' : 'text-slate-400'}>Топологическая сортировка</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-blue-600 rounded"></span>
                <span className={isLight ? 'text-slate-600' : 'text-slate-400'}>Полный резолвер</span>
              </div>
            </div>
          </div>

          {/* SVG Line Chart */}
          <div className="w-full h-64 relative">
            <svg className="w-full h-full overflow-visible" viewBox="0 0 700 240">
              {/* Horizontal Grid lines */}
              {[0, 60, 120, 180].map(y => (
                <line
                  key={y}
                  x1="50"
                  y1={y + 20}
                  x2="680"
                  y2={y + 20}
                  stroke={isLight ? '#e2e8f0' : '#1e293b'}
                  strokeWidth="1"
                />
              ))}

              {/* Chart lines */}
              {(() => {
                const maxVal = Math.max(...data.map(d => d.resolve_us));
                const getX = (idx) => 60 + (idx / (data.length - 1)) * 600;
                const getY = (val) => 200 - (val / (maxVal || 1)) * 180;

                const pointsResolve = data.map((d, i) => `${getX(i)},${getY(d.resolve_us)}`).join(' ');
                const pointsTopSort = data.map((d, i) => `${getX(i)},${getY(d.top_sort_us)}`).join(' ');
                const pointsCycle = data.map((d, i) => `${getX(i)},${getY(d.cycle_us)}`).join(' ');

                return (
                  <>
                    <polyline
                      fill="none"
                      stroke="#2563eb"
                      strokeWidth="2.5"
                      points={pointsResolve}
                    />
                    <polyline
                      fill="none"
                      stroke="#059669"
                      strokeWidth="2"
                      points={pointsTopSort}
                    />
                    <polyline
                      fill="none"
                      stroke="#9333ea"
                      strokeWidth="2"
                      strokeDasharray="4 4"
                      points={pointsCycle}
                    />

                    {/* Dots & Labels */}
                    {data.map((d, i) => {
                      const cx = getX(i);
                      const cy = getY(d.resolve_us);
                      return (
                        <g key={i}>
                          <circle cx={cx} cy={cy} r="3.5" fill="#2563eb" />
                          <circle cx={cx} cy={getY(d.top_sort_us)} r="3" fill="#059669" />
                          {/* X-axis label */}
                          <text
                            x={cx}
                            y="225"
                            textAnchor="middle"
                            fill={isLight ? '#64748b' : '#94a3b8'}
                            fontSize="10"
                            fontFamily="JetBrains Mono"
                          >
                            N={d.n}
                          </text>
                        </g>
                      );
                    })}
                  </>
                );
              })()}
            </svg>
          </div>
        </div>
      )}

      {/* Results Table */}
      {data && data.length > 0 && (
        <div className={`rounded-lg border overflow-hidden ${
          isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-slate-900 border-slate-800'
        }`}>
          <table className="w-full text-left text-xs">
            <thead className={`border-b font-medium ${
              isLight ? 'bg-slate-50 text-slate-700 border-slate-200' : 'bg-slate-950 text-slate-400 border-slate-800'
            }`}>
              <tr>
                <th className="p-3">Размер (N пакетов)</th>
                <th className="p-3">Рёбер в графе</th>
                <th className="p-3 font-mono">Проверка цикла (мкс)</th>
                <th className="p-3 font-mono">Топологич. сортировка (мкс)</th>
                <th className="p-3 font-mono">Полный резолвер (мкс)</th>
                <th className="p-3">Статус</th>
              </tr>
            </thead>
            <tbody className={`divide-y font-mono ${
              isLight ? 'divide-slate-200 text-slate-800' : 'divide-slate-800 text-slate-300'
            }`}>
              {data.map(row => (
                <tr key={row.n} className={`transition ${isLight ? 'hover:bg-slate-50' : 'hover:bg-slate-800/30'}`}>
                  <td className="p-3 font-semibold">{row.n}</td>
                  <td className={`p-3 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>{row.edges}</td>
                  <td className={`p-3 font-medium ${isLight ? 'text-purple-700' : 'text-purple-300'}`}>{row.cycle_us.toFixed(1)}</td>
                  <td className={`p-3 font-medium ${isLight ? 'text-emerald-700' : 'text-emerald-300'}`}>{row.top_sort_us.toFixed(1)}</td>
                  <td className={`p-3 font-bold ${isLight ? 'text-blue-700' : 'text-blue-400'}`}>{row.resolve_us.toFixed(1)}</td>
                  <td className="p-3 font-sans">
                    <span className={`inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded border ${
                      isLight
                        ? 'text-emerald-700 bg-emerald-50 border-emerald-300 font-medium'
                        : 'text-emerald-400 bg-emerald-950/40 border-emerald-900/50'
                    }`}>
                      <CheckCircle2 className="w-2.5 h-2.5" />
                      OK
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
