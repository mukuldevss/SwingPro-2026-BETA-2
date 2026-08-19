import { useRef, useState, useEffect, type FC } from 'react';
import TradeBar from './TradeBar';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  Cell,
} from 'recharts';

function useContainerWidth(fallback = 600) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([entry]) => {
      const w = entry.contentRect.width;
      if (w > 0) setWidth(w);
    });
    ro.observe(ref.current);
    // also set immediately if already sized
    const w = ref.current.getBoundingClientRect().width;
    if (w > 0) setWidth(w);
    return () => ro.disconnect();
  }, []);
  return { ref, width };
}
import type { PortfolioStats, PnLDataPoint, Position } from '../types';
import { formatINR, formatPct, pnlColor } from '../utils/format';

interface DashboardProps {
  stats: PortfolioStats;
  pnlHistory: PnLDataPoint[];
  positions: Position[];
  onNavigate: (tab: 'positions' | 'add') => void;
}

const StatCard: FC<{
  label: string;
  value: string;
  sub?: string;
  color?: string;
  accent?: boolean;
}> = ({ label, value, sub, color, accent }) => (
  <div
    className="p-5 border"
    style={{
      backgroundColor: accent ? 'var(--primary)' : 'var(--card)',
      borderColor: accent ? 'var(--primary)' : 'var(--border)',
      color: accent ? 'var(--primary-foreground)' : 'var(--card-foreground)',
    }}
  >
    <p
      className="text-xs font-medium uppercase tracking-widest mb-2"
      style={{ opacity: accent ? 0.75 : undefined, color: accent ? undefined : 'var(--muted-foreground)' }}
    >
      {label}
    </p>
    <p
      className="font-mono text-2xl font-semibold leading-none"
      style={{ color: color ?? (accent ? 'var(--primary-foreground)' : 'var(--foreground)') }}
    >
      {value}
    </p>
    {sub && (
      <p className="text-xs mt-1.5 font-mono" style={{ opacity: 0.7 }}>
        {sub}
      </p>
    )}
  </div>
);

