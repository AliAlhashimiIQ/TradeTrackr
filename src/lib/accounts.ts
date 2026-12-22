import type { TradingAccount } from '@/lib/types';

export const ACCOUNT_TYPES: { value: TradingAccount['type']; label: string }[] = [
  { value: 'LIVE', label: 'Live' },
  { value: 'PROP', label: 'Prop firm' },
  { value: 'DEMO', label: 'Demo' },
];

type Stored = Pick<TradingAccount, 'balance' | 'initial_balance'> & { type?: string | null; connection_type?: string | null; connection_status?: string | null };

/** Older rows hold mixed spellings ("prop", "manual"), so read them through this. */
export function normalizeAccount(account: Stored) {
  const type = ACCOUNT_TYPES.find(t => t.value === account.type?.toUpperCase()) ?? ACCOUNT_TYPES[0];
  const synced = account.connection_type?.toUpperCase() === 'API';
  return { type: type.value, typeLabel: type.label, synced, status: account.connection_status?.toUpperCase() ?? 'DISCONNECTED' };
}

/**
 * What the account holds now. The broker's figure for synced accounts. For the rest, the starting
 * balance plus every logged result, because nobody updates it. Null when we don't know.
 */
export function accountBalance(account: Stored, netResult: number): number | null {
  const { synced } = normalizeAccount(account);
  const stored = Number(account.balance) || 0;
  const initial = Number(account.initial_balance) || 0;
  if (synced) return stored || (initial ? initial + netResult : null);
  if (initial) return initial + netResult;
  return stored || null;
}
