import { useRef, useState, type FC } from 'react';

type Tab = 'dashboard' | 'positions' | 'add';

interface HeaderProps {
  activeTab: Tab;
  onTabChange: (tab: Tab) => void;
  dark: boolean;
  onToggleTheme: () => void;
  onExport: () => void;
  onImport: (json: string) => void;
}

const Header: FC<HeaderProps> = ({ activeTab, onTabChange, dark, onToggleTheme, onExport, onImport }) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [importStatus, setImportStatus] = useState<'idle' | 'ok' | 'err'>('idle');

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const text = ev.target?.result as string;
        JSON.parse(text); // validate before passing up
        onImport(text);
        setImportStatus('ok');
      } catch {
        setImportStatus('err');
      }
      setTimeout(() => setImportStatus('idle'), 2500);
      if (fileRef.current) fileRef.current.value = '';
    };
    reader.readAsText(file);
  };

  return (
    <header
      className="fixed top-0 left-0 right-0 z-50 border-b"
      style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}
    >
      <div className="max-w-[1200px] mx-auto px-4 md:px-6 h-14 flex items-center gap-6">
        {/* Logo */}
        <button
          onClick={() => onTabChange('dashboard')}
          className="flex items-center gap-2 shrink-0"
        >
          <div
            className="w-7 h-7 flex items-center justify-center text-xs font-bold"
            style={{ backgroundColor: 'var(--primary)', color: 'var(--primary-foreground)' }}
          >
            SP
          </div>
          <span className="font-semibold text-sm tracking-tight hidden sm:block">SwingPro</span>
        </button>

        {/* Divider */}
        <div className="h-5 w-px shrink-0" style={{ backgroundColor: 'var(--border)' }} />

        {/* Nav Tabs */}
        <nav className="flex items-center gap-1 flex-1">
          {(['dashboard', 'positions', 'add'] as Tab[]).map((tab) => {
            const labels: Record<Tab, string> = {
              dashboard: 'Dashboard',
              positions: 'Positions',
              add: '+ New Position',
            };
            const isActive = activeTab === tab;
            return (
              <button
                key={tab}
                onClick={() => onTabChange(tab)}
                className="px-3 py-1.5 text-sm font-medium transition-all duration-150"
                style={{
                  color: isActive ? 'var(--foreground)' : 'var(--muted-foreground)',
                  backgroundColor: isActive ? 'var(--secondary)' : 'transparent',
                  borderBottom: isActive ? '2px solid var(--primary)' : '2px solid transparent',
                }}
              >
                {labels[tab]}
              </button>
            );
          })}
        </nav>

        {/* Right-side actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Import feedback */}
          {importStatus !== 'idle' && (
            <span
              className="text-xs font-medium px-2 py-1"
              style={{
                color: importStatus === 'ok' ? 'var(--profit)' : 'var(--loss)',
                backgroundColor: importStatus === 'ok' ? '#00c97a18' : '#f03e3e18',
              }}
            >
              {importStatus === 'ok' ? '✓ Imported' : '✕ Invalid file'}
            </span>
          )}

          {/* Import */}
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={handleFileChange}
          />
          <button
            onClick={() => fileRef.current?.click()}
            className="h-8 px-3 text-xs font-medium border transition-colors hover:opacity-80"
            style={{ borderColor: 'var(--border)', color: 'var(--muted-foreground)', backgroundColor: 'var(--secondary)' }}
            title="Import positions from JSON"
          >
            Import
          </button>

          {/* Export */}
          <button
            onClick={onExport}
            className="h-8 px-3 text-xs font-medium border transition-colors hover:opacity-80"
            style={{ borderColor: 'var(--border)', color: 'var(--muted-foreground)', backgroundColor: 'var(--secondary)' }}
            title="Export positions to JSON"
          >
            Export
          </button>

          {/* Divider */}
          <div className="h-5 w-px" style={{ backgroundColor: 'var(--border)' }} />

          {/* Theme Toggle */}
          <button
            onClick={onToggleTheme}
            className="w-8 h-8 flex items-center justify-center text-sm transition-colors"
            style={{ color: 'var(--muted-foreground)', border: '1px solid var(--border)' }}
            title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {dark ? '☀' : '☽'}
          </button>
        </div>
      </div>
    </header>
  );
};

export default Header;
