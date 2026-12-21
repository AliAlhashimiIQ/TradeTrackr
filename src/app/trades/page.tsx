'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react';
import toast from 'react-hot-toast';
import { ChevronLeft, ChevronRight, Columns3, Download, ListFilter, MessageCircleQuestion, Plus, Search, X } from 'lucide-react';
import AuthenticatedLayout from '@/components/layout/AuthenticatedLayout';
import AskCoachDialog from '@/components/trades/AskCoachDialog';
import ChipPicker from '@/components/trades/ChipPicker';
import ManageWordsDialog from '@/components/trades/ManageWordsDialog';
import TradeList, { COLUMNS, type ColumnId } from '@/components/trades/TradeList';
import TradeShareDialog from '@/components/trades/TradeShareDialog';
import ConfirmModal from '@/components/ui/ConfirmModal';
import EmptyState from '@/components/ui/EmptyState';
import { EmptyNote, LoadError, PageHeader, PageShell, PageTabs, Stat, StatStrip } from '@/components/ui/Page';
import { useAccount } from '@/hooks/useAccount';
import { useAuth } from '@/hooks/useAuth';
import { usePlan } from '@/hooks/usePlan';
import { useSetups } from '@/hooks/useSetups';
import { useTradeActions } from '@/hooks/useTradeActions';
import { useTrades } from '@/hooks/useTrades';
import { isPlanLimitError } from '@/lib/billingClient';
import { downloadTradesCsv } from '@/lib/exportTrades';
import { money, moneyTone, percent, plural, pnl, ratio } from '@/lib/format';
import { calculateMistakeCost } from '@/lib/mistakeCost';
import { addSampleTrades } from '@/lib/sampleTrades';
import { filterTrades, inView, NO_FILTERS, NONE, sortTrades, type Period, type Sort, type SortKey, type TradeFilters, type TradeView } from '@/lib/tradeFilters';
import { reviewReasons } from '@/lib/tradeReview';
import { byUse, PRESET_MISTAKES, PRESET_TAGS } from '@/lib/tradeVocab';
import type { Trade } from '@/lib/types';

const PERIODS: { value: Period; label: string }[] = [
  { value: 'all', label: 'Any time' },
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
  { value: '365', label: 'Last 12 months' },
  { value: 'custom', label: 'Choose dates' },
];
const PAGE_SIZES = [25, 50, 100];
const COLUMNS_KEY = 'trades.columns';
const PAGE_SIZE_KEY = 'trades.rows';

const VIEWS: Record<TradeView, string> = { all: 'All', winners: 'Winners', losers: 'Losers', mistakes: 'With mistakes', review: 'Need a note' };
const isView = (value: string | null): value is TradeView => value !== null && value in VIEWS;

function filtersFromUrl(params: URLSearchParams): TradeFilters {
  const date = params.get('date');
  return {
    ...NO_FILTERS,
    search: params.get('search') ?? '',
    symbol: params.get('symbol')?.toUpperCase() ?? '',
    setup: params.get('setup') ?? '',
    mistake: params.get('mistake') ?? '',
    ...(date ? { period: 'custom' as const, from: date, to: date } : {}),
  };
}

function FilterSelect({ label, value, onChange, children }: { label: string; value: string; onChange: (value: string) => void; children: React.ReactNode }) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`input h-9 min-w-0 py-0 pr-8 text-[13px] sm:w-auto sm:max-w-[180px] ${value && value !== 'all' ? 'font-medium' : '!text-[var(--fg-muted)]'}`}
    >
      {children}
    </select>
  );
}

