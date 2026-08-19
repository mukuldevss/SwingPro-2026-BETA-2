import { useState, useEffect, useCallback } from 'react';
import Header from './components/Header';
import Dashboard from './components/Dashboard';
import Positions from './components/Positions';
import AddPosition from './components/AddPosition';
import PositionDetail from './components/PositionDetail';
import { usePortfolio } from './store/portfolio';
import type { Position } from './types';

type Tab = 'dashboard' | 'positions' | 'add';

export default function App() {
  const [dark, setDark] = useState(() => {
    const saved = localStorage.getItem('swingpro_theme');
    return saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
  });
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');
  const [detailId, setDetailId] = useState<string | null>(null);

  const { positions, addPosition, updatePosition, closePosition, deletePosition, setPositions, stats, pnlHistory } =
    usePortfolio();

  const handleExport = useCallback(() => {
    const blob = new Blob([JSON.stringify(positions, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const now = new Date();
    const date = now.toISOString().split('T')[0];
    const time = now.toTimeString().slice(0, 8).replace(/:/g, '-');
    a.download = `swingpro-export-${date}_${time}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [positions]);

  const handleImport = useCallback((json: string) => {
    try {
      const parsed: Position[] = JSON.parse(json);
      if (Array.isArray(parsed)) setPositions(parsed);
    } catch {}
  }, [setPositions]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('swingpro_theme', dark ? 'dark' : 'light');
  }, [dark]);

  const handleTabChange = (tab: Tab) => {
    setDetailId(null);
    setActiveTab(tab);
  };

  const detailPosition = detailId ? positions.find((p) => p.id === detailId) : null;

  return (
    <div style={{ backgroundColor: 'var(--background)', minHeight: '100vh' }}>
      <Header
        activeTab={activeTab}
        onTabChange={handleTabChange}
        dark={dark}
        onToggleTheme={() => setDark((d) => !d)}
        onExport={handleExport}
        onImport={handleImport}
      />

      {/* Main Content */}
      <main className="max-w-[1200px] mx-auto px-4 md:px-6 pt-20 pb-12">
        {/* Page Title Row */}
        {!detailId && (
          <div className="mb-6 flex items-end justify-between">
            <div>
              <h1 className="text-xl font-bold tracking-tight">
                {activeTab === 'dashboard' && 'Portfolio Overview'}
                {activeTab === 'positions' && 'Positions'}
                {activeTab === 'add' && 'New Position'}
              </h1>
              <p className="text-sm mt-0.5" style={{ color: 'var(--muted-foreground)' }}>
                {activeTab === 'dashboard' && `${stats.openPositions} open · ${stats.closedPositions} closed`}
                {activeTab === 'positions' && `${positions.length} total positions`}
                {activeTab === 'add' && 'Log a new swing trade'}
              </p>
            </div>
            {activeTab === 'positions' && (
              <button
                onClick={() => handleTabChange('add')}
                className="px-4 py-2 text-sm font-medium transition-opacity hover:opacity-90"
                style={{ backgroundColor: 'var(--primary)', color: 'var(--primary-foreground)' }}
              >
                + Add Position
              </button>
            )}
          </div>
        )}

        {/* Detail View */}
        {detailId && detailPosition && (
          <PositionDetail
            position={detailPosition}
            onUpdate={(updates) => updatePosition(detailId, updates)}
            onClose={(price) => {
              closePosition(detailId, price);
              setDetailId(null);
              setActiveTab('positions');
            }}
            onBack={() => {
              setDetailId(null);
            }}
          />
        )}

        {/* Tab Views */}
        {!detailId && activeTab === 'dashboard' && (
          <Dashboard
            stats={stats}
            pnlHistory={pnlHistory}
            positions={positions}
            onNavigate={handleTabChange}
          />
        )}
        {!detailId && activeTab === 'positions' && (
          <Positions
            positions={positions}
            onUpdatePosition={updatePosition}
            onClosePosition={closePosition}
            onDeletePosition={deletePosition}
            onViewDetail={(id) => {
              setDetailId(id);
            }}
          />
        )}
        {!detailId && activeTab === 'add' && (
          <AddPosition
            onAdd={addPosition}
            onSuccess={() => handleTabChange('positions')}
          />
        )}
      </main>

      {/* Footer */}
      <footer
        className="border-t py-5 text-center text-xs"
        style={{ borderColor: 'var(--border)', color: 'var(--muted-foreground)' }}
      >
        <div className="max-w-[1200px] mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>
            <strong>SwingPro</strong> — Client-side swing trading journal
          </span>
          <span>Data stored locally · LTP via Yahoo Finance · For informational use only</span>
        </div>
      </footer>
    </div>
  );
}
