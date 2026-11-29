import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Header from './components/Header.jsx';
import PackageList from './components/PackageList.jsx';
import GraphCanvas from './components/GraphCanvas.jsx';
import PackageDetails from './components/PackageDetails.jsx';
import PlanModal from './components/PlanModal.jsx';
import RemoveModal from './components/RemoveModal.jsx';
import BenchmarkView from './components/BenchmarkView.jsx';

function compareVersionsDesc(a, b) {
  const pa = String(a).split('.').map(Number);
  const pb = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const diff = (pb[i] || 0) - (pa[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export default function App() {
  const [theme, setTheme] = useState('dark'); // 'dark' | 'light'
  const isLight = theme === 'light';

  const [activeTab, setActiveTab] = useState('graph');
  const [rawCatalog, setRawCatalog] = useState([]);
  const [selectedVersions, setSelectedVersions] = useState({});
  const [installedData, setInstalledData] = useState({ installed: [] });
  const [selectedPkg, setSelectedPkg] = useState(null);

  // Plan modal state
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [planData, setPlanData] = useState(null);
  const [planTarget, setPlanTarget] = useState('');
  const [planTargetVersion, setPlanTargetVersion] = useState('');
  const [planLoading, setPlanLoading] = useState(false);
  const [planError, setPlanError] = useState(null);

  // Remove / cascade modal state
  const [removeModalOpen, setRemoveModalOpen] = useState(false);
  const [removeMode, setRemoveMode] = useState('single'); // 'single' | 'all'
  const [removePlan, setRemovePlan] = useState(null);
  const [removeTarget, setRemoveTarget] = useState('');
  const [removeIncludeUnused, setRemoveIncludeUnused] = useState(false);
  const [removeLoading, setRemoveLoading] = useState(false);
  const [removeError, setRemoveError] = useState(null);

  const [actionLoading, setActionLoading] = useState(false);

  // 1. Fetch catalog
  const fetchCatalog = useCallback(async () => {
    try {
      const res = await fetch('/api/catalog');
      const data = await res.json();
      if (Array.isArray(data)) {
        setRawCatalog(data);
      }
    } catch (e) {
      console.error('Failed to fetch catalog:', e);
    }
  }, []);

  // 2. Fetch installed packages
  const fetchInstalled = useCallback(async () => {
    try {
      const res = await fetch('/api/installed');
      const data = await res.json();
      if (data && data.installed) {
        setInstalledData(data);
      }
    } catch (e) {
      console.error('Failed to fetch installed:', e);
    }
  }, []);

  useEffect(() => {
    fetchCatalog();
    fetchInstalled();
  }, [fetchCatalog, fetchInstalled]);

  // Compute active packages (one per unique name) with default to latest version
  const activePackages = useMemo(() => {
    if (!rawCatalog || rawCatalog.length === 0) return [];
    const grouped = new Map();
    for (const item of rawCatalog) {
      if (!grouped.has(item.name)) grouped.set(item.name, []);
      grouped.get(item.name).push(item);
    }
    const result = [];
    for (const [name, list] of grouped.entries()) {
      const sorted = [...list].sort((a, b) => compareVersionsDesc(a.version, b.version));
      // By default use chosen version or first version in list (most recent)
      const chosenVer = selectedVersions[name] || sorted[0].version;
      const activeItem = sorted.find(v => v.version === chosenVer) || sorted[0];
      result.push({
        ...activeItem,
        availableVersions: sorted.map(v => v.version),
        allVersionsData: sorted,
      });
    }
    return result;
  }, [rawCatalog, selectedVersions]);

  // Dynamic graph nodes & edges matching the currently chosen versions
  const fullGraph = useMemo(() => {
    if (activePackages.length === 0) return { nodes: [], edges: [] };

    const nodes = activePackages.map(p => ({
      id: p.name,
      name: p.name,
      version: p.version,
      availableVersions: p.availableVersions,
      description: p.description,
      displayLabel: `${p.name}\nv${p.version}`,
    }));

    const edges = [];
    const seenConflicts = new Set();
    for (const p of activePackages) {
      if (p.dependencies) {
        for (const dep of p.dependencies) {
          edges.push({
            source: p.name,
            target: dep.name,
            type: 'dependency',
            versionReq: `${dep.op} ${dep.version}`,
          });
        }
      }
      if (p.conflicts) {
        for (const conf of p.conflicts) {
          const pairKey = [p.name, conf.name].sort().join('<->');
          if (!seenConflicts.has(pairKey)) {
            seenConflicts.add(pairKey);
            edges.push({
              source: p.name,
              target: conf.name,
              type: 'conflict',
              versionReq: conf.op !== 'ANY' ? `${conf.op} ${conf.version}` : '',
            });
          }
        }
      }
      if (p.replaces) {
        for (const repl of p.replaces) {
          edges.push({
            source: p.name,
            target: repl,
            type: 'replaces',
          });
        }
      }
    }
    return { nodes, edges };
  }, [activePackages]);

  // Keep selectedPkg synchronized with activePackages
  useEffect(() => {
    if (activePackages.length === 0) return;
    if (selectedPkg) {
      const match = activePackages.find(p => p.name === selectedPkg.name);
      if (match && (match.version !== selectedPkg.version || match.dependencies !== selectedPkg.dependencies || match.allVersionsData !== selectedPkg.allVersionsData)) {
        setSelectedPkg(match);
      }
    } else {
      setSelectedPkg(activePackages.find(p => p.name === 'nginx') || activePackages[0]);
    }
  }, [activePackages, selectedPkg]);

  const installedNames = useMemo(() => (installedData.installed || []).map(p => p.name), [installedData]);

  const handleSelectPkg = useCallback((pkg) => {
    const full = activePackages.find(p => p.name === pkg.name) || pkg;
    setSelectedPkg({ ...full });
  }, [activePackages]);

  const handleJumpToPkg = useCallback((pkgName) => {
    const target = activePackages.find(p => p.name === pkgName);
    if (target) {
      setSelectedPkg({ ...target });
    }
  }, [activePackages]);

  // Handle version change directly for a package
  const handleVersionChange = useCallback((pkgName, newVersion) => {
    setSelectedVersions(prev => ({
      ...prev,
      [pkgName]: newVersion,
    }));
  }, []);

  // Open install plan modal with specific version
  const handleOpenPlan = async (pkgName, version) => {
    const targetVer = version || selectedVersions[pkgName] || activePackages.find(p => p.name === pkgName)?.version;
    setPlanTarget(pkgName);
    setPlanTargetVersion(targetVer || '');
    setPlanLoading(true);
    setPlanError(null);
    setPlanModalOpen(true);
    try {
      const query = targetVer
        ? `/api/plan?pkg=${encodeURIComponent(pkgName)}&version=${encodeURIComponent(targetVer)}`
        : `/api/plan?pkg=${encodeURIComponent(pkgName)}`;
      const res = await fetch(query);
      const data = await res.json();
      if (data.success) {
        setPlanData(data);
      } else {
        setPlanError(data.error || 'Ошибка разрешения зависимостей');
        setPlanData(null);
      }
    } catch (e) {
      setPlanError(e.message);
      setPlanData(null);
    } finally {
      setPlanLoading(false);
    }
  };

  // Execute install with specific version
  const handleExecuteInstall = async (pkgName, version) => {
    setPlanLoading(true);
    try {
      const res = await fetch('/api/install', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pkg: pkgName, version: version || planTargetVersion }),
      });
      const data = await res.json();
      if (data.success) {
        setPlanModalOpen(false);
        await fetchInstalled();
      } else {
        setPlanError(data.error || 'Ошибка при установке пакета');
      }
    } catch (e) {
      setPlanError(e.message);
    } finally {
      setPlanLoading(false);
    }
  };

  // Open cascade-aware removal modal for a single package
  const handleUninstall = async (pkgName) => {
    setRemoveMode('single');
    setRemoveTarget(pkgName);
    setRemovePlan(null);
    setRemoveError(null);
    setRemoveIncludeUnused(false);
    setRemoveLoading(true);
    setRemoveModalOpen(true);
    try {
      const res = await fetch(`/api/remove-plan?pkg=${encodeURIComponent(pkgName)}`);
      const data = await res.json();
      if (data.success) {
        setRemovePlan(data);
      } else {
        setRemoveError(data.error || 'Не удалось построить план удаления');
      }
    } catch (e) {
      setRemoveError(e.message);
    } finally {
      setRemoveLoading(false);
    }
  };

  // Open confirmation modal to remove all installed packages & files
  const handleRequestUninstallAll = () => {
    setRemoveMode('all');
    setRemoveTarget('');
    setRemovePlan(null);
    setRemoveError(null);
    setRemoveIncludeUnused(false);
    setRemoveLoading(false);
    setRemoveModalOpen(true);
  };

  // Confirm single / cascade uninstall
  const handleConfirmRemoveSingle = async (pkgName, cascade, withUnused) => {
    setRemoveLoading(true);
    setActionLoading(true);
    try {
      const res = await fetch('/api/uninstall', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pkg: pkgName, cascade, withUnused }),
      });
      const data = await res.json();
      if (data.success) {
        setRemoveModalOpen(false);
        await fetchInstalled();
      } else {
        setRemoveError(data.error || 'Ошибка при удалении пакета');
      }
    } catch (e) {
      setRemoveError(e.message);
    } finally {
      setRemoveLoading(false);
      setActionLoading(false);
    }
  };

  // Confirm full wipe of all installed packages & files
  const handleConfirmRemoveAll = async () => {
    setRemoveLoading(true);
    setActionLoading(true);
    try {
      const res = await fetch('/api/uninstall-all', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setRemoveModalOpen(false);
        await fetchInstalled();
      } else {
        setRemoveError(data.error || 'Ошибка полной очистки');
      }
    } catch (e) {
      setRemoveError(e.message);
    } finally {
      setRemoveLoading(false);
      setActionLoading(false);
    }
  };

  return (
    <div className={`flex flex-col h-screen w-screen overflow-hidden font-sans transition-colors duration-150 ${
      isLight ? 'bg-slate-50 text-slate-900' : 'bg-[#090d16] text-slate-100'
    }`}>
      {/* Top Header */}
      <Header
        totalPackages={activePackages.length}
        installedCount={installedNames.length}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        theme={theme}
        setTheme={setTheme}
      />

      {/* Main Body */}
      {activeTab === 'graph' ? (
        <div className="flex-1 flex overflow-hidden">
          {/* Left: Package List */}
          <PackageList
            packages={activePackages}
            installedPackages={installedData.installed || []}
            installedNames={installedNames}
            selectedPkg={selectedPkg}
            onSelectPkg={handleSelectPkg}
            theme={theme}
          />

          {/* Center: Graph Canvas */}
          <GraphCanvas
            fullGraph={fullGraph}
            selectedPkg={selectedPkg}
            onSelectPkg={handleSelectPkg}
            onVersionChange={handleVersionChange}
            onRequestUninstallAll={handleRequestUninstallAll}
            installedNames={installedNames}
            planData={planData}
            theme={theme}
          />

          {/* Right: Package Details Inspector */}
          <PackageDetails
            pkg={selectedPkg}
            installedPackages={installedData.installed || []}
            onOpenPlan={handleOpenPlan}
            onUninstall={handleUninstall}
            onJumpToPkg={handleJumpToPkg}
            onVersionChange={handleVersionChange}
            actionLoading={actionLoading}
            theme={theme}
          />
        </div>
      ) : (
        <BenchmarkView theme={theme} />
      )}

      {/* Plan & Confirmation Dialog */}
      <PlanModal
        isOpen={planModalOpen}
        onClose={() => setPlanModalOpen(false)}
        plan={planData}
        targetPkgName={planTarget}
        targetVersion={planTargetVersion}
        onExecuteInstall={handleExecuteInstall}
        loading={planLoading}
        error={planError}
        theme={theme}
      />

      {/* Cascade Removal Warning & Confirmation Dialog */}
      <RemoveModal
        isOpen={removeModalOpen}
        onClose={() => setRemoveModalOpen(false)}
        mode={removeMode}
        plan={removePlan}
        installedPackages={installedData.installed || []}
        targetPkgName={removeTarget}
        includeUnused={removeIncludeUnused}
        setIncludeUnused={setRemoveIncludeUnused}
        onConfirmSingle={handleConfirmRemoveSingle}
        onConfirmAll={handleConfirmRemoveAll}
        loading={removeLoading}
        error={removeError}
        theme={theme}
      />
    </div>
  );
}
