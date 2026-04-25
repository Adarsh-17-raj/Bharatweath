export interface Stock {
  symbol: string;
  name: string;
  shares: number;
  avgCost: number;
  currentPrice: number;
  changePercent: number;
  sector: string;
}

export interface Recommendation {
  action: 'BUY' | 'SELL' | 'HOLD';
  symbol: string;
  shares?: number;
  reason: string;
}

export interface PortfolioSummary {
  totalValue: number;
  totalChange: number;
  totalChangePercent: number;
  dailyGains: number;
}

export interface MarketTrend {
  time: string;
  value: number;
}

export interface MarketNews {
  id: string;
  title: string;
  summary: string;
  category: 'Policy' | 'Sector' | 'Global' | 'Investment' | 'Volatility';
  impact: 'High' | 'Medium' | 'Low';
  date: string;
}

export type RiskProfile = 'Conservative' | 'Moderate' | 'Aggressive';

export interface RebalanceRecommendation {
  symbol: string;
  action: 'BUY' | 'SELL' | 'HOLD';
  units: number;
  reason: string;
}
