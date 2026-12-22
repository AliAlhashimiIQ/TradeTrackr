import { useCallback } from 'react';
import { useSWRConfig } from 'swr';
import toast from 'react-hot-toast';
import { deleteTradesBulk, updateTrade } from '@/lib/tradingApi';
import type { Trade } from '@/lib/types';
import { useAuth } from './useAuth';

interface TradesCache {
  trades: Trade[];
  initialCapital: number;
}

/** Changes to trades that show at once on every screen, and roll back if saving fails. */
export function useTradeActions() {
  const { mutate } = useSWRConfig();
  const { user } = useAuth();
  const userId = user?.id;

  const isKey = useCallback(
    (name: string) => (key: unknown) => Array.isArray(key) && key[0] === name && key[1] === userId,
    [userId]
  );

  /** Reload everything that is worked out from trades. */
  const refresh = useCallback(async () => {
    await Promise.all([mutate(isKey('trades')), mutate(isKey('dashboard'), undefined), mutate(isKey('plan'))]);
  }, [mutate, isKey]);

  const patchCache = useCallback(
    (change: (trades: Trade[]) => Trade[]) =>
      mutate(isKey('trades'), (current?: TradesCache) => (current ? { ...current, trades: change(current.trades) } : current), { revalidate: false }),
    [mutate, isKey]
  );

  const saveTrades = useCallback(
    async (trades: Trade[], change: (trade: Trade) => Partial<Trade>): Promise<boolean> => {
      const next = new Map(trades.map((t) => [t.id, { ...t, ...change(t) }]));
      await patchCache((list) => list.map((t) => next.get(t.id) ?? t));
      try {
        const queue = Array.from(next.values());
        // A few at a time, so a big selection does not open hundreds of requests at once.
        for (let i = 0; i < queue.length; i += 6) await Promise.all(queue.slice(i, i + 6).map((t) => updateTrade(t)));
        void mutate(isKey('dashboard'), undefined);
        return true;
      } catch (error) {
        console.error('Could not save trade changes:', error);
        toast.error(trades.length === 1 ? 'Could not save the change. Try again.' : 'Some changes were not saved. Try again.');
        await mutate(isKey('trades'));
        return false;
      }
    },
    [patchCache, mutate, isKey]
  );

  const saveTrade = useCallback((trade: Trade, changes: Partial<Trade>) => saveTrades([trade], () => changes), [saveTrades]);

  const removeTrades = useCallback(
    async (ids: string[]): Promise<boolean> => {
      try {
        await deleteTradesBulk(ids);
        const gone = new Set(ids);
        await patchCache((list) => list.filter((t) => !gone.has(t.id)));
        void mutate(isKey('dashboard'), undefined);
        void mutate(isKey('plan'));
        return true;
      } catch (error) {
        console.error('Could not delete trades:', error);
        toast.error('Could not delete. Try again.');
        return false;
      }
    },
    [patchCache, mutate, isKey]
  );

  return { saveTrade, saveTrades, removeTrades, refresh };
}
