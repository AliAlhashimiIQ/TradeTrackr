import { useMemo } from 'react';
import { useTrades } from './useTrades';

/** One trade plus its neighbours in time, from the same list every other screen uses. */
export function useTrade(id: string) {
  const { trades, isLoading, error, mutate } = useTrades('all', 'all');
  const index = useMemo(() => trades.findIndex((t) => t.id === id), [trades, id]);
  return {
    trade: index >= 0 ? trades[index] : null,
    // The list is newest first.
    newer: index > 0 ? trades[index - 1] : null,
    older: index >= 0 && index < trades.length - 1 ? trades[index + 1] : null,
    trades,
    isLoading,
    error,
    retry: () => void mutate(),
  };
}
