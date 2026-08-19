import { useState, type FC } from 'react';
import type { Position } from '../types';
import { formatINR, formatPct, pnlColor, formatDate, daysSince } from '../utils/format';
import { useLTP } from '../hooks/useLTP';
import TradeBar from './TradeBar';

interface PositionsProps {
  positions: Position[];
  onUpdatePosition: (id: string, updates: Partial<Position>) => void;
  onClosePosition: (id: string, closePrice: number) => void;
  onDeletePosition: (id: string) => void;
  onViewDetail: (id: string) => void;
}

type ViewMode = 'table' | 'card';
type FilterStatus = 'all' | 'open' | 'closed';

const Positions: FC<PositionsProps> = ({
  positions,
  onUpdatePosition,
  onClosePosition,
  onDeletePosition,
  onViewDetail,
}) => {
  const [viewMode, setViewMode] = useState<ViewMode>('table');
  const [filter, setFilter] = useState<FilterStatus>('all');
  const [sortBy, setSortBy] = useState<'date' | 'pnl' | 'symbol'>('date');
  const [ltpEnabled, setLtpEnabled] = useState(false);
  const [closeModal, setCloseModal] = useState<{ id: string; symbol: string } | null>(null);
  const [closePrice, setClosePrice] = useState('');
  const { fetchAllPrices, loading, errors } = useLTP();

  const filtered = positions
    .filter((p) => filter === 'all' || p.status === filter)
    .sort((a, b) => {
      if (sortBy === 'date') return a.entryDate > b.entryDate ? -1 : 1;
      if (sortBy === 'symbol') return a.symbol.localeCompare(b.symbol);
      const aPnl = ((a.lastPrice ?? a.entryPrice) - a.entryPrice) * a.quantity;
      const bPnl = ((b.lastPrice ?? b.entryPrice) - b.entryPrice) * b.quantity;
      return bPnl - aPnl;
    });

  const handleFetchLTP = async () => {
    const symbols = positions
      .filter((p) => p.status === 'open')
      .map((p) => ({ symbol: p.symbol, exchange: p.exchange }));
    const results = await fetchAllPrices(symbols);
    Object.entries(results).forEach(([symbol, price]) => {
      const pos = positions.find((p) => p.symbol === symbol);
      if (pos) onUpdatePosition(pos.id, { lastPrice: price });
    });
  };

  const handleClose = () => {
    if (!closeModal) return;
    const price = parseFloat(closePrice);
    if (!isNaN(price) && price > 0) {
      onClosePosition(closeModal.id, price);
      setCloseModal(null);
      setClosePrice('');
    }
  };

  const openCount = positions.filter((p) => p.status === 'open').length;
  const isFetching = Object.values(loading ?? {}).some(Boolean);

  return (
    <div>
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <div className="flex items-center gap-1">
          {(['all', 'open', 'closed'] as FilterStatus[]).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className="px-3 py-1.5 text-xs font-medium capitalize transition-colors"
              style={{
                backgroundColor: filter === f ? 'var(--foreground)' : 'var(--secondary)',
                color: filter === f ? 'var(--background)' : 'var(--secondary-foreground)',
              }}
            >
              {f}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 ml-auto">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'date' | 'pnl' | 'symbol')}
            className="text-xs px-2 py-1.5 border outline-none"
            style={{
              backgroundColor: 'var(--secondary)',
              borderColor: 'var(--border)',
              color: 'var(--foreground)',
            }}
          >
            <option value="date">Sort: Date</option>
            <option value="pnl">Sort: P&L</option>
            <option value="symbol">Sort: Symbol</option>
          </select>

          {/* LTP Toggle */}
          <label className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium cursor-pointer border" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--secondary)' }}>
            <span style={{ color: 'var(--muted-foreground)' }}>Live LTP</span>
            <span
              className="w-7 h-4 relative inline-block"
              onClick={() => {
                const next = !ltpEnabled;
                setLtpEnabled(next);
                if (next) handleFetchLTP();
              }}
            >
              <span
                className="block w-full h-full transition-colors"
                style={{ backgroundColor: ltpEnabled ? 'var(--primary)' : 'var(--border)' }}
              />
              <span
                className="absolute top-0.5 w-3 h-3 bg-white transition-all"
                style={{ left: ltpEnabled ? '13px' : '2px' }}
              />
            </span>
          </label>

          {ltpEnabled && openCount > 0 && (
            <button
              onClick={handleFetchLTP}
              disabled={isFetching}
              className="px-3 py-1.5 text-xs font-medium border transition-colors"
              style={{
                borderColor: 'var(--primary)',
                color: 'var(--primary)',
                backgroundColor: isFetching ? 'var(--muted)' : 'transparent',
              }}
            >
              {isFetching ? 'Fetching…' : '↺ Refresh'}
            </button>
          )}

          {/* View Toggle */}
          <div className="flex border" style={{ borderColor: 'var(--border)' }}>
            {(['table', 'card'] as ViewMode[]).map((v) => (
              <button
                key={v}
                onClick={() => setViewMode(v)}
                className="px-2.5 py-1.5 text-xs transition-colors"
                style={{
                  backgroundColor: viewMode === v ? 'var(--foreground)' : 'var(--secondary)',
                  color: viewMode === v ? 'var(--background)' : 'var(--muted-foreground)',
                }}
                title={v === 'table' ? 'Table view' : 'Card view'}
              >
                {v === 'table' ? '☰' : '⊞'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Table View */}
      {viewMode === 'table' && (
        <div className="border overflow-x-auto" style={{ borderColor: 'var(--border)' }}>
          <table className="w-full text-sm">
            <thead style={{ backgroundColor: 'var(--muted)' }}>
              <tr>
                {['Symbol', 'Qty', 'Price Range  ·  SL — Entry — LTP — Target', 'P&L', 'R:R', 'Days', 'Status', ''].map((h) => (
                  <th
                    key={h}
                    className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider"
                    style={{ color: 'var(--muted-foreground)' }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => {
                const ltp = p.lastPrice ?? p.entryPrice;
                const pnl = (ltp - p.entryPrice) * p.quantity;
                const pnlPct = ((ltp - p.entryPrice) / p.entryPrice) * 100;
                const risk = Math.abs(p.entryPrice - p.stopLoss);
                const reward = p.target ? Math.abs(p.target - p.entryPrice) : null;
                const rr = reward && risk > 0 ? (reward / risk).toFixed(1) : '—';
                const days = daysSince(p.entryDate);
                const nearSL = p.status === 'open' && ltp <= p.stopLoss * 1.02;
                const hitTarget = p.status === 'open' && p.target && ltp >= p.target;

                return (
                  <tr
                    key={p.id}
                    className="transition-colors cursor-pointer hover:opacity-80"
                    style={{ borderBottom: '1px solid var(--border)' }}
                    onClick={() => onViewDetail(p.id)}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold">{p.symbol}</span>
                        <span
                          className="text-[10px] px-1"
                          style={{ backgroundColor: 'var(--muted)', color: 'var(--muted-foreground)' }}
                        >
                          {p.exchange}
                        </span>
                      </div>
                      <div className="text-xs truncate max-w-[120px]" style={{ color: 'var(--muted-foreground)' }}>
                        {p.companyName.split(' ').slice(0, 2).join(' ')}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-sm">{p.quantity}</td>
                    <td className="px-4 py-3" style={{ minWidth: 220 }}>
                      <TradeBar
                        stopLoss={p.stopLoss}
                        entryPrice={p.entryPrice}
                        lastPrice={ltp}
                        target={p.target}
                      />
                      {loading?.[p.symbol] && (
                        <div className="text-[9px] mt-0.5" style={{ color: 'var(--muted-foreground)' }}>fetching…</div>
                      )}
                      {errors?.[p.symbol] && (
                        <div className="text-[9px] mt-0.5 leading-tight" style={{ color: 'var(--loss)' }} title={errors[p.symbol]}>
                          ✕ LTP unavailable
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-mono text-sm font-medium" style={{ color: pnlColor(pnl) }}>
                        {formatINR(pnl)}
                      </div>
                      <div className="font-mono text-xs" style={{ color: pnlColor(pnl) }}>
                        {formatPct(pnlPct)}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-sm">1:{rr}</td>
                    <td className="px-4 py-3 font-mono text-sm" style={{ color: 'var(--muted-foreground)' }}>
                      {days}d
                    </td>
                    <td className="px-4 py-3">
                      {p.status === 'closed' ? (
                        <span className="text-[10px] px-2 py-0.5" style={{ backgroundColor: 'var(--muted)', color: 'var(--muted-foreground)' }}>
                          CLOSED
                        </span>
                      ) : nearSL ? (
                        <span className="text-[10px] px-2 py-0.5" style={{ backgroundColor: '#f03e3e22', color: 'var(--loss)' }}>
                          ⚠ SL
                        </span>
                      ) : hitTarget ? (
                        <span className="text-[10px] px-2 py-0.5" style={{ backgroundColor: '#00c97a22', color: 'var(--profit)' }}>
                          ✓ TARGET
                        </span>
                      ) : (
                        <span className="text-[10px] px-2 py-0.5" style={{ backgroundColor: '#00c97a22', color: 'var(--profit)' }}>
                          OPEN
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center gap-1">
                        {p.status === 'open' && (
                          <button
                            onClick={() => {
                              setCloseModal({ id: p.id, symbol: p.symbol });
                              setClosePrice((p.lastPrice ?? p.entryPrice).toFixed(2));
                            }}
                            className="text-xs px-2 py-1 font-medium border transition-colors"
                            style={{ borderColor: 'var(--border)', color: 'var(--muted-foreground)' }}
                          >
                            Close
                          </button>
                        )}
                        <button
                          onClick={() => onDeletePosition(p.id)}
                          className="text-xs px-2 py-1 transition-colors"
                          style={{ color: 'var(--loss)' }}
                        >
                          ✕
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <div
              className="py-12 text-center text-sm"
              style={{ color: 'var(--muted-foreground)' }}
            >
              No positions found
            </div>
          )}
        </div>
      )}

      {/* Card View */}
      {viewMode === 'card' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((p) => {
            const ltp = p.lastPrice ?? p.entryPrice;
            const pnl = (ltp - p.entryPrice) * p.quantity;
            const pnlPct = ((ltp - p.entryPrice) / p.entryPrice) * 100;
            const risk = Math.abs(p.entryPrice - p.stopLoss);
            const reward = p.target ? Math.abs(p.target - p.entryPrice) : null;
            const rr = reward && risk > 0 ? (reward / risk).toFixed(1) : null;
            const nearSL = p.status === 'open' && ltp <= p.stopLoss * 1.02;
            const hitTarget = p.status === 'open' && p.target && ltp >= p.target;

            return (
              <div
                key={p.id}
                className="border p-4 cursor-pointer"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: nearSL ? 'var(--loss)' : hitTarget ? 'var(--profit)' : 'var(--border)',
                }}
                onClick={() => onViewDetail(p.id)}
              >
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-base">{p.symbol}</span>
                      <span
                        className="text-[10px] px-1 py-0.5"
                        style={{ backgroundColor: 'var(--muted)', color: 'var(--muted-foreground)' }}
                      >
                        {p.exchange}
                      </span>
                    </div>
                    <div className="text-xs mt-0.5 truncate max-w-[140px]" style={{ color: 'var(--muted-foreground)' }}>
                      {p.companyName}
                    </div>
                  </div>
                  <div className="text-right">
                    <div
                      className="font-mono text-base font-semibold"
                      style={{ color: pnlColor(pnl) }}
                    >
                      {formatINR(pnl)}
                    </div>
                    <div className="font-mono text-xs" style={{ color: pnlColor(pnl) }}>
                      {formatPct(pnlPct)}
                    </div>
                  </div>
                </div>

                <div className="mb-3">
                  <TradeBar
                    stopLoss={p.stopLoss}
                    entryPrice={p.entryPrice}
                    lastPrice={ltp}
                    target={p.target}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {rr && (
                      <span className="font-mono text-[10px] px-1.5 py-0.5" style={{ backgroundColor: 'var(--muted)', color: 'var(--muted-foreground)' }}>
                        1:{rr} R:R
                      </span>
                    )}
                    <span className="font-mono text-[10px]" style={{ color: 'var(--muted-foreground)' }}>
                      {daysSince(p.entryDate)}d held
                    </span>
                  </div>
                  {p.status === 'closed' ? (
                    <span className="text-[10px]" style={{ color: 'var(--muted-foreground)' }}>CLOSED</span>
                  ) : nearSL ? (
                    <span className="text-[10px] font-medium" style={{ color: 'var(--loss)' }}>⚠ Near SL</span>
                  ) : hitTarget ? (
                    <span className="text-[10px] font-medium" style={{ color: 'var(--profit)' }}>✓ Target Hit</span>
                  ) : (
                    <span className="text-[10px] font-medium" style={{ color: 'var(--profit)' }}>OPEN</span>
                  )}
                </div>
              </div>
            );
          })}
          {filtered.length === 0 && (
            <div
              className="col-span-full py-12 text-center text-sm"
              style={{ color: 'var(--muted-foreground)' }}
            >
              No positions found
            </div>
          )}
        </div>
      )}

      {/* Close Position Modal */}
      {closeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div
            className="p-6 border w-full max-w-sm"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <h3 className="font-semibold mb-1">Close Position — {closeModal.symbol}</h3>
            <p className="text-sm mb-4" style={{ color: 'var(--muted-foreground)' }}>
              Enter the exit price to record realized P&L
            </p>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--muted-foreground)' }}>
              Exit Price (₹)
            </label>
            <input
              type="number"
              value={closePrice}
              onChange={(e) => setClosePrice(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border outline-none mb-4"
              style={{
                backgroundColor: 'var(--background)',
                borderColor: 'var(--border)',
                color: 'var(--foreground)',
              }}
              autoFocus
            />
            <div className="flex gap-2">
              <button
                onClick={handleClose}
                className="flex-1 py-2 text-sm font-medium"
                style={{ backgroundColor: 'var(--primary)', color: 'var(--primary-foreground)' }}
              >
                Confirm Close
              </button>
              <button
                onClick={() => { setCloseModal(null); setClosePrice(''); }}
                className="flex-1 py-2 text-sm border"
                style={{ borderColor: 'var(--border)', color: 'var(--muted-foreground)' }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Positions;
