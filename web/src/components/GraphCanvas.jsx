import React, { useEffect, useRef, useState, useCallback } from 'react';
import cytoscape from 'cytoscape';
import dagre from 'cytoscape-dagre';
import { Maximize2, ZoomIn, ZoomOut, Trash2 } from 'lucide-react';

cytoscape.use(dagre);

function getGraphStyles(isLight) {
  return [
    {
      selector: 'node',
      style: {
        'shape': 'round-rectangle',
        'background-color': isLight ? '#0f172a' : '#ffffff',
        'border-width': 2,
        'border-color': isLight ? '#334155' : '#cbd5e1',
        'label': 'data(displayLabel)',
        'color': isLight ? '#f8fafc' : '#0f172a',
        'font-family': 'Inter, system-ui, -apple-system, sans-serif',
        'font-size': '11px',
        'font-weight': 700,
        'min-zoomed-font-size': 0, // Текст никогда не скрывается Cytoscape при отдалении
        'text-opacity': 1,
        'text-valign': 'center',
        'text-halign': 'center',
        'text-wrap': 'wrap',
        'text-max-width': 142,
        'width': 154,
        'height': 52,
        'padding': '4px',
        'overlay-opacity': 0,
        'overlay-padding': 0,
      },
    },
    {
      selector: 'node.installed',
      style: {
        'background-color': '#059669',
        'border-color': '#10b981',
        'border-width': 3,
        'label': 'data(displayLabel)',
        'color': '#ffffff',
        'font-weight': 700,
        'text-opacity': 1,
        'min-zoomed-font-size': 0,
      },
    },
    {
      selector: 'node.highlighted-dep',
      style: {
        'background-color': isLight ? '#0284c7' : '#0369a1',
        'border-color': '#38bdf8',
        'border-width': 2.5,
        'label': 'data(displayLabel)',
        'color': '#ffffff',
        'font-weight': 700,
        'text-opacity': 1,
        'min-zoomed-font-size': 0,
        'z-index': 500,
      },
    },
    {
      selector: 'node.installed.highlighted-dep',
      style: {
        'background-color': '#059669',
        'border-color': '#38bdf8',
        'border-width': 3.5,
        'label': 'data(displayLabel)',
        'color': '#ffffff',
        'font-weight': 700,
        'text-opacity': 1,
        'min-zoomed-font-size': 0,
        'z-index': 500,
      },
    },
    {
      selector: 'node:selected, node.active-selected',
      style: {
        'background-color': '#2563eb',
        'border-color': '#93c5fd',
        'border-width': 4,
        'label': 'data(displayLabel)',
        'color': '#ffffff',
        'font-weight': 700,
        'text-opacity': 1,
        'min-zoomed-font-size': 0,
        'overlay-opacity': 0,
        'z-index': 9999,
      },
    },
    {
      selector: 'node.installed.active-selected, node.installed:selected',
      style: {
        'background-color': '#059669',
        'border-color': '#60a5fa',
        'border-width': 4,
        'label': 'data(displayLabel)',
        'color': '#ffffff',
        'font-weight': 700,
        'text-opacity': 1,
        'min-zoomed-font-size': 0,
        'overlay-opacity': 0,
        'z-index': 9999,
      },
    },
    {
      selector: 'node:active',
      style: {
        'overlay-opacity': 0,
      },
    },
    {
      selector: 'edge',
      style: {
        'curve-style': 'bezier',
        'target-arrow-shape': 'triangle',
        'line-color': isLight ? '#475569' : '#cbd5e1',
        'target-arrow-color': isLight ? '#475569' : '#cbd5e1',
        'width': 2.2,
        'arrow-scale': 1.3,
      },
    },
    {
      selector: 'edge[type = "conflict"]',
      style: {
        'line-color': '#ef4444',
        'target-arrow-shape': 'none',
        'line-style': 'dashed',
        'width': 2.5,
      },
    },
    {
      selector: 'edge[type = "replaces"]',
      style: {
        'line-color': '#f59e0b',
        'target-arrow-shape': 'circle',
        'target-arrow-color': '#f59e0b',
        'line-style': 'dotted',
        'width': 2.5,
      },
    },
    {
      selector: 'edge.highlighted-edge',
      style: {
        'line-color': '#2563eb',
        'target-arrow-color': '#2563eb',
        'width': 3.5,
        'z-index': 100,
      },
    },
    {
      selector: 'edge.faded',
      style: {
        'opacity': 0.12,
      },
    },
    {
      selector: 'node.faded',
      style: {
        'label': 'data(displayLabel)',
        'border-opacity': 0.45,
        'opacity': 1,
        'text-opacity': 1,
        'min-zoomed-font-size': 0,
      },
    },
  ];
}

