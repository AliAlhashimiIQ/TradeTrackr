import { supabase } from '@/lib/supabaseClient';

interface AccountResult {
  accountId: string;
  name: string;
  status: 'CONNECTED' | 'DEPLOYING' | 'ERROR';
  imported: number;
  skipped: number;
  errors?: string[];
}

export interface SyncOutcome {
  imported: number;
  /** Accounts that did not finish, with the reason to show. */
  failed: { name: string; reason: string }[];
}

const POLL_MS = 3000;
const POLL_TRIES = 25;

async function authHeaders(): Promise<Record<string, string>> {
  const { data: { session } } = await supabase.auth.getSession();
  return session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {};
}

async function requestSync(target: { accountId: string } | { all: true }): Promise<AccountResult[]> {
  const res = await fetch('/api/accounts/sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
    body: JSON.stringify(target),
  });
  const body: { success?: boolean; error?: string; results?: AccountResult[] } = await res.json().catch(() => ({}));
  if (!res.ok || !body.success) throw new Error(body.error || 'Sync failed. Please try again.');
  return body.results ?? [];
}

/** Waits until the broker connection is up. False when it fails or takes too long. */
async function waitUntilConnected(accountId: string): Promise<boolean> {
  for (let i = 0; i < POLL_TRIES; i++) {
    await new Promise(resolve => setTimeout(resolve, POLL_MS));
    try {
      const res = await fetch(`/api/accounts/sync/status?accountId=${encodeURIComponent(accountId)}`, { headers: await authHeaders() });
      const body: { account?: { connection_status?: string } } = await res.json();
      if (body.account?.connection_status === 'CONNECTED') return true;
      if (body.account?.connection_status === 'ERROR') return false;
    } catch {
      // A dropped request is not an answer. Try again on the next round.
    }
  }
  return false;
}

export async function isBrokerSyncAvailable(): Promise<boolean> {
  const res = await fetch('/api/accounts/sync', { headers: await authHeaders() });
  if (!res.ok) throw new Error('Could not check broker sync');
  const body: { available?: boolean } = await res.json();
  return Boolean(body.available);
}

/**
 * Pulls new trades from the broker. The first connection to a broker takes up to a minute, so
 * `onWaiting` is called when that starts.
 */
export async function syncAccounts(target: { accountId: string } | { all: true }, onWaiting: () => void): Promise<SyncOutcome> {
  const first = await requestSync(target);
  const waiting = first.filter(r => r.status === 'DEPLOYING');
  const done = new Map(first.map(r => [r.accountId, r]));

  if (waiting.length > 0) {
    onWaiting();
    const connected = await Promise.all(waiting.map(r => waitUntilConnected(r.accountId)));
    if (connected.some(Boolean)) {
      for (const r of await requestSync(target)) {
        const before = done.get(r.accountId)?.imported ?? 0;
        done.set(r.accountId, { ...r, imported: r.imported + before });
      }
    }
  }

  const results = [...done.values()];
  return {
    imported: results.reduce((sum, r) => sum + (r.imported || 0), 0),
    failed: results.flatMap(r => {
      if (r.status === 'ERROR') return [{ name: r.name, reason: r.errors?.[0] || 'The broker refused the connection.' }];
      if (r.status === 'DEPLOYING') return [{ name: r.name, reason: 'The broker did not answer in time. Check the server name and password, then try again.' }];
      return [];
    }),
  };
}
