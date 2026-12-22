'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import useSWR from 'swr';
import toast from 'react-hot-toast';
import { Menu, MenuButton, MenuItem, MenuItems } from '@headlessui/react';
import { MoreHorizontal, Plus, RefreshCw } from 'lucide-react';
import AccountDialog from '@/components/accounts/AccountDialog';
import AuthenticatedLayout from '@/components/layout/AuthenticatedLayout';
import ConfirmModal from '@/components/ui/ConfirmModal';
import { LoadError, PageHeader, PageShell, Panel, Stat, StatStrip } from '@/components/ui/Page';
import { useAccount } from '@/hooks/useAccount';
import { useAuth } from '@/hooks/useAuth';
import { usePlan } from '@/hooks/usePlan';
import { useTrades } from '@/hooks/useTrades';
import { accountBalance, normalizeAccount } from '@/lib/accounts';
import { isBrokerSyncAvailable, syncAccounts } from '@/lib/accountSync';
import { money, moneyTone, percent, plural, pnl } from '@/lib/format';
import { PLANS } from '@/lib/plans';
import { assignLegacyTradesToAccount, deleteTradingAccount } from '@/lib/tradingApi';
import type { Trade, TradingAccount } from '@/lib/types';

interface Totals { count: number; wins: number; net: number }

