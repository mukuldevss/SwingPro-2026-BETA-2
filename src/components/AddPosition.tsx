import { useState, useRef, useEffect, type FC, type ReactNode } from 'react';

const Field: FC<{ label: string; error?: string; children: ReactNode; hint?: string }> = ({
  label, error, children, hint,
}) => (
  <div>
    <label className="block text-xs font-medium mb-1.5 uppercase tracking-wider" style={{ color: 'var(--muted-foreground)' }}>
      {label}
    </label>
    {children}
    {hint && !error && <p className="text-xs mt-1" style={{ color: 'var(--muted-foreground)' }}>{hint}</p>}
    {error && <p className="text-xs mt-1" style={{ color: 'var(--loss)' }}>{error}</p>}
  </div>
);
import type { Position, Exchange } from '../types';
import { useSymbolSearch } from '../hooks/useSymbolSearch';
import { useLTP } from '../hooks/useLTP';

interface AddPositionProps {
  onAdd: (pos: Omit<Position, 'id'>) => string;
  onSuccess: () => void;
}

const AddPosition: FC<AddPositionProps> = ({ onAdd, onSuccess }) => {
  const [query, setQuery] = useState('');
  const [symbol, setSymbol] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [exchange, setExchange] = useState<Exchange>('NSE');
  const [quantity, setQuantity] = useState('');
  const [entryPrice, setEntryPrice] = useState('');
  const [stopLoss, setStopLoss] = useState('');
  const [target, setTarget] = useState('');
  const [entryDate, setEntryDate] = useState(new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const suggestRef = useRef<HTMLDivElement>(null);
  const { fetchPrice, prices, errors: ltpErrors, loading: ltpLoading } = useLTP();
  const { results: suggestions, loading: searchLoading } = useSymbolSearch(symbol ? '' : query);

  // Open dropdown whenever fresh results arrive and query is still active
  useEffect(() => {
    if (suggestions.length > 0 && query.length >= 2 && !symbol) {
      setDropdownOpen(true);
    } else if (symbol || query.length < 2) {
      setDropdownOpen(false);
    }
  }, [suggestions, query, symbol]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (suggestRef.current && !suggestRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const selectStock = (s: { symbol: string; name: string; exchange: Exchange }) => {
    setSymbol(s.symbol);
    setCompanyName(s.name);
    setExchange(s.exchange);
    setQuery(s.symbol);
    setDropdownOpen(false);
  };

  const handleFetchLTP = async () => {
    if (!symbol) return;
    const price = await fetchPrice(symbol, exchange);
    if (price) setEntryPrice(price.toFixed(2));
  };

  const ep = parseFloat(entryPrice);
  const sl = parseFloat(stopLoss);
  const tgt = parseFloat(target);
  const qty = parseInt(quantity);

  const risk = !isNaN(ep) && !isNaN(sl) ? Math.abs(ep - sl) : null;
  const reward = !isNaN(ep) && !isNaN(tgt) && target ? Math.abs(tgt - ep) : null;
  const rr = risk && reward && risk > 0 ? reward / risk : null;
  const totalRisk = risk && !isNaN(qty) ? risk * qty : null;
  const totalReward = reward && !isNaN(qty) ? reward * qty : null;
  const investedCapital = !isNaN(ep) && !isNaN(qty) ? ep * qty : null;
  const riskPct = investedCapital && totalRisk ? (totalRisk / investedCapital) * 100 : null;

  const validate = () => {
    const e: Record<string, string> = {};
    if (!symbol) e.symbol = 'Select a stock';
    if (!quantity || isNaN(qty) || qty <= 0) e.quantity = 'Enter valid quantity';
    if (!entryPrice || isNaN(ep) || ep <= 0) e.entryPrice = 'Enter valid entry price';
    if (!stopLoss || isNaN(sl) || sl <= 0) e.stopLoss = 'Enter valid stop loss';
    if (sl >= ep) e.stopLoss = 'Stop loss must be below entry price';
    if (target && !isNaN(tgt) && tgt <= ep) e.target = 'Target must be above entry price';
    return e;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    onAdd({
      symbol,
      companyName,
      exchange,
      quantity: qty,
      entryPrice: ep,
      stopLoss: sl,
      target: target && !isNaN(tgt) ? tgt : undefined,
      entryDate,
      status: 'open',
      lastPrice: ep,
      notes: notes || undefined,
    });
    setSubmitted(true);
    setTimeout(() => { setSubmitted(false); onSuccess(); }, 1500);
  };

  const inputClass = "w-full px-3 py-2 text-sm font-mono border outline-none transition-colors focus:border-[var(--ring)]";
  const inputStyle = (err?: string) => ({
    backgroundColor: 'var(--background)',
    borderColor: err ? 'var(--loss)' : 'var(--border)',
    color: 'var(--foreground)',
  });

  if (submitted) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <div
          className="w-14 h-14 flex items-center justify-center text-2xl"
          style={{ backgroundColor: 'var(--primary)', color: 'var(--primary-foreground)' }}
        >
          ✓
        </div>
        <div className="text-center">
          <p className="font-semibold text-lg">Position Added!</p>
          <p className="text-sm mt-1" style={{ color: 'var(--muted-foreground)' }}>
            Redirecting to positions…
          </p>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Stock Search */}
        <div className="md:col-span-2">
          <Field label="Stock Symbol" error={errors.symbol}>
            <div className="relative" ref={suggestRef}>
              <div className="relative">
                <input
                  type="text"
                  placeholder="Search by symbol or company name…"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setSymbol('');
                    setCompanyName('');
                  }}
                  onKeyDown={(e) => { if (e.key === 'Escape') setDropdownOpen(false); }}
                  className={inputClass}
                  style={inputStyle(errors.symbol)}
                  autoComplete="off"
                />
                {searchLoading && !symbol && (
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs" style={{ color: 'var(--muted-foreground)' }}>
                    searching…
                  </span>
                )}
              </div>
              {symbol && (
                <div
                  className="mt-2 px-3 py-2 flex items-center justify-between border"
                  style={{ backgroundColor: 'var(--muted)', borderColor: 'var(--border)' }}
                >
                  <div>
                    <span className="font-semibold text-sm">{symbol}</span>
                    <span className="text-xs ml-2" style={{ color: 'var(--muted-foreground)' }}>{companyName}</span>
                  </div>
                  <span
                    className="text-xs px-1.5 py-0.5"
                    style={{ backgroundColor: 'var(--primary)', color: 'var(--primary-foreground)' }}
                  >
                    {exchange}
                  </span>
                </div>
              )}
              {dropdownOpen && suggestions.length > 0 && (
                <div
                  className="absolute z-10 w-full top-full mt-1 border max-h-52 overflow-y-auto"
                  style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                >
                  {suggestions.map((s) => (
                    <button
                      key={`${s.symbol}-${s.exchange}`}
                      type="button"
                      onClick={() => selectStock(s)}
                      className="w-full flex items-center justify-between px-3 py-2.5 text-left hover:opacity-80 transition-colors"
                      style={{ borderBottom: '1px solid var(--border)' }}
                    >
                      <div>
                        <span className="font-semibold text-sm">{s.symbol}</span>
                        <span className="text-xs ml-2" style={{ color: 'var(--muted-foreground)' }}>
                          {s.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span
                          className="text-[10px] px-1.5 py-0.5"
                          style={{ backgroundColor: 'var(--muted)', color: 'var(--muted-foreground)' }}
                        >
                          {s.exchange}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </Field>
        </div>

        {/* Entry Price + LTP Fetch */}
        <Field label="Entry Price (₹)" error={errors.entryPrice}>
          <div className="flex gap-1">
            <input
              type="number"
              step="0.01"
              placeholder="0.00"
              value={entryPrice}
              onChange={(e) => setEntryPrice(e.target.value)}
              className={`${inputClass} flex-1`}
              style={inputStyle(errors.entryPrice)}
            />
            <button
              type="button"
              onClick={handleFetchLTP}
              disabled={!symbol || ltpLoading?.[symbol]}
              className="px-3 text-xs font-medium border whitespace-nowrap transition-colors"
              style={{
                borderColor: 'var(--border)',
                color: symbol ? 'var(--primary)' : 'var(--muted-foreground)',
                backgroundColor: 'var(--secondary)',
              }}
              title="Fetch current market price"
            >
              {ltpLoading?.[symbol] ? '…' : 'Fetch LTP'}
            </button>
          </div>
          {prices?.[symbol] && (
            <p className="text-xs mt-1 font-mono" style={{ color: 'var(--profit)' }}>
              LTP: ₹{prices[symbol].toFixed(2)}
            </p>
          )}
          {ltpErrors?.[symbol] && (
            <p className="text-xs mt-1 leading-tight" style={{ color: 'var(--loss)' }}>
              ✕ {ltpErrors[symbol]}
            </p>
          )}
        </Field>

        <Field label="Stop Loss (₹)" error={errors.stopLoss} hint={risk ? `Risk per share: ₹${risk.toFixed(2)}` : undefined}>
          <input
            type="number"
            step="0.01"
            placeholder="0.00"
            value={stopLoss}
            onChange={(e) => setStopLoss(e.target.value)}
            className={inputClass}
            style={inputStyle(errors.stopLoss)}
          />
        </Field>

        <Field label="Target Price (₹) — optional" error={errors.target}>
          <input
            type="number"
            step="0.01"
            placeholder="0.00"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            className={inputClass}
            style={inputStyle(errors.target)}
          />
        </Field>

        <Field label="Quantity" error={errors.quantity}>
          <input
            type="number"
            placeholder="0"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            className={inputClass}
            style={inputStyle(errors.quantity)}
          />
        </Field>

        <Field label="Entry Date">
          <input
            type="date"
            value={entryDate}
            onChange={(e) => setEntryDate(e.target.value)}
            className={inputClass}
            style={inputStyle()}
          />
        </Field>

        <div className="md:col-span-2">
          <Field label="Notes — optional">
            <textarea
              placeholder="Trade rationale, setup description…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              className={`${inputClass} resize-none`}
              style={inputStyle()}
            />
          </Field>
        </div>
      </div>

      {/* Risk/Reward Summary */}
      {(risk || rr || totalRisk) && (
        <div
          className="mt-5 p-4 border"
          style={{ backgroundColor: 'var(--muted)', borderColor: 'var(--border)' }}
        >
          <h3 className="text-xs font-medium uppercase tracking-wider mb-3" style={{ color: 'var(--muted-foreground)' }}>
            Trade Analysis
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              ['Risk/Share', risk ? `₹${risk.toFixed(2)}` : '—'],
              ['Reward/Share', reward ? `₹${reward.toFixed(2)}` : '—'],
              ['Risk:Reward', rr ? `1 : ${rr.toFixed(2)}` : '—'],
              ['Total Risk', totalRisk ? `₹${totalRisk.toFixed(0)}` : '—'],
              ['Total Reward', totalReward ? `₹${totalReward.toFixed(0)}` : '—'],
              ['Capital Req.', investedCapital ? `₹${(investedCapital / 1000).toFixed(1)}k` : '—'],
              ['Risk % of Capital', riskPct ? `${riskPct.toFixed(2)}%` : '—'],
            ].map(([label, val]) => (
              <div key={label}>
                <div className="text-[10px] uppercase tracking-wider" style={{ color: 'var(--muted-foreground)' }}>{label}</div>
                <div
                  className="font-mono text-sm font-semibold mt-0.5"
                  style={{
                    color:
                      label === 'Risk % of Capital' && riskPct && riskPct > 3
                        ? 'var(--loss)'
                        : label.includes('Risk') && label !== 'Risk:Reward'
                        ? 'var(--loss)'
                        : label.includes('Reward')
                        ? 'var(--profit)'
                        : 'var(--foreground)',
                  }}
                >
                  {val}
                </div>
              </div>
            ))}
          </div>
          {riskPct && riskPct > 3 && (
            <div className="mt-3 text-xs font-medium" style={{ color: 'var(--loss)' }}>
              ⚠ Risk exceeds 3% of capital — consider reducing position size
            </div>
          )}
          {rr && rr < 1.5 && (
            <div className="mt-2 text-xs" style={{ color: 'var(--muted-foreground)' }}>
              R:R below 1.5 — consider a tighter stop or higher target
            </div>
          )}
        </div>
      )}

      <div className="mt-5 flex gap-3">
        <button
          type="submit"
          className="px-6 py-2.5 text-sm font-semibold transition-opacity hover:opacity-90"
          style={{ backgroundColor: 'var(--primary)', color: 'var(--primary-foreground)' }}
        >
          Add Position
        </button>
        <button
          type="button"
          onClick={() => {
            setQuery(''); setSymbol(''); setCompanyName(''); setQuantity('');
            setEntryPrice(''); setStopLoss(''); setTarget(''); setNotes('');
            setErrors({});
          }}
          className="px-4 py-2.5 text-sm border transition-colors"
          style={{ borderColor: 'var(--border)', color: 'var(--muted-foreground)' }}
        >
          Reset
        </button>
      </div>
    </form>
  );
};

export default AddPosition;