function Trades() {
  const router = useRouter();
  const params = useSearchParams();
  const { user } = useAuth();
  const { accounts, selectedAccountIds } = useAccount();
  const { can } = usePlan();
  const { trades, isLoading, error, mutate } = useTrades('all', selectedAccountIds);
  const { setups, createSetup } = useSetups();
  const { saveTrade, saveTrades, removeTrades, refresh } = useTradeActions();

  const [filters, setFilters] = useState<TradeFilters>(() => filtersFromUrl(new URLSearchParams(params.toString())));
  const [view, setView] = useState<TradeView>(() => (isView(params.get('view')) ? (params.get('view') as TradeView) : 'all'));
  const [sort, setSort] = useState<Sort>({ key: 'opened', descending: true });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZES[0]);
  const [columns, setColumns] = useState<ColumnId[]>(COLUMNS.filter((c) => c.on).map((c) => c.id));
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  const [managing, setManaging] = useState(false);
  const [sharing, setSharing] = useState<Trade | null>(null);
  const [toDelete, setToDelete] = useState<string[] | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [addingSamples, setAddingSamples] = useState(false);

  // The search box in the sidebar and links from other screens only change the address.
  const query = params.toString();
  useEffect(() => {
    if (!query) return;
    const next = new URLSearchParams(query);
    setFilters(filtersFromUrl(next));
    const wanted = next.get('view');
    setView(isView(wanted) ? wanted : 'all');
    setPage(1);
  }, [query]);

  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(window.localStorage.getItem(COLUMNS_KEY) ?? 'null');
      if (Array.isArray(saved)) setColumns(COLUMNS.map((c) => c.id).filter((id) => saved.includes(id)));
      const rows = Number(window.localStorage.getItem(PAGE_SIZE_KEY));
      if (PAGE_SIZES.includes(rows)) setPageSize(rows);
    } catch {
      // Unreadable preferences fall back to the defaults.
    }
  }, []);

  const reasons = useMemo(() => reviewReasons(trades), [trades]);
  const filtered = useMemo(() => filterTrades(trades, filters), [trades, filters]);
  const inThisView = useMemo(() => filtered.filter((t) => inView(t, view, reasons)), [filtered, view, reasons]);
  const sorted = useMemo(() => sortTrades(inThisView, sort), [inThisView, sort]);
  const pages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const current = Math.min(page, pages);
  const shown = sorted.slice((current - 1) * pageSize, current * pageSize);
  const chosen = useMemo(() => sorted.filter((t) => selected.has(t.id)), [sorted, selected]);

  const symbols = useMemo(() => byUse(trades.map((t) => t.symbol)).map((s) => s.name), [trades]);
  const usedMistakes = useMemo(() => byUse(trades.flatMap((t) => t.mistakes || [])).map((m) => m.name), [trades]);
  const usedSetups = useMemo(() => byUse(trades.map((t) => t.strategy)).map((s) => s.name), [trades]);
  const mistakeOptions = useMemo(() => Array.from(new Set([...usedMistakes, ...PRESET_MISTAKES])), [usedMistakes]);
  const tagOptions = useMemo(() => Array.from(new Set([...byUse(trades.flatMap((t) => t.tags || [])).map((m) => m.name), ...PRESET_TAGS])), [trades]);
  const setupOptions = useMemo(() => Array.from(new Set([...setups.map((s) => s.name), ...usedSetups])), [setups, usedSetups]);
  const accountNames = useMemo(() => Object.fromEntries(accounts.map((a) => [a.id, a.name])), [accounts]);

  const stats = useMemo(() => {
    const won = inThisView.filter((t) => t.profit_loss > 0);
    const gross = won.reduce((s, t) => s + t.profit_loss, 0);
    const lost = Math.abs(inThisView.filter((t) => t.profit_loss < 0).reduce((s, t) => s + t.profit_loss, 0));
    const count = inThisView.length;
    return {
      net: gross - lost,
      winRate: count ? (won.length / count) * 100 : null,
      profitFactor: lost > 0 ? gross / lost : gross > 0 ? Infinity : null,
      average: count ? (gross - lost) / count : null,
      mistakes: calculateMistakeCost(inThisView),
    };
  }, [inThisView]);

  const update = (change: Partial<TradeFilters>) => {
    setFilters((f) => ({ ...f, ...change }));
    setPage(1);
    setSelected(new Set());
  };
  const active = [filters.symbol, filters.side, filters.setup, filters.mistake, filters.period !== 'all'].filter(Boolean).length;
  const clear = () => {
    setFilters(NO_FILTERS);
    setPage(1);
    if (query) router.replace('/trades');
  };
  const changeSort = (key: SortKey) => {
    setSort((s) => (s.key === key ? { key, descending: !s.descending } : { key, descending: key !== 'symbol' }));
    setPage(1);
  };
  const select = (ids: string[], on: boolean) =>
    setSelected((s) => {
      const next = new Set(s);
      ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
      return next;
    });
  const toggleColumn = (id: ColumnId) => {
    const next = COLUMNS.map((c) => c.id).filter((c) => (c === id ? !columns.includes(c) : columns.includes(c)));
    setColumns(next);
    window.localStorage.setItem(COLUMNS_KEY, JSON.stringify(next));
  };

  const ensureSetup = async (name: string | null | undefined) => {
    if (!name || setups.some((s) => s.name === name)) return;
    try {
      await createSetup(name);
    } catch (e) {
      console.error('Could not create setup:', e);
    }
  };
  const change = (trade: Trade, changes: Partial<Trade>) => {
    void saveTrade(trade, changes);
    void ensureSetup(changes.strategy);
  };
  const addToChosen = async (field: 'mistakes' | 'tags', words: string[]) => {
    if (await saveTrades(chosen, (t) => ({ [field]: Array.from(new Set([...(t[field] || []), ...words])) }))) {
      toast.success(`${words.join(', ')} added to ${plural(chosen.length, 'trade')}`);
    }
  };
  const setupForChosen = async ([name]: string[]) => {
    void ensureSetup(name);
    if (name && (await saveTrades(chosen, () => ({ strategy: name })))) toast.success(`${name} set on ${plural(chosen.length, 'trade')}`);
  };
  const exportCsv = (list: Trade[]) => {
    if (!can('advancedStats')) {
      toast.error('CSV export is part of Pro. You can always download all your data from Settings.');
      return;
    }
    downloadTradesCsv(list, accountNames);
    toast.success(`${plural(list.length, 'trade')} exported`);
  };
  const remove = async () => {
    if (!toDelete) return;
    setDeleting(true);
    const ok = await removeTrades(toDelete);
    setDeleting(false);
    setToDelete(null);
    if (ok) {
      setSelected(new Set());
      toast.success(`${plural(toDelete.length, 'trade')} deleted`);
    }
  };
  const loadSamples = async () => {
    if (!user) return;
    setAddingSamples(true);
    try {
      const account = selectedAccountIds !== 'all' && selectedAccountIds.length === 1 ? selectedAccountIds[0] : accounts[0]?.id ?? null;
      await addSampleTrades(user.id, account);
      await refresh();
      toast.success('Sample trades added');
    } catch (e) {
      console.error('Could not add sample trades:', e);
      toast.error(isPlanLimitError(e) ? (e as { message: string }).message : 'Could not add the sample trades. Try again.');
    } finally {
      setAddingSamples(false);
    }
  };

  const counts = useMemo(() => {
    const count = (v: TradeView) => filtered.filter((t) => inView(t, v, reasons)).length;
    return { all: filtered.length, winners: count('winners'), losers: count('losers'), mistakes: count('mistakes'), review: count('review') };
  }, [filtered, reasons]);

  if (isLoading) return <div className="h-[60vh]" aria-busy="true" aria-label="Loading trades" />;
  if (error) return <LoadError what="your trades" onRetry={() => void mutate()} />;

  const header = (
    <PageHeader
      title="Trades"
      actions={
        <>
          {trades.length > 0 && <button type="button" onClick={() => setAsking(true)} className="btn-secondary h-9 py-0"><MessageCircleQuestion className="h-4 w-4" aria-hidden="true" /> Ask AI</button>}
          {trades.length > 0 && <button type="button" onClick={() => exportCsv(sorted)} className="btn-secondary h-9 py-0"><Download className="h-4 w-4" aria-hidden="true" /> Export</button>}
          <Link href="/trades/new" className="btn-primary h-9 whitespace-nowrap py-0"><Plus className="h-4 w-4" aria-hidden="true" /> Log trade</Link>
        </>
      }
    />
  );

  if (!trades.length) {
    return (
      <>
        {header}
        <EmptyState variant="trades" onLoadDemoClick={loadSamples} isDemoLoading={addingSamples} />
      </>
    );
  }

  const mistakeNet = stats.mistakes.mistakeNet;
  return (
    <>
      {header}

      <StatStrip columns={5} label="Totals for these trades">
        <Stat label="Net result" value={pnl(stats.net)} tone={moneyTone(stats.net)} hint={plural(inThisView.length, 'trade')} className="col-span-2 sm:col-span-1" />
        <Stat label="Win rate" value={percent(stats.winRate)} />
        <Stat label="Profit factor" value={ratio(stats.profitFactor)} />
        <Stat label="Average trade" value={pnl(stats.average)} tone={moneyTone(stats.average)} />
        <Stat label="Trades with mistakes" value={stats.mistakes.mistakeTrades ? pnl(mistakeNet) : money(0)} tone={moneyTone(mistakeNet)} hint={stats.mistakes.mistakeTrades ? plural(stats.mistakes.mistakeTrades, 'trade') : 'None tagged'} />
      </StatStrip>

      <section className="panel">
        <div className="px-4 pt-4 sm:px-5">
          <PageTabs
            label="Show"
            value={view}
            onChange={(value) => { setView(value); setPage(1); setSelected(new Set()); }}
            options={(Object.keys(VIEWS) as TradeView[]).map((value) => ({ value, label: <>{VIEWS[value]} <span className="ml-0.5 font-normal tabular-nums text-[var(--fg-subtle)]">{counts[value]}</span></> }))}
          />
        </div>

        <div className="border-b border-[var(--card-border)] px-4 py-3 sm:px-5">
          {chosen.length > 0 ? (
            <div className="hidden min-h-9 flex-wrap items-center gap-2 md:flex" role="toolbar" aria-label="Selected trades">
              <p className="mr-2 text-sm text-[var(--foreground)]">
                <span className="font-semibold">{plural(chosen.length, 'trade')}</span> selected, <span className={`tabular-nums ${moneyTone(chosen.reduce((s, t) => s + t.profit_loss, 0))}`}>{pnl(chosen.reduce((s, t) => s + t.profit_loss, 0))}</span>
              </p>
              <ChipPicker noun="mistake" value={[]} options={mistakeOptions} onChange={(w) => void addToChosen('mistakes', w)} placeholder="Add mistake" />
              <ChipPicker noun="tag" value={[]} options={tagOptions} onChange={(w) => void addToChosen('tags', w)} placeholder="Add tag" />
              <ChipPicker noun="setup" single value={[]} options={setupOptions} onChange={(w) => void setupForChosen(w)} placeholder="Set setup" />
              <button type="button" onClick={() => exportCsv(chosen)} className="btn-ghost h-[30px] px-2.5 py-0 text-[13px]">Export CSV</button>
              <button type="button" onClick={() => setToDelete(chosen.map((t) => t.id))} className="btn-ghost h-[30px] px-2.5 py-0 text-[13px] !text-[var(--loss)]">Delete</button>
              <button type="button" onClick={() => setSelected(new Set())} className="btn-ghost ml-auto h-[30px] px-2.5 py-0 text-[13px]">Clear selection</button>
            </div>
          ) : null}
          <div className={chosen.length > 0 ? 'md:hidden' : ''}>
            <div className="flex flex-wrap items-center gap-2">
              <label className="relative min-w-0 flex-1 basis-[200px] sm:max-w-[260px]">
                <span className="sr-only">Search trades</span>
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--fg-subtle)]" aria-hidden="true" />
                <input type="search" value={filters.search} onChange={(e) => update({ search: e.target.value })} placeholder="Symbol, note, tag" className="input h-9 py-0 pl-8 text-[13px]" />
              </label>
              <button type="button" aria-expanded={filtersOpen} onClick={() => setFiltersOpen(!filtersOpen)} className="btn-secondary h-9 px-3 py-0 text-[13px] sm:hidden">
                <ListFilter className="h-4 w-4" aria-hidden="true" /> Filters{active ? ` (${active})` : ''}
              </button>
              <div className={`${filtersOpen ? 'grid' : 'hidden'} w-full grid-cols-2 gap-2 sm:contents`}>
                <FilterSelect label="Symbol" value={filters.symbol} onChange={(symbol) => update({ symbol })}>
                  <option value="">Any symbol</option>
                  {symbols.map((s) => <option key={s} value={s}>{s}</option>)}
                </FilterSelect>
                <FilterSelect label="Side" value={filters.side} onChange={(side) => update({ side: side as TradeFilters['side'] })}>
                  <option value="">Any side</option>
                  <option value="Long">Long</option>
                  <option value="Short">Short</option>
                </FilterSelect>
                <FilterSelect label="Setup" value={filters.setup} onChange={(setup) => update({ setup })}>
                  <option value="">Any setup</option>
                  <option value={NONE}>No setup</option>
                  {usedSetups.map((s) => <option key={s} value={s}>{s}</option>)}
                </FilterSelect>
                <FilterSelect label="Mistake" value={filters.mistake} onChange={(mistake) => update({ mistake })}>
                  <option value="">Any mistake</option>
                  {usedMistakes.map((m) => <option key={m} value={m}>{m}</option>)}
                </FilterSelect>
                <FilterSelect label="Period" value={filters.period} onChange={(period) => update({ period: period as Period })}>
                  {PERIODS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                </FilterSelect>
                {filters.period === 'custom' && (
                  <span className="col-span-2 flex items-center gap-2 text-[13px] text-[var(--fg-subtle)]">
                    <input type="date" aria-label="From" value={filters.from} max={filters.to || undefined} onChange={(e) => update({ from: e.target.value })} className="input h-9 min-w-0 py-0 text-[13px] sm:w-[140px]" />
                    to
                    <input type="date" aria-label="To" value={filters.to} min={filters.from || undefined} onChange={(e) => update({ to: e.target.value })} className="input h-9 min-w-0 py-0 text-[13px] sm:w-[140px]" />
                  </span>
                )}
              </div>
              {(active > 0 || filters.search) && <button type="button" onClick={clear} className="btn-ghost h-9 px-2.5 py-0 text-[13px]"><X className="h-3.5 w-3.5" aria-hidden="true" /> Clear</button>}
              <Popover className="ml-auto hidden md:block">
                <PopoverButton className="btn-ghost h-9 px-2.5 py-0 text-[13px]"><Columns3 className="h-4 w-4" aria-hidden="true" /> Columns</PopoverButton>
                <PopoverPanel anchor={{ to: 'bottom end', gap: 6, padding: 8 }} className="z-50 w-52 rounded-lg border border-[var(--card-border)] bg-[var(--card-bg)] p-1 shadow-xl focus:outline-none">
                  {COLUMNS.map((c) => (
                    <label key={c.id} className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm text-[var(--foreground)] hover:bg-[var(--hover-bg)]">
                      <input type="checkbox" checked={columns.includes(c.id)} onChange={() => toggleColumn(c.id)} className="h-4 w-4 accent-brand-600" />
                      {c.label}
                    </label>
                  ))}
                  <button type="button" onClick={() => setManaging(true)} className="mt-1 block w-full border-t border-[var(--hairline)] px-2.5 py-2 text-left text-[13px] text-[var(--fg-muted)] hover:text-[var(--foreground)]">Rename mistakes and tags</button>
                </PopoverPanel>
              </Popover>
            </div>
          </div>
        </div>

        {shown.length === 0 ? (
          <EmptyNote>
            {view === 'review' && !active && !filters.search ? 'Every loss and mistake has a note. Nice work.' : 'No trades match.'}
            {(active > 0 || filters.search) && <> <button type="button" onClick={clear} className="font-medium text-brand-700 hover:underline dark:text-brand-400">Clear filters</button></>}
          </EmptyNote>
        ) : (
          <TradeList
            trades={shown}
            columns={columns}
            sort={sort}
            onSort={changeSort}
            selected={selected}
            onSelect={select}
            reasons={reasons}
            accountNames={accountNames}
            setupOptions={setupOptions}
            mistakeOptions={mistakeOptions}
            onChange={change}
            onShare={setSharing}
            onDelete={(t) => setToDelete([t.id])}
          />
        )}

        {sorted.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--card-border)] px-4 py-3 text-[13px] text-[var(--fg-subtle)] sm:px-5">
            <p className="tabular-nums">{((current - 1) * pageSize + 1).toLocaleString('en-US')} to {Math.min(current * pageSize, sorted.length).toLocaleString('en-US')} of {sorted.length.toLocaleString('en-US')}</p>
            <div className="flex items-center gap-2">
              <label className="hidden items-center gap-2 sm:flex">
                Rows
                <select value={pageSize} onChange={(e) => { const n = Number(e.target.value); setPageSize(n); setPage(1); window.localStorage.setItem(PAGE_SIZE_KEY, String(n)); }} className="input h-8 w-auto py-0 pr-8 text-[13px]">
                  {PAGE_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </label>
              <button type="button" aria-label="Previous page" disabled={current === 1} onClick={() => setPage(current - 1)} className="btn-secondary h-8 w-8 px-0 py-0 disabled:opacity-40"><ChevronLeft className="h-4 w-4" /></button>
              <button type="button" aria-label="Next page" disabled={current === pages} onClick={() => setPage(current + 1)} className="btn-secondary h-8 w-8 px-0 py-0 disabled:opacity-40"><ChevronRight className="h-4 w-4" /></button>
            </div>
          </div>
        )}
      </section>

      <AskCoachDialog open={asking} onClose={() => setAsking(false)} trades={sorted} />
      <ManageWordsDialog open={managing} onClose={() => setManaging(false)} trades={trades} />
      <TradeShareDialog trade={sharing} onClose={() => setSharing(null)} />
      <ConfirmModal
        isOpen={toDelete !== null}
        onClose={() => setToDelete(null)}
        onConfirm={remove}
        title={`Delete ${plural(toDelete?.length ?? 0, 'trade')}?`}
        description="The trades and their notes are removed for good, and your stats change with them."
        confirmLabel="Delete"
        variant="danger"
        isLoading={deleting}
      />
    </>
  );
}

export default function TradesPage() {
  return (
    <AuthenticatedLayout>
      <PageShell>
        <Suspense fallback={<div className="h-[60vh]" aria-busy="true" />}>
          <Trades />
        </Suspense>
      </PageShell>
    </AuthenticatedLayout>
  );
}
