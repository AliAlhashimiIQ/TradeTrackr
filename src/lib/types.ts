import type { PendingOrder, Position } from './replayEngine';
export interface Trade {
  id: string;
  user_id: string;
  symbol: string;
  type: 'Long' | 'Short';
  entry_price: number;
  exit_price: number;
  entry_time: string;
  exit_time: string;
  quantity: number;
  profit_loss: number;
  notes?: string;
  created_at: string;
  updated_at: string;
  strategy?: string | null;
  screenshot_url?: string | null;
  screenshots?: File[];
  tags?: string[];
  risk?: number;
  r_multiple?: number;
  emotional_state?: string;
  video_url?: string | null;
  mistakes?: string[];
  lots?: number;
  pips?: number;
  account_id?: string | null;
  stop_loss?: number;
  take_profit?: number;
  commission?: number;
  swap?: number;
}


export interface TradeMetrics {
  total_pnl: number;
  win_rate: number;
  avg_win: number;
  avg_loss: number;
  total_trades: number;
  winning_trades: number;
  losing_trades: number;
}

export interface OpenPosition {
  id: string;
  user_id: string;
  symbol: string;
  type: 'Long' | 'Short';
  entry_price: number;
  entry_time: string;
  quantity: number;
  current_price?: number;
  unrealized_pnl?: number;
  created_at: string;
}

export interface ChartData {
  labels: string[];
  values: number[];
}

export interface TradeNote {
  id: string;
  trade_id: string;
  user_id: string;
  content: string;
  created_at: string;
  updated_at: string;
}

// New interfaces for calendar integration

export interface MarketEvent {
  id: string;
  title: string;
  description: string;
  date: string;
  time?: string;
  type: 'earnings' | 'dividend' | 'split' | 'ipo' | 'other';
  symbols: string[];
  impact: 'low' | 'medium' | 'high';
}

export interface EconomicEvent {
  id: string;
  title: string;
  description: string;
  date: string;
  time: string;
  country: string;
  impact: 'low' | 'medium' | 'high';
  forecast?: string;
  previous?: string;
  actual?: string;
}

export interface CustomEvent {
  id: string;
  user_id: string;
  title: string;
  description?: string;
  date: string;
  time?: string;
  color?: string;
  tags?: string[];
  reminder?: boolean;
  created_at: string;
  updated_at: string;
}

export interface User {
  id: string;
  email?: string;
  user_metadata?: {
    name?: string;
    avatar_url?: string;
  };
} 

export interface TradingAccount {
  id: string;
  user_id: string;
  name: string;
  account_number: string;
  server_name: string;
  password?: string;
  type: 'LIVE' | 'DEMO' | 'PROP';
  platform: string; // e.g. 'MT5', 'MT4', 'cTrader'
  /** For a synced account, what the broker last reported. */
  balance: number;
  /** What the account started with, when the owner told us. */
  initial_balance?: number | null;
  connection_status: 'CONNECTED' | 'DISCONNECTED' | 'ERROR' | 'DEPLOYING';
  /** API: synced with the broker. MANUAL: trades are typed in or imported. */
  connection_type: 'API' | 'EA' | 'MANUAL';
  last_sync: string | null;
  created_at: string;
  updated_at: string;
}

/** Something drawn on a replay chart. Times are unix seconds. */
export type Drawing =
  | { id: string; type: 'horizontal'; price: number }
  | { id: string; type: 'trendline'; p1: { time: number; price: number }; p2: { time: number; price: number } }
  | { id: string; type: 'zone'; p1: { time: number; price: number }; p2: { time: number; price: number } };

export interface BacktestingSession {
  id: string;
  user_id: string;
  name: string;
  description?: string;
  symbol: string;
  timeframe: string;
  strategy?: string | null;
  initial_balance: number;
  current_balance: number;
  start_date: string;
  /** Unix seconds up to which prices have been revealed. */
  current_index: number;
  active_trade?: Position | null;
  drawings?: Drawing[] | null;
  pending_orders?: PendingOrder[] | null;
  indicators_config?: {
    ema20: boolean;
    ema50: boolean;
    ema200: boolean;
    rsi: boolean;
  } | null;
  created_at: string;
  updated_at: string;
}

export interface BacktestTrade {
  id: string;
  session_id: string;
  user_id: string | null;
  symbol: string;
  type: 'Long' | 'Short';
  entry_price: number;
  exit_price: number;
  entry_time: string;
  exit_time: string;
  quantity: number;
  profit_loss: number;
  pips: number | null;
  stop_loss: number | null;
  take_profit: number | null;
  r_multiple: number | null;
  close_reason: string | null;
  created_at: string | null;
}

