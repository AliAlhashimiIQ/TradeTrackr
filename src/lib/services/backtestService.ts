import { supabase } from '../supabaseClient';
import { fetchAllRows } from '../fetchAllRows';
import type { Json } from '../database.types';
import type { BacktestingSession, BacktestTrade } from '../types';

const json = (value: unknown) => value as Json;

export type NewSession = Pick<BacktestingSession, 'name' | 'symbol' | 'timeframe' | 'strategy' | 'initial_balance' | 'start_date'>;

/** The part of a session that changes while it is played. */
export type SessionProgress = Pick<
  BacktestingSession,
  'current_index' | 'current_balance' | 'timeframe' | 'active_trade' | 'drawings' | 'pending_orders' | 'indicators_config'
>;

export async function getBacktestSessions(userId: string): Promise<BacktestingSession[]> {
  const { data, error } = await supabase
    .from('backtest_sessions')
    .select('*')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as BacktestingSession[];
}

export async function getBacktestSession(id: string): Promise<BacktestingSession | null> {
  const { data, error } = await supabase.from('backtest_sessions').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data as unknown as BacktestingSession | null;
}

export async function createBacktestSession(userId: string, session: NewSession): Promise<BacktestingSession> {
  const { data, error } = await supabase
    .from('backtest_sessions')
    .insert({
      ...session,
      user_id: userId,
      current_balance: session.initial_balance,
      current_index: Math.floor(new Date(session.start_date).getTime() / 1000),
    })
    .select()
    .single();
  if (error) throw error;
  return data as unknown as BacktestingSession;
}

export async function saveSessionProgress(id: string, progress: SessionProgress): Promise<void> {
  const { error } = await supabase
    .from('backtest_sessions')
    .update({
      ...progress,
      active_trade: json(progress.active_trade ?? null),
      drawings: json(progress.drawings ?? []),
      pending_orders: json(progress.pending_orders ?? []),
      indicators_config: json(progress.indicators_config ?? null),
      updated_at: new Date().toISOString(),
    })
    .eq('id', id);
  if (error) throw error;
}

export async function deleteBacktestSession(id: string): Promise<void> {
  const { error } = await supabase.from('backtest_sessions').delete().eq('id', id);
  if (error) throw error;
}

export async function getBacktestTrades(sessionId: string): Promise<BacktestTrade[]> {
  const rows = await fetchAllRows((from, to) =>
    supabase
      .from('backtest_trades')
      .select('*')
      .eq('session_id', sessionId)
      .order('exit_time', { ascending: true })
      .order('id')
      .range(from, to)
  );
  return rows as BacktestTrade[];
}

/** How many trades each session has. */
export async function countBacktestTrades(userId: string): Promise<Map<string, number>> {
  const rows = await fetchAllRows((from, to) =>
    supabase.from('backtest_trades').select('id, session_id').eq('user_id', userId).order('id').range(from, to)
  );
  const counts = new Map<string, number>();
  for (const row of rows) counts.set(row.session_id, (counts.get(row.session_id) ?? 0) + 1);
  return counts;
}

export async function addBacktestTrade(
  trade: Omit<BacktestTrade, 'id' | 'created_at'>
): Promise<BacktestTrade> {
  const { data, error } = await supabase.from('backtest_trades').insert(trade).select().single();
  if (error) throw error;
  return data as BacktestTrade;
}

export async function deleteBacktestTrade(id: string): Promise<void> {
  const { error } = await supabase.from('backtest_trades').delete().eq('id', id);
  if (error) throw error;
}
