'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react';
import AuthenticatedLayout from '@/components/layout/AuthenticatedLayout';
import ConfirmModal from '@/components/ui/ConfirmModal';
import { Dialog } from '@/components/ui/Dialog';
import { LoadError, PageHeader, PageShell, Panel, Stat } from '@/components/ui/Page';
import { PlaybookSkeleton } from '@/components/ui/SkeletonLoader';
import { useAuth } from '@/hooks/useAuth';
import { moneyTone, percent, plural, pnl, ratio } from '@/lib/format';
import { calculateMistakeCost } from '@/lib/mistakeCost';
import { supabase } from '@/lib/supabaseClient';
import { getAllTrades } from '@/lib/tradingApi';
import type { Trade } from '@/lib/types';

interface Setup {
  id: string;
  name: string;
  description: string;
  rules: string[];
}

const SHOWN_TRADES = 20;

/** Rules are stored as a JSON list; older rows may hold plain text. */
function readRules(value: string | null): string[] {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((r): r is string => typeof r === 'string') : [];
  } catch {
    return [value];
  }
}

function setupStats(trades: Trade[]) {
  const won = trades.filter((t) => t.profit_loss > 0);
  const gross = won.reduce((sum, t) => sum + t.profit_loss, 0);
  const lost = Math.abs(trades.filter((t) => t.profit_loss < 0).reduce((sum, t) => sum + t.profit_loss, 0));
  return {
    count: trades.length,
    net: gross - lost,
    winRate: trades.length ? (won.length / trades.length) * 100 : 0,
    profitFactor: lost > 0 ? gross / lost : gross > 0 ? Infinity : 0,
    average: trades.length ? (gross - lost) / trades.length : 0,
  };
}