const Dashboard: FC<DashboardProps> = ({ stats, pnlHistory, positions, onNavigate }) => {
  const openPositions = positions.filter((p) => p.status === 'open');
  const { ref: areaRef, width: areaWidth } = useContainerWidth(600);
  const { ref: barRef, width: barWidth } = useContainerWidth(300);
  const closedPositions = positions.filter((p) => p.status === 'closed');

  const topMovers = [...openPositions]
    .map((p) => ({
      ...p,
      pnl: ((p.lastPrice ?? p.entryPrice) - p.entryPrice) * p.quantity,
      pnlPct: ((p.lastPrice ?? p.entryPrice) - p.entryPrice) / p.entryPrice * 100,
    }))
    .sort((a, b) => Math.abs(b.pnlPct) - Math.abs(a.pnlPct))
    .slice(0, 4);

  const chartData = pnlHistory.length > 0
    ? pnlHistory.map((d) => ({
        date: d.date.slice(5),
        cumulative: d.cumulative,
        pnl: d.pnl,
      }))
    : [{ date: 'No data', cumulative: 0, pnl: 0 }];

  return (
    <div className="space-y-6">
      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard
          label="Portfolio Value"
          value={formatINR(stats.currentValue)}
          sub={`Invested: ${formatINR(stats.totalInvested)}`}
          accent
        />
        <StatCard
          label="Unrealized P&L"
          value={formatINR(stats.unrealizedPnL)}
          sub={formatPct(stats.unrealizedPnLPct)}
          color={pnlColor(stats.unrealizedPnL)}
        />
        <StatCard
          label="Realized P&L"
          value={formatINR(stats.realizedPnL)}
          color={pnlColor(stats.realizedPnL)}
        />
        <StatCard
          label="Win Rate"
          value={`${stats.winRate.toFixed(0)}%`}
          sub={`${stats.closedPositions} closed trades`}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {/* P&L Chart */}
        <div
          className="lg:col-span-2 p-5 border"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-semibold text-sm">Cumulative P&L</h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--muted-foreground)' }}>
                Realized gains/losses over time
              </p>
            </div>
            <span
              className="font-mono text-lg font-semibold"
              style={{ color: pnlColor(stats.realizedPnL) }}
            >
              {formatINR(stats.realizedPnL)}
            </span>
          </div>
          {pnlHistory.length === 0 ? (
            <div
              className="h-40 flex items-center justify-center text-sm"
              style={{ color: 'var(--muted-foreground)' }}
            >
              Close positions to see P&L history
            </div>
          ) : (
            <div ref={areaRef} style={{ width: '100%' }}>
            <AreaChart width={areaWidth} height={180} data={chartData} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="pnlGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="var(--primary)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 10, fill: 'var(--muted-foreground)', fontFamily: 'JetBrains Mono' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: 'var(--muted-foreground)', fontFamily: 'JetBrains Mono' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--card)',
                    border: '1px solid var(--border)',
                    borderRadius: '2px',
                    fontSize: '11px',
                    fontFamily: 'JetBrains Mono',
                  }}
                  formatter={(val: number) => [formatINR(val), 'Cumulative']}
                />
                <Area
                  type="monotone"
                  dataKey="cumulative"
                  stroke="var(--primary)"
                  strokeWidth={2}
                  fill="url(#pnlGrad)"
                  dot={false}
                />
              </AreaChart>
            </div>
          )}
        </div>

        {/* Side Stats */}
        <div className="space-y-3">
          <div
            className="p-5 border"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <h3 className="text-xs font-medium uppercase tracking-widest mb-3" style={{ color: 'var(--muted-foreground)' }}>
              Quick Stats
            </h3>
            <div className="space-y-3">
              {[
                ['Open Positions', stats.openPositions.toString()],
                ['Avg Risk/Reward', `1 : ${stats.avgRR.toFixed(2)}`],
                ['Total P&L', formatINR(stats.totalPnL)],
              ].map(([label, val]) => (
                <div key={label} className="flex items-center justify-between">
                  <span className="text-xs" style={{ color: 'var(--muted-foreground)' }}>{label}</span>
                  <span
                    className="font-mono text-sm font-medium"
                    style={{
                      color:
                        label === 'Total P&L'
                          ? pnlColor(stats.totalPnL)
                          : 'var(--foreground)',
                    }}
                  >
                    {val}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Per-trade P&L bar chart */}
          {pnlHistory.length > 0 && (
            <div
              className="p-5 border"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <h3 className="text-xs font-medium uppercase tracking-widest mb-3" style={{ color: 'var(--muted-foreground)' }}>
                Trade History
              </h3>
              <div ref={barRef} style={{ width: '100%' }}>
              <BarChart width={barWidth} height={90} data={chartData} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                  <Bar dataKey="pnl" radius={[1, 1, 0, 0]}>
                    {chartData.map((entry, i) => (
                      <Cell
                        key={i}
                        fill={entry.pnl >= 0 ? 'var(--profit)' : 'var(--loss)'}
                      />
                    ))}
                  </Bar>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--card)',
                      border: '1px solid var(--border)',
                      borderRadius: '2px',
                      fontSize: '11px',
                      fontFamily: 'JetBrains Mono',
                    }}
                    formatter={(val: number) => [formatINR(val), 'P&L']}
                  />
                </BarChart>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Open Positions Summary */}
      {openPositions.length > 0 && (
        <div
          className="border"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center justify-between px-5 py-3 border-b" style={{ borderColor: 'var(--border)' }}>
            <h2 className="font-semibold text-sm">Open Positions</h2>
            <button
              onClick={() => onNavigate('positions')}
              className="text-xs font-medium"
              style={{ color: 'var(--primary)' }}
            >
              View All →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['Symbol', 'Entry', 'LTP', 'SL', 'Target', 'P&L', 'Status'].map((h) => (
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
                {openPositions.map((p) => {
                  const ltp = p.lastPrice ?? p.entryPrice;
                  const pnl = (ltp - p.entryPrice) * p.quantity;
                  const pnlPct = ((ltp - p.entryPrice) / p.entryPrice) * 100;
                  const nearSL = ltp <= p.stopLoss * 1.01;
                  const hitTarget = p.target && ltp >= p.target;
                  return (
                    <tr
                      key={p.id}
                      className="transition-colors"
                      style={{ borderBottom: '1px solid var(--border)' }}
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm">{p.symbol}</span>
                          <span
                            className="text-[10px] px-1 py-0.5"
                            style={{
                              backgroundColor: 'var(--muted)',
                              color: 'var(--muted-foreground)',
                            }}
                          >
                            {p.exchange}
                          </span>
                        </div>
                        <div className="text-xs mt-0.5" style={{ color: 'var(--muted-foreground)' }}>
                          {p.quantity} qty
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-sm">₹{p.entryPrice.toFixed(2)}</td>
                      <td className="px-4 py-3 font-mono text-sm font-medium">₹{ltp.toFixed(2)}</td>
                      <td className="px-4 py-3 font-mono text-sm" style={{ color: 'var(--loss)' }}>
                        ₹{p.stopLoss.toFixed(2)}
                      </td>
                      <td className="px-4 py-3 font-mono text-sm" style={{ color: 'var(--profit)' }}>
                        {p.target ? `₹${p.target.toFixed(2)}` : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className="font-mono text-sm font-medium"
                          style={{ color: pnlColor(pnl) }}
                        >
                          {formatINR(pnl)}
                        </span>
                        <div className="font-mono text-xs" style={{ color: pnlColor(pnl) }}>
                          {pnlPct >= 0 ? '+' : ''}{pnlPct.toFixed(2)}%
                        </div>
                      </td>
                      <td className="px-4 py-3" style={{ minWidth: 200 }}>
                        <TradeBar
                          stopLoss={p.stopLoss}
                          entryPrice={p.entryPrice}
                          lastPrice={ltp}
                          target={p.target}
                        />
                        {nearSL && (
                          <div className="mt-1 text-[10px] font-medium" style={{ color: 'var(--loss)' }}>⚠ Near SL</div>
                        )}
                        {hitTarget && (
                          <div className="mt-1 text-[10px] font-medium" style={{ color: 'var(--profit)' }}>✓ Target Hit</div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Empty State */}
      {openPositions.length === 0 && (
        <div
          className="border p-12 text-center"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div className="text-4xl mb-3">📊</div>
          <p className="font-semibold">No open positions</p>
          <p className="text-sm mt-1" style={{ color: 'var(--muted-foreground)' }}>
            Start tracking your swing trades
          </p>
          <button
            onClick={() => onNavigate('add')}
            className="mt-4 px-5 py-2 text-sm font-medium"
            style={{
              backgroundColor: 'var(--primary)',
              color: 'var(--primary-foreground)',
            }}
          >
            Add First Position
          </button>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
