import type { FC } from 'react';

interface TradeBarProps {
  stopLoss: number;
  entryPrice: number;
  lastPrice: number;
  target?: number;
  /** compact: no labels beneath, just markers */
  compact?: boolean;
}

/**
 * Visual price-range bar showing SL → Entry → LTP → Target on a linear scale.
 * Regions: SL-to-Entry is the risk zone (red tint), Entry-to-Target is the
 * reward zone (green tint). The LTP marker moves along the full range.
 */
const TradeBar: FC<TradeBarProps> = ({ stopLoss, entryPrice, lastPrice, target, compact = false }) => {
  // Full scale: from slightly below SL to slightly above target (or entry+reward if no target)
  const effectiveTarget = target ?? entryPrice + (entryPrice - stopLoss) * 2;
  const padding = (effectiveTarget - stopLoss) * 0.02;
  const low = stopLoss - padding;
  const high = effectiveTarget + padding;
  const range = high - low;

  const pct = (v: number) => `${Math.min(100, Math.max(0, ((v - low) / range) * 100)).toFixed(2)}%`;

  const slPct = parseFloat(pct(stopLoss));
  const entryPct = parseFloat(pct(entryPrice));
  const ltpPct = parseFloat(pct(lastPrice));
  const targetPct = target ? parseFloat(pct(target)) : null;

  const isProfit = lastPrice >= entryPrice;
  const isNearSL = lastPrice <= stopLoss * 1.02;
  const hitTarget = target != null && lastPrice >= target;

  const ltpColor = isNearSL ? 'var(--loss)' : hitTarget ? 'var(--profit)' : isProfit ? 'var(--profit)' : 'var(--loss)';

  return (
    <div className="w-full select-none" style={{ minWidth: compact ? 120 : 160 }}>
      {/* Bar */}
      <div className="relative" style={{ height: compact ? 20 : 24 }}>
        {/* Full track */}
        <div
          className="absolute inset-y-0 left-0 right-0 top-1/2 -translate-y-1/2"
          style={{ height: 4, backgroundColor: 'var(--border)' }}
        />

        {/* Risk zone: SL → Entry */}
        <div
          className="absolute top-1/2 -translate-y-1/2"
          style={{
            height: 4,
            left: `${slPct}%`,
            width: `${entryPct - slPct}%`,
            backgroundColor: '#f03e3e44',
            border: '0',
          }}
        />

        {/* Reward zone: Entry → Target */}
        {targetPct != null && (
          <div
            className="absolute top-1/2 -translate-y-1/2"
            style={{
              height: 4,
              left: `${entryPct}%`,
              width: `${targetPct - entryPct}%`,
              backgroundColor: '#00c97a33',
            }}
          />
        )}

        {/* Filled progress from entry to LTP */}
        {isProfit && (
          <div
            className="absolute top-1/2 -translate-y-1/2 "
            style={{
              height: 4,
              left: `${entryPct}%`,
              width: `${Math.max(0, ltpPct - entryPct)}%`,
              backgroundColor: 'var(--profit)',
              opacity: 0.7,
            }}
          />
        )}
        {!isProfit && (
          <div
            className="absolute top-1/2 -translate-y-1/2 "
            style={{
              height: 4,
              left: `${Math.max(slPct, ltpPct)}%`,
              width: `${Math.max(0, entryPct - Math.max(slPct, ltpPct))}%`,
              backgroundColor: 'var(--loss)',
              opacity: 0.7,
            }}
          />
        )}

        {/* SL tick */}
        <div
          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2"
          style={{ left: `${slPct}%`, width: 2, height: compact ? 10 : 14, backgroundColor: 'var(--loss)', opacity: 0.7 }}
        />

        {/* Entry tick */}
        <div
          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2"
          style={{ left: `${entryPct}%`, width: 2, height: compact ? 10 : 14, backgroundColor: 'var(--muted-foreground)' }}
        />

        {/* Target tick */}
        {targetPct != null && (
          <div
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2"
            style={{ left: `${targetPct}%`, width: 2, height: compact ? 10 : 14, backgroundColor: 'var(--profit)', opacity: 0.7 }}
          />
        )}

        {/* LTP diamond marker */}
        <div
          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 "
          style={{
            left: `${ltpPct}%`,
            width: compact ? 8 : 10,
            height: compact ? 8 : 10,
            backgroundColor: ltpColor,
            transform: `translate(-50%, -50%) rotate(45deg)`,
            zIndex: 2,
            boxShadow: `0 0 0 1.5px var(--background)`,
          }}
        />
      </div>

      {/* Labels row */}
      {!compact && (
        <div className="relative mt-1" style={{ height: 14 }}>
          {/* SL label */}
          <span
            className="absolute font-mono text-[9px] -translate-x-1/2"
            style={{ left: `${slPct}%`, color: 'var(--loss)', opacity: 0.85, whiteSpace: 'nowrap' }}
          >
            {stopLoss.toFixed(0)}
          </span>

          {/* Entry label */}
          <span
            className="absolute font-mono text-[9px] -translate-x-1/2 font-medium"
            style={{ left: `${entryPct}%`, color: 'var(--muted-foreground)', whiteSpace: 'nowrap' }}
          >
            {entryPrice.toFixed(0)}
          </span>

          {/* LTP label — shown above bar instead of below to avoid collisions */}
          {/* Target label */}
          {targetPct != null && target != null && (
            <span
              className="absolute font-mono text-[9px] -translate-x-1/2"
              style={{ left: `${targetPct}%`, color: 'var(--profit)', opacity: 0.85, whiteSpace: 'nowrap' }}
            >
              {target.toFixed(0)}
            </span>
          )}
        </div>
      )}

      {/* LTP value below, centered on its position — only non-compact */}
      {!compact && (
        <div className="relative" style={{ height: 14 }}>
          <span
            className="absolute font-mono text-[9px] font-semibold -translate-x-1/2 "
            style={{ left: `${ltpPct}%`, color: ltpColor, whiteSpace: 'nowrap' }}
          >
            ▲{lastPrice.toFixed(0)}
          </span>
        </div>
      )}
    </div>
  );
};

export default TradeBar;