const NO_TRADES: Totals = { count: 0, wins: 0, net: 0 };
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export default function AccountsPage() {
  const { user } = useAuth();
  const { accounts, isLoading: accountsLoading, refreshAccounts, setSelection } = useAccount();
  const { trades, isLoading: tradesLoading, error, mutate } = useTrades('all', 'all');
  const { plan, planName } = usePlan();
  const { data: syncAvailable = false } = useSWR(user ? 'broker-sync-available' : null, isBrokerSyncAvailable, { revalidateOnFocus: false });

  const [dialog, setDialog] = useState<{ open: boolean; account: TradingAccount | null }>({ open: false, account: null });
  const [removing, setRemoving] = useState<TradingAccount | null>(null);
  const [busy, setBusy] = useState(false);
  /** An account id, or 'all'. */
  const [syncing, setSyncing] = useState<string | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [assignTo, setAssignTo] = useState('');

  useEffect(() => {
    if (accounts.length && !accounts.some(a => a.id === assignTo)) setAssignTo(accounts[0].id);
  }, [accounts, assignTo]);

  const totals = useMemo(() => {
    const byAccount = new Map<string, Totals>();
    for (const t of trades as Trade[]) {
      const key = t.account_id ?? '';
      const row = byAccount.get(key) ?? { ...NO_TRADES };
      row.count += 1;
      if (t.profit_loss > 0) row.wins += 1;
      row.net += Number(t.profit_loss) || 0;
      byAccount.set(key, row);
    }
    return byAccount;
  }, [trades]);

  const loose = totals.get('')?.count ?? 0;
  const rows = accounts.map(account => {
    const t = totals.get(account.id) ?? NO_TRADES;
    return { account, ...normalizeAccount(account), ...t, balance: accountBalance(account, t.net) };
  });
  const totalBalance = rows.reduce((sum, r) => sum + (r.balance ?? 0), 0);
  const totalNet = rows.reduce((sum, r) => sum + r.net, 0);
  const limit = PLANS[plan].accounts;
  const full = limit !== null && accounts.length >= limit;
  const anySynced = rows.some(r => r.synced);

  const refresh = useCallback(async () => {
    await Promise.all([refreshAccounts(), mutate()]);
  }, [refreshAccounts, mutate]);

  const sync = async (target: { accountId: string } | { all: true }) => {
    setSyncing('all' in target ? 'all' : target.accountId);
    setWaiting(false);
    try {
      const { imported, failed } = await syncAccounts(target, () => setWaiting(true));
      failed.forEach(f => toast.error(`${f.name}: ${f.reason}`, { duration: 7000 }));
      if (!failed.length || imported) toast.success(imported ? `${plural(imported, 'new trade')} added` : 'No new trades');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Sync failed. Please try again.');
    } finally {
      setSyncing(null);
      setWaiting(false);
      await refresh();
    }
  };

  const onSaved = async (account: TradingAccount, created: boolean) => {
    setDialog({ open: false, account: null });
    toast.success(created ? 'Account added' : 'Account saved');
    await refresh();
    if (created && account.connection_type === 'API') await sync({ accountId: account.id });
  };

  const remove = async () => {
    if (!removing) return;
    setBusy(true);
    try {
      await deleteTradingAccount(removing.id);
      setSelection('all');
      toast.success('Account removed');
      setRemoving(null);
      await refresh();
    } catch {
      toast.error('Could not remove the account. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const assign = async () => {
    if (!user || !assignTo) return;
    setBusy(true);
    try {
      const count = await assignLegacyTradesToAccount(user.id, assignTo);
      toast.success(`${plural(count, 'trade')} moved to ${accounts.find(a => a.id === assignTo)?.name}`);
      await refresh();
    } catch {
      toast.error('Could not move the trades. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const item = 'block w-full rounded-md px-2.5 py-1.5 text-left text-sm text-[var(--foreground)] data-[focus]:bg-[var(--hover-bg)] disabled:opacity-50';
  const addButton = (
    <button type="button" onClick={() => setDialog({ open: true, account: null })} className="btn-primary h-9 py-0">
      <Plus className="h-4 w-4" aria-hidden="true" />
      Add account
    </button>
  );

  const loading = accountsLoading || tradesLoading;

  return (
    <AuthenticatedLayout>
      <PageShell>
        <PageHeader
          title="Accounts"
          description="Keep each live, prop or demo account apart, then look at one at a time or all together."
          actions={
            <>
              {anySynced && (
                <button type="button" onClick={() => sync({ all: true })} disabled={syncing !== null} className="btn-secondary h-9 py-0">
                  <RefreshCw className={`h-4 w-4 ${syncing === 'all' ? 'animate-spin' : ''}`} aria-hidden="true" />
                  {syncing === 'all' ? 'Syncing…' : 'Sync all'}
                </button>
              )}
              {!full && addButton}
            </>
          }
        />

        {error && <LoadError what="your trades" onRetry={() => mutate()} />}

        {loading ? (
          <div className="panel h-64 animate-pulse" aria-busy="true" aria-label="Loading accounts" />
        ) : accounts.length === 0 ? (
          <Panel>
            <div className="mx-auto max-w-md py-10 text-center">
              <h2 className="font-sans text-lg font-semibold text-[var(--foreground)]">Add your first account</h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--fg-muted)]">
                Your results are grouped by account, and drawdown is measured from its starting balance.
                {loose > 0 && ` You already have ${plural(loose, 'trade')}. You can move them into the account next.`}
              </p>
              <div className="mt-5 flex justify-center">{addButton}</div>
            </div>
          </Panel>
        ) : (
          <>
            <StatStrip columns={3} label="All accounts">
              <Stat label="Total balance" value={money(totalBalance)} className="col-span-2 sm:col-span-1" />
              <Stat label="Net result" value={pnl(totalNet)} tone={moneyTone(totalNet)} hint="After costs, every logged trade" />
              <Stat
                label="Accounts"
                value={accounts.length}
                hint={limit === null ? `Unlimited on ${planName}` : (
                  <>
                    {limit} on the {planName} plan
                    {full && <>. <Link href="/settings?tab=billing" className="font-medium text-brand-700 underline-offset-4 hover:underline dark:text-brand-400">Add more</Link></>}
                  </>
                )}
              />
            </StatStrip>

            {loose > 0 && (
              <section className="panel flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-[var(--fg-muted)]">
                  <span className="font-semibold text-[var(--foreground)]">{plural(loose, 'trade')}</span> {loose === 1 ? 'is' : 'are'} not in any account.
                </p>
                <div className="flex gap-2">
                  <select aria-label="Account to move them to" value={assignTo} onChange={e => setAssignTo(e.target.value)} className="input h-9 min-w-0 flex-1 py-0 sm:w-52">
                    {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                  <button type="button" onClick={assign} disabled={busy} className="btn-secondary h-9 shrink-0 py-0">Move them</button>
                </div>
              </section>
            )}

            {syncing && waiting && (
              <p role="status" className="text-sm text-[var(--fg-muted)]">Connecting to the broker. The first time takes up to a minute.</p>
            )}

            <Panel flush>
              <table className="ledger-table">
                <thead>
                  <tr>
                    <th>Account</th>
                    <th className="hidden md:table-cell">Kind</th>
                    <th className="num hidden lg:table-cell">Trades</th>
                    <th className="num hidden lg:table-cell">Win rate</th>
                    <th className="num hidden sm:table-cell">Net result</th>
                    <th className="num">Balance</th>
                    <th className="hidden md:table-cell">Updated</th>
                    <th><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(row => {
                    const { account } = row;
                    const running = syncing === 'all' ? row.synced : syncing === account.id;
                    return (
                      <tr key={account.id}>
                        <td className="max-w-0 w-full sm:w-[34%]">
                          <Link
                            href="/dashboard"
                            onClick={() => setSelection([account.id])}
                            className="block truncate font-semibold text-[var(--foreground)] underline-offset-4 hover:underline"
                          >
                            {account.name}
                          </Link>
                          <span className="mt-0.5 block truncate text-[13px] text-[var(--fg-subtle)]">
                            {[account.platform, account.server_name, account.account_number].filter(Boolean).join(', ')}
                          </span>
                        </td>
                        <td className="hidden whitespace-nowrap md:table-cell">{row.typeLabel}</td>
                        <td className="num hidden lg:table-cell">{row.count}</td>
                        <td className="num hidden lg:table-cell">{row.count ? percent((row.wins / row.count) * 100) : '–'}</td>
                        <td className={`num hidden font-semibold sm:table-cell ${row.count ? moneyTone(row.net) : ''}`}>{row.count ? pnl(row.net) : '–'}</td>
                        <td className="num font-semibold text-[var(--foreground)]">
                          {row.balance === null ? '–' : money(row.balance)}
                          {row.count > 0 && <span className={`block text-[13px] font-medium sm:hidden ${moneyTone(row.net)}`}>{pnl(row.net)}</span>}
                        </td>
                        <td className="hidden whitespace-nowrap md:table-cell">
                          {running ? 'Syncing…'
                            : !row.synced ? 'By hand'
                            : row.status === 'ERROR' ? <span className="text-[var(--loss)]">Can&apos;t connect</span>
                            : account.last_sync ? when(account.last_sync)
                            : 'Not synced yet'}
                        </td>
                        <td className="w-0">
                          <Menu>
                            <MenuButton aria-label={`More for ${account.name}`} className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--fg-subtle)] hover:bg-[var(--surface-3)] hover:text-[var(--foreground)]">
                              <MoreHorizontal className="h-4 w-4" />
                            </MenuButton>
                            <MenuItems anchor={{ to: 'bottom end', gap: 4, padding: 8 }} className="z-50 w-44 rounded-lg border border-[var(--card-border)] bg-[var(--card-bg)] p-1 shadow-xl focus:outline-none">
                              {row.synced && (
                                <MenuItem>
                                  <button type="button" disabled={syncing !== null} onClick={() => sync({ accountId: account.id })} className={item}>Sync now</button>
                                </MenuItem>
                              )}
                              {!row.synced && <MenuItem><Link href="/import" onClick={() => setSelection([account.id])} className={item}>Import trades</Link></MenuItem>}
                              <MenuItem><button type="button" onClick={() => setDialog({ open: true, account })} className={item}>Edit</button></MenuItem>
                              <MenuItem><button type="button" onClick={() => setRemoving(account)} className={`${item} !text-[var(--loss)]`}>Remove</button></MenuItem>
                            </MenuItems>
                          </Menu>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Panel>
          </>
        )}
      </PageShell>

      <AccountDialog
        open={dialog.open}
        account={dialog.account}
        syncAvailable={syncAvailable}
        onClose={() => setDialog(d => ({ ...d, open: false }))}
        onSaved={onSaved}
      />
      <ConfirmModal
        isOpen={removing !== null}
        onClose={() => setRemoving(null)}
        onConfirm={remove}
        title={`Remove ${removing?.name ?? 'account'}?`}
        description="Its trades stay in your journal, without an account. The saved login is deleted."
        confirmLabel="Remove account"
        variant="danger"
        isLoading={busy}
      />
    </AuthenticatedLayout>
  );
}