export default function PlaybookPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const userId = user?.id;

  const [setups, setSetups] = useState<Setup[]>([]);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [rules, setRules] = useState<string[]>([]);
  const [newRule, setNewRule] = useState('');
  const [saving, setSaving] = useState(false);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [leaveFor, setLeaveFor] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) router.push('/login');
  }, [user, authLoading, router]);

  const load = useCallback(async () => {
    if (!userId) return;
    setState('loading');
    try {
      const [{ data, error }, allTrades] = await Promise.all([
        supabase.from('strategies').select('id, name, description, rules').eq('user_id', userId).order('name'),
        getAllTrades(userId),
      ]);
      if (error) throw error;
      setSetups((data || []).map((row) => ({ id: row.id, name: row.name, description: row.description || '', rules: readRules(row.rules) })));
      setTrades(allTrades);
      setState('ready');
    } catch (error) {
      console.error('Playbook: could not load', error);
      setState('failed');
    }
  }, [userId]);

  useEffect(() => { load(); }, [load]);

  const bySetup = useMemo(() => {
    const map = new Map<string, Trade[]>();
    trades.forEach((t) => { if (t.strategy) map.set(t.strategy, [...(map.get(t.strategy) || []), t]); });
    return map;
  }, [trades]);

  // Best earner first, so the list answers "what should I trade more of?"
  const ranked = useMemo(() =>
    setups.map((setup) => ({ setup, stats: setupStats(bySetup.get(setup.name) || []) })).sort((a, b) => b.stats.net - a.stats.net), [setups, bySetup]);

  const current = ranked.find((r) => r.setup.id === selectedId) ?? ranked[0];
  const selected = current?.setup;
  const selectedTrades = selected ? bySetup.get(selected.name) || [] : [];
  const cost = useMemo(() => calculateMistakeCost(selectedTrades), [selectedTrades]);
  const withoutSetup = trades.filter((t) => !t.strategy).length;
  const dirty = Boolean(selected) && (description !== selected.description || JSON.stringify(rules) !== JSON.stringify(selected.rules));

  useEffect(() => {
    setDescription(selected?.description ?? '');
    setRules(selected?.rules ?? []);
    setNewRule('');
  }, [selected?.id, selected?.description, selected?.rules]);

  const save = async () => {
    if (!selected || !userId) return;
    setSaving(true);
    const { error } = await supabase
      .from('strategies')
      .update({ description, rules: JSON.stringify(rules), updated_at: new Date().toISOString() })
      .eq('id', selected.id)
      .eq('user_id', userId);
    setSaving(false);
    if (error) {
      console.error('Playbook: could not save', error);
      toast.error('Could not save the setup. Try again.');
      return;
    }
    setSetups((list) => list.map((s) => (s.id === selected.id ? { ...s, description, rules } : s)));
    toast.success('Setup saved');
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newName.trim();
    if (!name || !userId) return;
    if (setups.some((s) => s.name.toLowerCase() === name.toLowerCase())) {
      toast.error('You already have a setup with this name.');
      return;
    }
    setCreating(true);
    const { data, error } = await supabase.from('strategies').insert({ name, user_id: userId }).select('id, name').single();
    setCreating(false);
    if (error || !data) {
      console.error('Playbook: could not create', error);
      toast.error('Could not add the setup. Try again.');
      return;
    }
    setSetups((list) => [...list, { id: data.id, name: data.name, description: '', rules: [] }]);
    setSelectedId(data.id);
    setNewName('');
    setAdding(false);
    toast.success('Setup added');
  };

  const remove = async () => {
    if (!selected || !userId) return;
    setConfirmDelete(false);
    const { error: unlinkError } = await supabase.from('trades').update({ strategy: null }).eq('user_id', userId).eq('strategy', selected.name);
    const { error } = unlinkError ? { error: unlinkError } : await supabase.from('strategies').delete().eq('id', selected.id).eq('user_id', userId);
    if (error) {
      console.error('Playbook: could not delete', error);
      toast.error('Could not delete the setup. Try again.');
      return;
    }
    setTrades((list) => list.map((t) => (t.strategy === selected.name ? { ...t, strategy: null } : t)));
    setSetups((list) => list.filter((s) => s.id !== selected.id));
    setSelectedId(null);
    toast.success('Setup deleted');
  };

  const addRule = () => {
    const rule = newRule.trim();
    if (!rule) return;
    setRules((list) => [...list, rule]);
    setNewRule('');
  };
  const moveRule = (index: number, by: number) => setRules((list) => {
    const next = [...list];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    return next;
  });

  if (authLoading || state === 'loading') return <AuthenticatedLayout><PlaybookSkeleton /></AuthenticatedLayout>;

  const addButton = (
    <button type="button" onClick={() => setAdding(true)} className="btn-primary h-9 whitespace-nowrap py-0">
      <Plus className="h-4 w-4" strokeWidth={2.25} />
      Add setup
    </button>
  );

  return (
    <AuthenticatedLayout>
      <PageShell>
        <PageHeader title="Playbook" description="Write down each setup and its rules. See which ones actually pay you." actions={setups.length > 0 ? addButton : undefined} />

        {state === 'failed' ? <LoadError what="your playbook" onRetry={load} /> : !selected ? (
          <Panel>
            <div className="flex flex-col items-start gap-6 py-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-[56ch]">
                <h2 className="text-lg font-semibold text-[var(--foreground)]">Add your first setup</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--fg-muted)]">
                  Name it, write the rules you have to see before you enter, then pick it when you log a trade. After a few weeks this page shows which setups earn their place and which ones cost you.
                </p>
              </div>
              {addButton}
            </div>
          </Panel>
        ) : (
          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[290px_minmax(0,1fr)]">
            <Panel title="Your setups" description="Best earner first." flush>
              <ul>
                {ranked.map(({ setup, stats }) => {
                  const active = setup.id === selected.id;
                  return (
                    <li key={setup.id} className="border-t border-[var(--hairline)]">
                      <button
                        type="button"
                        aria-current={active ? 'true' : undefined}
                        onClick={() => (dirty && !active ? setLeaveFor(setup.id) : setSelectedId(setup.id))}
                        className={`relative w-full px-5 py-3 text-left hover:bg-[var(--hover-bg)] ${active ? 'bg-[var(--surface-3)]' : ''}`}
                      >
                        {active && <span className="absolute inset-y-2 left-0 w-[2px] rounded-full bg-brand-600 dark:bg-brand-400" aria-hidden="true" />}
                        <span className="flex items-baseline justify-between gap-3">
                          <span className="min-w-0 truncate text-sm font-semibold text-[var(--foreground)]">{setup.name}</span>
                          <span className={`shrink-0 text-sm font-semibold tabular-nums ${stats.count ? moneyTone(stats.net) : 'text-[var(--fg-subtle)]'}`}>{stats.count ? pnl(stats.net, 0) : '–'}</span>
                        </span>
                        <span className="mt-0.5 block text-[13px] text-[var(--fg-subtle)]">{stats.count ? `${plural(stats.count, 'trade')}, ${percent(stats.winRate, 0)} won` : 'No trades yet'}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              {withoutSetup > 0 && (
                <p className="border-t border-[var(--hairline)] px-5 py-3 text-[13px] leading-relaxed text-[var(--fg-subtle)]">
                  {plural(withoutSetup, 'trade has', 'trades have')} no setup. <Link href="/trades?setup=none" className="font-medium text-brand-700 hover:underline dark:text-brand-400">Sort them</Link>
                </p>
              )}
            </Panel>

            <div className="min-w-0 space-y-5">
              <section className="panel overflow-hidden" aria-label={selected.name}>
                <div className="flex items-center justify-between gap-4 px-5 py-4">
                  <h2 className="min-w-0 truncate text-xl font-semibold text-[var(--foreground)]">{selected.name}</h2>
                  <button type="button" onClick={() => setConfirmDelete(true)} className="btn-ghost h-9 shrink-0 px-3 py-0 text-[13px]">Delete</button>
                </div>
                <dl className="stat-grid grid grid-cols-2 border-t border-[var(--card-border)] xl:grid-cols-4">
                  <Stat label="Net P&L" value={pnl(current.stats.net)} tone={moneyTone(current.stats.net)} hint={plural(current.stats.count, 'trade')} />
                  <Stat label="Win rate" value={current.stats.count ? percent(current.stats.winRate) : '–'} hint={`Profit factor ${current.stats.count ? ratio(current.stats.profitFactor) : '–'}`} />
                  <Stat label="Average clean trade" value={cost.cleanTrades ? pnl(cost.cleanNet / cost.cleanTrades) : '–'} tone={moneyTone(cost.cleanTrades ? cost.cleanNet : null)} hint={`${plural(cost.cleanTrades, 'trade')} by the rules`} />
                  <Stat label="Average with a mistake" value={cost.mistakeTrades ? pnl(cost.mistakeNet / cost.mistakeTrades) : '–'} tone={moneyTone(cost.mistakeTrades ? cost.mistakeNet : null)} hint={plural(cost.mistakeTrades, 'trade')} />
                </dl>
              </section>

              <section className="panel" aria-label="Rules and notes">
                <div className="grid md:grid-cols-2 md:divide-x md:divide-[var(--hairline)]">
                  <div className="p-5">
                    <h3 className="font-sans text-[15px] font-semibold text-[var(--foreground)]">Before you enter</h3>
                    <p className="mt-0.5 text-[13px] text-[var(--fg-subtle)]">You tick these off when you log a trade.</p>
                    {rules.length > 0 && (
                      <ol className="mt-3">
                        {rules.map((rule, i) => (
                          <li key={`${i}-${rule}`} className="group flex items-start gap-3 border-b border-[var(--hairline)] py-2.5 last:border-b-0">
                            <span className="w-4 shrink-0 pt-px text-sm tabular-nums text-[var(--fg-subtle)]">{i + 1}</span>
                            <span className="min-w-0 flex-1 text-sm leading-relaxed text-[var(--foreground)]">{rule}</span>
                            <span className="-my-1 flex shrink-0 text-[var(--fg-subtle)] transition-opacity focus-within:opacity-100 lg:opacity-0 lg:group-hover:opacity-100">
                              <IconButton label={`Move "${rule}" up`} disabled={i === 0} onClick={() => moveRule(i, -1)}><ArrowUp className="h-3.5 w-3.5" /></IconButton>
                              <IconButton label={`Move "${rule}" down`} disabled={i === rules.length - 1} onClick={() => moveRule(i, 1)}><ArrowDown className="h-3.5 w-3.5" /></IconButton>
                              <IconButton label={`Remove "${rule}"`} onClick={() => setRules((list) => list.filter((_, n) => n !== i))}><X className="h-3.5 w-3.5" /></IconButton>
                            </span>
                          </li>
                        ))}
                      </ol>
                    )}
                    <div className="mt-3 flex gap-2">
                      <input className="input h-9 py-0" value={newRule} onChange={(e) => setNewRule(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addRule(); } }} placeholder={rules.length ? 'Add a rule' : 'Price swept the Asia low first'} aria-label="Add a rule" />
                      <button type="button" onClick={addRule} disabled={!newRule.trim()} className="btn-secondary h-9 shrink-0 px-3 py-0 text-[13px]">Add</button>
                    </div>
                  </div>
                  <div className="flex flex-col border-t border-[var(--hairline)] p-5 md:border-t-0">
                    <label htmlFor="setup-notes" className="text-[15px] font-semibold text-[var(--foreground)]">How it works</label>
                    <textarea id="setup-notes" className="input mt-3 min-h-[180px] flex-1 leading-relaxed" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Timeframe, where you enter, where the idea is wrong, where you take profit" />
                  </div>
                </div>
                <div className="flex items-center justify-end gap-4 border-t border-[var(--hairline)] px-5 py-3.5">
                  {dirty && <p className="text-[13px] text-[var(--fg-subtle)]">Unsaved changes</p>}
                  <button type="button" onClick={save} disabled={!dirty || saving} className="btn-primary h-9 px-4 py-0">{saving ? 'Saving…' : dirty ? 'Save setup' : 'Saved'}</button>
                </div>
              </section>

              <Panel title="Trades on this setup" flush>
                {selectedTrades.length === 0 ? (
                  <p className="px-5 pb-5 text-sm leading-relaxed text-[var(--fg-muted)]">None yet. Pick {selected.name} as the setup when you log a trade.</p>
                ) : (
                  <>
                    <div className="overflow-x-auto">
                      <table className="ledger-table">
                        <thead><tr><th scope="col">Trade</th><th scope="col" className="hidden sm:table-cell">Mistake</th><th scope="col" className="num hidden sm:table-cell">Lots</th><th scope="col" className="num">Date</th><th scope="col" className="num">Net P&amp;L</th></tr></thead>
                        <tbody>
                          {selectedTrades.slice(0, SHOWN_TRADES).map((t) => (
                            <tr key={t.id} data-href onClick={() => router.push(`/trades/${t.id}`)}>
                              <td><Link href={`/trades/${t.id}`} onClick={(e) => e.stopPropagation()} className="font-semibold text-[var(--foreground)]">{t.symbol}</Link> <span className="text-[13px] text-[var(--fg-subtle)]">{t.type}</span></td>
                              <td className="hidden max-w-[200px] truncate text-amber-700 dark:text-amber-400 sm:table-cell">{t.mistakes?.join(', ')}</td>
                              <td className="num hidden sm:table-cell">{t.lots ?? '–'}</td>
                              <td className="num">{new Date(t.entry_time).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</td>
                              <td className="num font-semibold"><span className={moneyTone(t.profit_loss)}>{pnl(t.profit_loss)}</span></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {selectedTrades.length > SHOWN_TRADES && <p className="border-t border-[var(--hairline)] px-5 py-3 text-[13px] text-[var(--fg-subtle)]">The latest {SHOWN_TRADES} of {selectedTrades.length} trades.</p>}
                  </>
                )}
              </Panel>
            </div>
          </div>
        )}
      </PageShell>

      <Dialog
        open={adding}
        onClose={() => setAdding(false)}
        title="Add a setup"
        description="Use the name you would say out loud. You add its rules next."
        size="sm"
        footer={
          <>
            <button type="button" onClick={() => setAdding(false)} className="btn-secondary h-9 px-4 py-0">Cancel</button>
            <button type="submit" form="add-setup" disabled={!newName.trim() || creating} className="btn-primary h-9 px-4 py-0">{creating ? 'Adding…' : 'Add setup'}</button>
          </>
        }
      >
        <form id="add-setup" onSubmit={create}>
          <label htmlFor="setup-name" className="mb-1.5 block text-[13px] font-medium text-[var(--fg-muted)]">Name</label>
          <input id="setup-name" className="input" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="London breakout" maxLength={60} autoFocus />
        </form>
      </Dialog>

      <ConfirmModal
        isOpen={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={remove}
        title={`Delete ${selected?.name ?? 'setup'}?`}
        description="Its rules and notes are gone for good. Your trades stay, but they will have no setup."
        confirmLabel="Delete setup"
        variant="danger"
      />
      <ConfirmModal
        isOpen={leaveFor !== null}
        onClose={() => setLeaveFor(null)}
        onConfirm={() => { setSelectedId(leaveFor); setLeaveFor(null); }}
        title="Leave without saving?"
        description={`Your changes to ${selected?.name ?? 'this setup'} are not saved yet.`}
        confirmLabel="Leave"
        cancelLabel="Keep editing"
      />
    </AuthenticatedLayout>
  );
}

function IconButton({ label, disabled, onClick, children }: { label: string; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick} className="flex h-8 w-8 items-center justify-center rounded-md hover:bg-[var(--hover-bg)] hover:text-[var(--foreground)] disabled:opacity-30">
      {children}
    </button>
  );
}
