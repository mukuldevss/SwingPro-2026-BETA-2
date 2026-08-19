import { useState, type FC } from 'react';
import type { Position } from '../types';
import { formatINR, formatDate, pnlColor, daysSince } from '../utils/format';
import { useLTP } from '../hooks/useLTP';
import TradeBar from './TradeBar';

interface PositionDetailProps {
  position: Position;
  onUpdate: (updates: Partial<Position>) => void;
  onClose: (closePrice: number) => void;
  onBack: () => void;
}

const PositionDetail: FC<PositionDetailProps> = ({ position: p, onUpdate, onClose, onBack }) => {
  const [editSL, setEditSL] = useState(false);
  const [editTarget, setEditTarget] = useState(false);
  const [slValue, setSlValue] = useState(p.stopLoss.toString());
  const [targetValue, setTargetValue] = useState(p.target?.toString() ?? '');
  const [closePriceInput, setClosePriceInput] = useState((p.lastPrice ?? p.entryPrice).toString());
  const [showCloseConfirm, setShowCloseConfirm] = useState(false);
  const { fetchPrice, loading, errors } = useLTP();

  const ltp = p.lastPrice ?? p.entryPrice;
  const pnl = (ltp - p.entryPrice) * p.quantity;
  const pnlPct = ((ltp - p.entryPrice) / p.entryPrice) * 100;
  const risk = Math.abs(p.entryPrice - p.stopLoss);
  const reward = p.target ? Math.abs(p.target - p.entryPrice) : null;
  const rr = reward && risk > 0 ? reward / risk : null;
  const totalRisk = risk * p.quantity;
  const nearSL = p.status === 'open' && ltp <= p.stopLoss * 1.02;
  const hitTarget = p.status === 'open' && p.target && ltp >= p.target;

  const handleFetchLTP = async () => {
    const price = await fetchPrice(p.symbol, p.exchange);
    if (price) onUpdate({ lastPrice: price });
  };

  const handleSaveSL = () => {
    const v = parseFloat(slValue);
    if (!isNaN(v) && v > 0 && v < p.entryPrice) {
      onUpdate({ stopLoss: v });
      setEditSL(false);
    }
  };

  const handleSaveTarget = () => {
    const v = parseFloat(targetValue);
    if (!isNaN(v) && v > p.entryPrice) {
      onUpdate({ target: v });
      setEditTarget(false);
    } else if (targetValue === '') {
      onUpdate({ target: undefined });
      setEditTarget(false);
    }
  };

  const handleCloseConfirm = () => {
    const v = parseFloat(closePriceInput);
    if (!isNaN(v) && v > 0) {
      onClose(v);
      setShowCloseConfirm(false);
    }
  };

  return (
    <div className="max-w-3xl">
      {/* Back + Header */}
      <div className="flex items-start gap-4 mb-6">
        <button
          onClick={onBack}
          className="text-sm px-3 py-1.5 border mt-1 transition-colors"
          style={{ borderColor: 'var(--border)', color: 'var(--muted-foreground)' }}
        >
          ← Back
        </button>
        <div className="flex-1">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-bold">{p.symbol}</h1>
            <span
              className="text-xs px-2 py-0.5 font-medium"
              style={{ backgroundColor: 'var(--muted)', color: 'var(--muted-foreground)' }}
            >
              {p.exchange}
            </span>
            {p.status === 'closed' ? (
              <span className="text-xs px-2 py-0.5" style={{ backgroundColor: 'var(--muted)', color: 'var(--muted-foreground)' }}>
                CLOSED
              </span>
            ) : nearSL ? (
              <span className="text-xs px-2 py-0.5 font-medium" style={{ backgroundColor: '#f03e3e22', color: 'var(--loss)' }}>
                ⚠ Near Stop Loss
              </span>
            ) : hitTarget ? (
              <span className="text-xs px-2 py-0.5 font-medium" style={{ backgroundColor: '#00c97a22', color: 'var(--profit)' }}>
                ✓ Target Hit
              </span>
            ) : (
              <span className="text-xs px-2 py-0.5 font-medium" style={{ backgroundColor: '#00c97a22', color: 'var(--profit)' }}>
                OPEN
              </span>
            )}
          </div>
          <p className="text-sm mt-0.5" style={{ color: 'var(--muted-foreground)' }}>{p.companyName}</p>
        </div>
      </div>

      {/* P&L Hero */}
      <div
        className="p-6 border mb-4"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-end justify-between flex-wrap gap-4">
          <div>
            <p className="text-xs uppercase tracking-widest mb-1" style={{ color: 'var(--muted-foreground)' }}>
              {p.status === 'closed' ? 'Realized P&L' : 'Unrealized P&L'}
            </p>
            <p
              className="font-mono text-4xl font-bold"
              style={{ color: pnlColor(pnl) }}
            >
              {formatINR(pnl)}
            </p>
            <p className="font-mono text-sm mt-1" style={{ color: pnlColor(pnl) }}>
              {pnlPct >= 0 ? '+' : ''}{pnlPct.toFixed(2)}% · {p.quantity} shares
            </p>
          </div>
          <div className="text-right">
            <p className="font-mono text-2xl font-semibold">₹{ltp.toFixed(2)}</p>
            <p className="text-xs mt-0.5" style={{ color: 'var(--muted-foreground)' }}>Last Traded Price</p>
            {p.status === 'open' && (
              <button
                onClick={handleFetchLTP}
                disabled={loading[p.symbol]}
                className="mt-1 text-xs font-medium px-3 py-1 border transition-colors"
                style={{ borderColor: 'var(--primary)', color: 'var(--primary)' }}
              >
                {loading?.[p.symbol] ? 'Fetching…' : '↺ Fetch LTP'}
              </button>
            )}
            {errors?.[p.symbol] && (
              <p className="text-[10px] mt-1 max-w-[180px] text-right leading-tight" style={{ color: 'var(--loss)' }}>
                ✕ {errors[p.symbol]}
              </p>
            )}
          </div>
        </div>

        {/* Trade Range Bar */}
        {p.status === 'open' && (
          <div className="mt-5">
            <TradeBar
              stopLoss={p.stopLoss}
              entryPrice={p.entryPrice}
              lastPrice={ltp}
              target={p.target}
            />
          </div>
        )}
      </div>

      {/* Details Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
        {/* Trade Parameters */}
        <div
          className="border p-5"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <h3 className="text-xs font-medium uppercase tracking-widest mb-4" style={{ color: 'var(--muted-foreground)' }}>
            Trade Parameters
          </h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm" style={{ color: 'var(--muted-foreground)' }}>Entry Price</span>
              <span className="font-mono font-semibold">₹{p.entryPrice.toFixed(2)}</span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm" style={{ color: 'var(--muted-foreground)' }}>Stop Loss</span>
              {editSL ? (
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    step="0.01"
                    value={slValue}
                    onChange={(e) => setSlValue(e.target.value)}
                    className="font-mono text-sm w-24 px-2 py-0.5 border outline-none"
                    style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--foreground)' }}
                    autoFocus
                  />
                  <button onClick={handleSaveSL} className="text-xs px-2 py-0.5" style={{ color: 'var(--profit)' }}>✓</button>
                  <button onClick={() => setEditSL(false)} className="text-xs" style={{ color: 'var(--muted-foreground)' }}>✕</button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="font-mono font-semibold" style={{ color: 'var(--loss)' }}>
                    ₹{p.stopLoss.toFixed(2)}
                  </span>
                  {p.status === 'open' && (
                    <button onClick={() => { setEditSL(true); setSlValue(p.stopLoss.toString()); }} className="text-xs" style={{ color: 'var(--muted-foreground)' }}>
                      ✎
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm" style={{ color: 'var(--muted-foreground)' }}>Target</span>
              {editTarget ? (
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    step="0.01"
                    value={targetValue}
                    onChange={(e) => setTargetValue(e.target.value)}
                    className="font-mono text-sm w-24 px-2 py-0.5 border outline-none"
                    style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--foreground)' }}
                    autoFocus
                  />
                  <button onClick={handleSaveTarget} className="text-xs px-2 py-0.5" style={{ color: 'var(--profit)' }}>✓</button>
                  <button onClick={() => setEditTarget(false)} className="text-xs" style={{ color: 'var(--muted-foreground)' }}>✕</button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="font-mono font-semibold" style={{ color: p.target ? 'var(--profit)' : 'var(--muted-foreground)' }}>
                    {p.target ? `₹${p.target.toFixed(2)}` : '—'}
                  </span>
                  {p.status === 'open' && (
                    <button onClick={() => { setEditTarget(true); setTargetValue(p.target?.toString() ?? ''); }} className="text-xs" style={{ color: 'var(--muted-foreground)' }}>
                      ✎
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm" style={{ color: 'var(--muted-foreground)' }}>Quantity</span>
              <span className="font-mono font-semibold">{p.quantity} shares</span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm" style={{ color: 'var(--muted-foreground)' }}>Entry Date</span>
              <span className="font-mono text-sm">{formatDate(p.entryDate)}</span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm" style={{ color: 'var(--muted-foreground)' }}>Days Held</span>
              <span className="font-mono text-sm">{daysSince(p.entryDate)} days</span>
            </div>

            {p.closeDate && (
              <div className="flex items-center justify-between">
                <span className="text-sm" style={{ color: 'var(--muted-foreground)' }}>Close Date</span>
                <span className="font-mono text-sm">{formatDate(p.closeDate)}</span>
              </div>
            )}
          </div>
        </div>

        {/* Risk Analysis */}
        <div
          className="border p-5"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <h3 className="text-xs font-medium uppercase tracking-widest mb-4" style={{ color: 'var(--muted-foreground)' }}>
            Risk Analysis
          </h3>
          <div className="space-y-3">
            {[
              ['Risk/Share', `₹${risk.toFixed(2)}`, 'var(--loss)'],
              ['Reward/Share', reward ? `₹${reward.toFixed(2)}` : '—', 'var(--profit)'],
              ['Risk:Reward', rr ? `1 : ${rr.toFixed(2)}` : '—', 'var(--foreground)'],
              ['Total Risk', formatINR(totalRisk), 'var(--loss)'],
              ['Total Reward', reward ? formatINR(reward * p.quantity) : '—', 'var(--profit)'],
              ['Capital Deployed', formatINR(p.entryPrice * p.quantity), 'var(--foreground)'],
            ].map(([label, val, color]) => (
              <div key={label} className="flex items-center justify-between">
                <span className="text-sm" style={{ color: 'var(--muted-foreground)' }}>{label}</span>
                <span className="font-mono font-semibold" style={{ color }}>{val}</span>
              </div>
            ))}
          </div>

          {rr && rr < 1.5 && p.status === 'open' && (
            <div
              className="mt-4 p-3 text-xs"
              style={{ backgroundColor: '#f59e0b22', color: '#f59e0b', border: '1px solid #f59e0b44' }}
            >
              R:R below 1.5 — consider updating your target or tightening the stop
            </div>
          )}
          {nearSL && (
            <div
              className="mt-4 p-3 text-xs font-medium"
              style={{ backgroundColor: '#f03e3e22', color: 'var(--loss)', border: '1px solid #f03e3e44' }}
            >
              ⚠ Price is within 2% of your stop loss. Prepare to act.
            </div>
          )}
        </div>
      </div>

      {/* Notes */}
      {p.notes && (
        <div
          className="border p-4 mb-4"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <h3 className="text-xs font-medium uppercase tracking-widest mb-2" style={{ color: 'var(--muted-foreground)' }}>
            Trade Notes
          </h3>
          <p className="text-sm" style={{ color: 'var(--foreground)' }}>{p.notes}</p>
        </div>
      )}

      {/* Actions */}
      {p.status === 'open' && (
        <div className="flex gap-2 flex-wrap">
          <button
            onClick={() => setShowCloseConfirm(true)}
            className="px-5 py-2.5 text-sm font-semibold transition-opacity hover:opacity-90"
            style={{ backgroundColor: 'var(--primary)', color: 'var(--primary-foreground)' }}
          >
            Close Position
          </button>
        </div>
      )}

      {/* Close Confirm Modal */}
      {showCloseConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div
            className="p-6 border w-full max-w-sm"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <h3 className="font-semibold mb-1">Close {p.symbol}?</h3>
            <p className="text-sm mb-4" style={{ color: 'var(--muted-foreground)' }}>
              Enter your exit price to realize this trade
            </p>
            {(() => {
              const cp = parseFloat(closePriceInput);
              const closePnl = !isNaN(cp) ? (cp - p.entryPrice) * p.quantity : null;
              return (
                <>
                  <label className="block text-xs font-medium mb-1.5 uppercase tracking-wider" style={{ color: 'var(--muted-foreground)' }}>
                    Exit Price (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={closePriceInput}
                    onChange={(e) => setClosePriceInput(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border outline-none mb-2"
                    style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--foreground)' }}
                    autoFocus
                  />
                  {closePnl !== null && (
                    <p className="text-sm font-mono mb-4" style={{ color: pnlColor(closePnl) }}>
                      Realized P&L: {formatINR(closePnl)} ({(closePnl / (p.entryPrice * p.quantity) * 100).toFixed(2)}%)
                    </p>
                  )}
                </>
              );
            })()}
            <div className="flex gap-2">
              <button
                onClick={handleCloseConfirm}
                className="flex-1 py-2 text-sm font-medium"
                style={{ backgroundColor: 'var(--primary)', color: 'var(--primary-foreground)' }}
              >
                Confirm
              </button>
              <button
                onClick={() => setShowCloseConfirm(false)}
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

export default PositionDetail;
