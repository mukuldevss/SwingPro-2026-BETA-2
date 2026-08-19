import { useState, useEffect, useCallback } from 'react';
import type { Position, PortfolioStats, PnLDataPoint } from '../types';

const STORAGE_KEY = 'swingpro_positions';

function loadPositions(): Position[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return getDefaultPositions();
}

function savePositions(positions: Position[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(positions));
}

function getDefaultPositions(): Position[] {
  const today = new Date();
  const fmt = (d: Date) => d.toISOString().split('T')[0];
  const daysAgo = (n: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() - n);
    return fmt(d);
  };
  return [
    {
      id: '1',
      symbol: 'RELIANCE',
      companyName: 'Reliance Industries Ltd',
      exchange: 'NSE',
      quantity: 50,
      entryPrice: 2820,
      stopLoss: 2750,
      target: 2980,
      entryDate: daysAgo(8),
      status: 'open',
      lastPrice: 2895,
    },
    {
      id: '2',
      symbol: 'INFY',
      companyName: 'Infosys Ltd',
      exchange: 'NSE',
      quantity: 100,
      entryPrice: 1580,
      stopLoss: 1540,
      target: 1680,
      entryDate: daysAgo(5),
      status: 'open',
      lastPrice: 1610,
    },
    {
      id: '3',
      symbol: 'HDFCBANK',
      companyName: 'HDFC Bank Ltd',
      exchange: 'NSE',
      quantity: 75,
      entryPrice: 1640,
      stopLoss: 1600,
      target: 1740,
      entryDate: daysAgo(12),
      status: 'open',
      lastPrice: 1620,
    },
    {
      id: '4',
      symbol: 'TCS',
      companyName: 'Tata Consultancy Services Ltd',
      exchange: 'NSE',
      quantity: 30,
      entryPrice: 3680,
      stopLoss: 3580,
      target: 3900,
      entryDate: daysAgo(20),
      status: 'closed',
      lastPrice: 3810,
      closePrice: 3810,
      closeDate: daysAgo(10),
    },
    {
      id: '5',
      symbol: 'BAJFINANCE',
      companyName: 'Bajaj Finance Ltd',
      exchange: 'NSE',
      quantity: 20,
      entryPrice: 6900,
      stopLoss: 6700,
      target: 7400,
      entryDate: daysAgo(25),
      status: 'closed',
      lastPrice: 6650,
      closePrice: 6650,
      closeDate: daysAgo(15),
    },
    {
      id: '6',
      symbol: 'WIPRO',
      companyName: 'Wipro Ltd',
      exchange: 'NSE',
      quantity: 150,
      entryPrice: 470,
      stopLoss: 455,
      target: 510,
      entryDate: daysAgo(3),
      status: 'open',
      lastPrice: 482,
    },
  ];
}

export function usePortfolio() {
  const [positions, setPositions] = useState<Position[]>(loadPositions);

  useEffect(() => {
    savePositions(positions);
  }, [positions]);

  const addPosition = useCallback((pos: Omit<Position, 'id'>) => {
    const newPos: Position = { ...pos, id: Date.now().toString() };
    setPositions((prev) => [newPos, ...prev]);
    return newPos.id;
  }, []);

  const updatePosition = useCallback((id: string, updates: Partial<Position>) => {
    setPositions((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...updates } : p))
    );
  }, []);

  const closePosition = useCallback((id: string, closePrice: number) => {
    setPositions((prev) =>
      prev.map((p) =>
        p.id === id
          ? {
              ...p,
              status: 'closed',
              closePrice,
              closeDate: new Date().toISOString().split('T')[0],
              lastPrice: closePrice,
            }
          : p
      )
    );
  }, []);

  const deletePosition = useCallback((id: string) => {
    setPositions((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const stats = computeStats(positions);
  const pnlHistory = computePnLHistory(positions);

  return { positions, setPositions, addPosition, updatePosition, closePosition, deletePosition, stats, pnlHistory };
}

function computeStats(positions: Position[]): PortfolioStats {
  const open = positions.filter((p) => p.status === 'open');
  const closed = positions.filter((p) => p.status === 'closed');

  const totalInvested = open.reduce((sum, p) => sum + p.entryPrice * p.quantity, 0);
  const currentValue = open.reduce((sum, p) => sum + (p.lastPrice ?? p.entryPrice) * p.quantity, 0);
  const unrealizedPnL = currentValue - totalInvested;
  const unrealizedPnLPct = totalInvested > 0 ? (unrealizedPnL / totalInvested) * 100 : 0;

  const realizedPnL = closed.reduce((sum, p) => {
    return sum + ((p.closePrice ?? p.entryPrice) - p.entryPrice) * p.quantity;
  }, 0);

  const wins = closed.filter((p) => (p.closePrice ?? 0) > p.entryPrice).length;
  const winRate = closed.length > 0 ? (wins / closed.length) * 100 : 0;

  const rrs = positions
    .filter((p) => p.target != null)
    .map((p) => {
      const risk = Math.abs(p.entryPrice - p.stopLoss);
      const reward = Math.abs((p.target ?? p.entryPrice) - p.entryPrice);
      return risk > 0 ? reward / risk : 0;
    });
  const avgRR = rrs.length > 0 ? rrs.reduce((a, b) => a + b, 0) / rrs.length : 0;

  return {
    totalInvested,
    currentValue,
    unrealizedPnL,
    unrealizedPnLPct,
    realizedPnL,
    totalPnL: unrealizedPnL + realizedPnL,
    openPositions: open.length,
    closedPositions: closed.length,
    winRate,
    avgRR,
  };
}

function computePnLHistory(positions: Position[]): PnLDataPoint[] {
  const closed = positions
    .filter((p) => p.status === 'closed' && p.closeDate)
    .sort((a, b) => (a.closeDate! > b.closeDate! ? 1 : -1));

  let cumulative = 0;
  return closed.map((p) => {
    const pnl = ((p.closePrice ?? p.entryPrice) - p.entryPrice) * p.quantity;
    cumulative += pnl;
    return {
      date: p.closeDate!,
      pnl,
      cumulative,
    };
  });
}