export default function GraphCanvas({
  fullGraph,
  selectedPkg,
  onSelectPkg,
  onVersionChange,
  onRequestUninstallAll,
  installedNames,
  planData,
  theme
}) {
  const containerRef = useRef(null);
  const cyRef = useRef(null);
  const onSelectPkgRef = useRef(onSelectPkg);
  onSelectPkgRef.current = onSelectPkg;
  const onVersionChangeRef = useRef(onVersionChange);
  onVersionChangeRef.current = onVersionChange;
  const isUserGraphTapRef = useRef(false);
  const hasInitialFitRef = useRef(false);

  const [filterMode, setFilterMode] = useState('all'); // 'all', 'installed'
  const isLight = theme === 'light';

  // 1. Initialize Cytoscape ONCE on mount
  useEffect(() => {
    if (!containerRef.current) return;

    const cy = cytoscape({
      container: containerRef.current,
      boxSelectionEnabled: false,
      autounselectify: false,
      wheelSensitivity: 0.25,
      motionBlur: false,
      textureOnViewport: false,
      hideEdgesOnViewport: false,
      style: getGraphStyles(isLight),
    });

    cy.on('tap', 'node', (evt) => {
      isUserGraphTapRef.current = true;
      const node = evt.target;
      if (onSelectPkgRef.current) {
        onSelectPkgRef.current({
          name: node.id(),
          version: node.data('version'),
          availableVersions: node.data('availableVersions'),
          description: node.data('description'),
        });
      }
    });

    // Double tap directly on a node switches to its next available version
    cy.on('dbltap', 'node', (evt) => {
      const node = evt.target;
      const versions = node.data('availableVersions');
      const curVer = node.data('version');
      if (versions && versions.length > 1 && onVersionChangeRef.current) {
        const curIdx = versions.indexOf(curVer);
        const nextIdx = (curIdx + 1) % versions.length;
        const nextVer = versions[nextIdx];
        onVersionChangeRef.current(node.id(), nextVer);
      }
    });

    cy.on('tap', (evt) => {
      if (evt.target === cy) {
        cy.elements().removeClass('faded highlighted-dep highlighted-edge active-selected');
        cy.$(':selected').unselect();
      }
    });

    cyRef.current = cy;

    return () => {
      cy.destroy();
      cyRef.current = null;
    };
  }, []);

  // 2. Smoothly update styles when global theme changes
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.style(getGraphStyles(isLight)).update();
  }, [isLight]);

  // Centralized selection & smooth focus logic
  const applySelection = useCallback((pkg, shouldCenter = true) => {
    const cy = cyRef.current;
    if (!cy || !pkg) return;

    // Reset previous selection and highlights
    cy.elements().removeClass('faded highlighted-dep highlighted-edge active-selected');
    cy.$(':selected').unselect();

    const targetNode = cy.getElementById(pkg.name);
    if (!targetNode || targetNode.length === 0) return;

    // 1. Mark selected
    targetNode.select();
    targetNode.addClass('active-selected');

    // 2. Highlight direct dependencies & dependents
    const outgoers = targetNode.outgoers();
    const incomers = targetNode.incomers();

    outgoers.nodes().addClass('highlighted-dep');
    incomers.nodes().addClass('highlighted-dep');
    outgoers.edges().addClass('highlighted-edge');
    incomers.edges().addClass('highlighted-edge');

    // 3. Faded non-connected
    const connectedEdges = outgoers.edges().union(incomers.edges());
    cy.edges().difference(connectedEdges).addClass('faded');

    const connectedNodes = targetNode.union(outgoers.nodes()).union(incomers.nodes());
    cy.nodes().difference(connectedNodes).addClass('faded');

    // 4. Center node smoothly without changing zoom
    if (shouldCenter && !isUserGraphTapRef.current) {
      const pan = cy.pan();
      const zoom = cy.zoom();
      const nodePos = targetNode.position();
      const w = cy.width();
      const h = cy.height();

      const targetPanX = (w / 2) - (nodePos.x * zoom);
      const targetPanY = (h / 2) - (nodePos.y * zoom);

      const dx = targetPanX - pan.x;
      const dy = targetPanY - pan.y;

      if (Math.hypot(dx, dy) > 20) {
        cy.animate({
          pan: { x: targetPanX, y: targetPanY },
          duration: 280,
          easing: 'ease-in-out-cubic',
        });
      }
    }
    isUserGraphTapRef.current = false;
  }, []);

  // 3. Update elements when graph data or filters change
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy || !fullGraph || !fullGraph.nodes || fullGraph.nodes.length === 0) return;

    if (cy.nodes().length === 0) {
      // First initialization of nodes and dagre layout
      const elements = [
        ...fullGraph.nodes.map(n => ({
          group: 'nodes',
          data: {
            id: n.id,
            name: n.name || n.id,
            label: n.id,
            displayLabel: n.displayLabel || `${n.id}\nv${n.version}`,
            version: n.version,
            availableVersions: n.availableVersions || [n.version],
            description: n.description,
            installed: installedNames.includes(n.id),
          },
          classes: installedNames.includes(n.id) ? 'installed' : '',
        })),
        ...(fullGraph.edges || []).map((e, idx) => ({
          group: 'edges',
          data: {
            id: `${e.source}->${e.target}-${e.type || 'dep'}-${idx}`,
            source: e.source,
            target: e.target,
            type: e.type || 'dependency',
          },
        })),
      ];

      cy.add(elements);

      const layout = cy.layout({
        name: 'dagre',
        rankDir: 'TB',
        nodeSep: 60,
        rankSep: 90,
        edgeSep: 30,
        padding: 35,
      });
      layout.run();

      if (!hasInitialFitRef.current) {
        cy.fit(undefined, 40);
        hasInitialFitRef.current = true;
      }
    } else {
      // Graph already loaded: update data and edges smoothly without moving nodes or resetting camera
      cy.batch(() => {
        fullGraph.nodes.forEach(n => {
          const node = cy.getElementById(n.id);
          if (node && node.length > 0) {
            node.data('version', n.version);
            node.data('displayLabel', n.displayLabel || `${n.id}\nv${n.version}`);
            node.data('availableVersions', n.availableVersions);
            if (installedNames.includes(n.id)) {
              node.addClass('installed');
            } else {
              node.removeClass('installed');
            }
          }
        });

        // Re-sync edges to match current package versions
        cy.edges().remove();
        const newEdges = (fullGraph.edges || []).map((e, idx) => ({
          group: 'edges',
          data: {
            id: `${e.source}->${e.target}-${e.type || 'dep'}-${idx}`,
            source: e.source,
            target: e.target,
            type: e.type || 'dependency',
          },
        }));
        cy.add(newEdges);
      });
    }

    // Filter mode
    cy.batch(() => {
      if (filterMode === 'installed') {
        const installedSet = new Set(installedNames);
        cy.nodes().forEach(n => {
          n.style('display', installedSet.has(n.id()) ? 'element' : 'none');
        });
        cy.edges().forEach(e => {
          const srcOk = installedSet.has(e.source().id());
          const tgtOk = installedSet.has(e.target().id());
          e.style('display', srcOk && tgtOk ? 'element' : 'none');
        });
      } else {
        cy.elements().style('display', 'element');
      }
    });

    if (selectedPkg) {
      applySelection(selectedPkg, false);
    }
  }, [fullGraph, filterMode, installedNames, applySelection]);

  // 4. Highlight active node & its dependency chain whenever selectedPkg changes
  useEffect(() => {
    if (selectedPkg) {
      applySelection(selectedPkg, true);
    }
  }, [selectedPkg, applySelection]);

  const handleFit = useCallback(() => {
    if (cyRef.current) cyRef.current.fit(undefined, 40);
  }, []);

  const handleZoomIn = useCallback(() => {
    if (cyRef.current) cyRef.current.zoom(cyRef.current.zoom() * 1.25);
  }, []);

  const handleZoomOut = useCallback(() => {
    if (cyRef.current) cyRef.current.zoom(cyRef.current.zoom() * 0.8);
  }, []);

  return (
    <div className={`flex-1 relative flex flex-col h-full overflow-hidden transition-colors duration-150 ${
      isLight ? 'bg-[#f1f5f9]' : 'bg-[#0b1120]'
    }`}>
      {/* Top Controls Bar */}
      <div className="absolute top-3 left-3 right-3 z-10 flex items-center justify-between pointer-events-none">
        {/* Left Filter Buttons */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <div className={`flex items-center gap-1 backdrop-blur p-1 rounded-lg border shadow-lg ${
            isLight ? 'bg-white/95 border-slate-300' : 'bg-slate-900/95 border-slate-800'
          }`}>
            <button
              onClick={() => setFilterMode('all')}
              className={`text-xs px-2.5 py-1 rounded font-medium transition ${
                filterMode === 'all'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Весь граф ({fullGraph.nodes.length || 36})
            </button>
            <button
              onClick={() => setFilterMode('installed')}
              className={`text-xs px-2.5 py-1 rounded font-medium transition ${
                filterMode === 'installed'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Установленные ({installedNames.length})
            </button>
          </div>

          {installedNames.length > 0 && onRequestUninstallAll && (
            <button
              onClick={onRequestUninstallAll}
              className={`text-xs px-2.5 py-1.5 rounded-lg border backdrop-blur font-medium transition flex items-center gap-1.5 shadow-lg ${
                isLight
                  ? 'bg-white/95 border-red-200 text-red-600 hover:bg-red-50'
                  : 'bg-slate-900/95 border-red-900/50 text-red-400 hover:bg-red-950/60'
              }`}
              title="Каскадно удалить все установленные пакеты и файлы"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Очистить всё ({installedNames.length})
            </button>
          )}
        </div>

        {/* Right Tools (Fit, Zoom) */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <div className={`backdrop-blur p-1 rounded-lg border flex items-center gap-0.5 shadow-lg ${
            isLight ? 'bg-white/95 border-slate-300' : 'bg-slate-900/95 border-slate-800'
          }`}>
            <button
              onClick={handleZoomIn}
              title="Приблизить"
              className={`p-1.5 rounded transition ${
                isLight ? 'text-slate-600 hover:text-slate-900 hover:bg-slate-100' : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800'
              }`}
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={handleZoomOut}
              title="Отдалить"
              className={`p-1.5 rounded transition ${
                isLight ? 'text-slate-600 hover:text-slate-900 hover:bg-slate-100' : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800'
              }`}
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={handleFit}
              title="Вписать в экран"
              className={`p-1.5 rounded transition ${
                isLight ? 'text-slate-600 hover:text-slate-900 hover:bg-slate-100' : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800'
              }`}
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Legend at bottom left */}
      <div className={`absolute bottom-3 left-3 z-10 backdrop-blur px-3 py-2 rounded-lg border text-[11px] flex items-center gap-4 pointer-events-none shadow-lg ${
        isLight ? 'bg-white/90 border-slate-300 text-slate-700' : 'bg-slate-900/90 border-slate-800 text-slate-300'
      }`}>
        <div className="flex items-center gap-1.5">
          <span className={`w-3.5 h-3 rounded-sm border-2 ${
            isLight ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-400'
          }`}></span>
          <span className="font-medium">Пакет</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className={`w-3.5 h-3 rounded-sm border-2 ${
            isLight ? 'bg-emerald-950 border-emerald-500' : 'bg-emerald-100 border-emerald-600'
          }`}></span>
          <span className={`font-medium ${isLight ? 'text-emerald-600' : 'text-emerald-700'}`}>Установлен</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className={`w-5 h-0.5 ${isLight ? 'bg-slate-600' : 'bg-slate-300'}`}></span>
          <span>Зависимость</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-5 h-0.5 border-b-2 border-dashed border-red-500"></span>
          <span>Конфликт</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-5 h-0.5 border-b-2 border-dotted border-amber-500"></span>
          <span>Вытесняет</span>
        </div>
      </div>

      {/* Cytoscape Container with high-contrast dot grid */}
      <div
        ref={containerRef}
        className={`w-full h-full cursor-grab active:cursor-grabbing ${
          isLight
            ? 'bg-[#f8fafc] bg-[radial-gradient(#94a3b8_1.2px,transparent_1.2px)] [background-size:24px_24px]'
            : 'bg-[#0b1120] bg-[radial-gradient(#334155_1.2px,transparent_1.2px)] [background-size:24px_24px]'
        }`}
      />
    </div>
  );
}
