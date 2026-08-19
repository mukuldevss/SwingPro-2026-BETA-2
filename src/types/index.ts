export type Exchange = 'NSE' | 'BSE';
export type PositionStatus = 'open' | 'closed';

export interface Stock {
  symbol: string;
  name: string;
  exchange: Exchange;
  sector?: string;
}

export interface Position {
  id: string;
  symbol: string;
  companyName: string;
  exchange: Exchange;
  quantity: number;
  entryPrice: number;
  stopLoss: number;
  target?: number;
  entryDate: string;
  status: PositionStatus;
  lastPrice?: number;
  closePrice?: number;
  closeDate?: string;
  notes?: string;
}

export interface PortfolioStats {
  totalInvested: number;
  currentValue: number;
  unrealizedPnL: number;
  unrealizedPnLPct: number;
  realizedPnL: number;
  totalPnL: number;
  openPositions: number;
  closedPositions: number;
  winRate: number;
  avgRR: number;
}

export interface PnLDataPoint {
  date: string;
  pnl: number;
  cumulative: number;
}
