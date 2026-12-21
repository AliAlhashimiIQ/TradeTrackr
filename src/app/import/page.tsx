'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { FileUp, Trash2 } from 'lucide-react';
import AuthenticatedLayout from '@/components/layout/AuthenticatedLayout';
import { PageHeader, PageShell, Panel, Stat, StatStrip } from '@/components/ui/Page';
import { useAccount } from '@/hooks/useAccount';
import { useAuth } from '@/hooks/useAuth';
import { moneyTone, plural, pnl } from '@/lib/format';
import {
  guessCsvMapping, parseCsv, parseMT5Html, readCsvRows, REQUIRED_CSV_FIELDS,
  type CsvColumnMapping, type CsvField, type FileClock, type ParseResult,
} from '@/lib/importParsers';
import { bulkInsertTrades, deleteImportRecord, getImportHistory, type ImportRecord } from '@/lib/tradingApi';

type Source =
  | { kind: 'mt5'; name: string; text: string }
  | { kind: 'csv'; name: string; rows: string[][] };

interface Result { imported: number; skipped: number; errors: string[] }

const FIELDS: { field: CsvField; label: string }[] = [
  { field: 'symbol', label: 'Symbol' },
  { field: 'type', label: 'Buy or sell' },
  { field: 'entry_time', label: 'Opened' },
  { field: 'exit_time', label: 'Closed' },
  { field: 'entry_price', label: 'Entry price' },
  { field: 'exit_price', label: 'Exit price' },
  { field: 'lots', label: 'Size' },
  { field: 'profit_loss', label: 'Profit or loss' },
  { field: 'costs', label: 'Costs' },
];

const OFFSETS = [-10, -8, -7, -6, -5, -4, -3, 0, 1, 2, 3, 4, 5, 5.5, 7, 8, 9, 10];
const PREVIEW_ROWS = 100;
const MAX_BYTES = 25 * 1024 * 1024;

const shortTime = (iso: string) => new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

/** MetaTrader saves statements as UTF-16, so check the first bytes. */
async function readText(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const [a, b] = new Uint8Array(buffer.slice(0, 2));
  const encoding = a === 0xff && b === 0xfe ? 'utf-16le' : a === 0xfe && b === 0xff ? 'utf-16be' : 'utf-8';
  return new TextDecoder(encoding).decode(buffer);
}

export default function ImportPage() {
  const { user } = useAuth();
  const { accounts, selectedAccount } = useAccount();
  const [accountId, setAccountId] = useState('');
  const [source, setSource] = useState<Source | null>(null);
  const [clock, setClock] = useState<FileClock>('broker');
  const [mapping, setMapping] = useState<CsvColumnMapping | null>(null);
  const [showMapping, setShowMapping] = useState(false);
  const [left, setLeft] = useState<Set<number>>(new Set());
  const [dragging, setDragging] = useState(false);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [history, setHistory] = useState<ImportRecord[] | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setAccountId(selectedAccount?.id ?? accounts[0]?.id ?? '');
  }, [accounts, selectedAccount]);

  const userId = user?.id;
  const loadHistory = useCallback(async () => {
    if (userId) setHistory(await getImportHistory(userId));
  }, [userId]);
  useEffect(() => { loadHistory(); }, [loadHistory]);

  const parsed: ParseResult | null = useMemo(() => {
    if (!source) return null;
    if (source.kind === 'mt5') return parseMT5Html(source.text, clock);
    return mapping ? parseCsv(source.rows, mapping, clock) : null;
  }, [source, clock, mapping]);

  const trades = parsed?.trades ?? [];
  const chosen = trades.filter((_, i) => !left.has(i));
  const total = chosen.reduce((sum, t) => sum + t.profit_loss, 0);
  const missing = mapping ? REQUIRED_CSV_FIELDS.filter(f => !mapping[f]) : [];

  const reset = () => {
    setSource(null);
    setMapping(null);
    setShowMapping(false);
    setLeft(new Set());
    setResult(null);
    if (input.current) input.current.value = '';
  };

  const openFile = async (file: File | undefined) => {
    if (!file) return;
    if (!/\.(html?|csv|txt)$/i.test(file.name)) {
      toast.error('Choose an .html, .htm or .csv file. From Excel, save the sheet as CSV first.');
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error('This file is over 25 MB. Export a shorter period and import it in parts.');
      return;
    }
    try {
      const text = await readText(file);
      setLeft(new Set());
      setResult(null);
      if (/\.html?$/i.test(file.name)) {
        setClock('broker');
        setMapping(null);
        setSource({ kind: 'mt5', name: file.name, text });
        return;
      }
      const rows = readCsvRows(text);
      const guess = guessCsvMapping(rows[0] ?? []);
      setClock('local');
      setMapping(guess);
      setShowMapping(REQUIRED_CSV_FIELDS.some(f => !guess[f]));
      setSource({ kind: 'csv', name: file.name, rows });
    } catch (error) {
      console.error('Could not read the import file', error);
      toast.error('This file could not be read. Try saving it again.');
    }
  };

  const toggle = (i: number) => setLeft(prev => {
    const next = new Set(prev);
    if (!next.delete(i)) next.add(i);
    return next;
  });

  const runImport = async () => {
    if (!user || !source || !chosen.length) return;
    setImporting(true);
    try {
      const res = await bulkInsertTrades(user.id, chosen, source.kind, source.name, accountId || null);
      setResult(res);
      await loadHistory();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Import failed. Please try again.');
    } finally {
      setImporting(false);
    }
  };

  const removeRecord = async (id: string) => {
    await deleteImportRecord(id);
    setHistory(h => h?.filter(r => r.id !== id) ?? null);
  };

  const dropZone = (
    <div
      onDragOver={e => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={e => { e.preventDefault(); setDragging(false); openFile(e.dataTransfer.files[0]); }}
      className={`panel flex flex-col items-center justify-center !border-2 !border-dashed px-6 py-14 text-center transition-colors duration-150 ${
        dragging ? '!border-brand-600 bg-brand-600/[0.06] dark:!border-brand-400' : ''
      }`}
    >
      <FileUp className="h-7 w-7 text-[var(--fg-subtle)]" strokeWidth={1.5} aria-hidden="true" />
      <p className="mt-4 text-base font-semibold text-[var(--foreground)]">Drop a statement or CSV here</p>
      <p className="mt-1 max-w-sm text-sm leading-relaxed text-[var(--fg-muted)]">
        MT4 and MT5 statements, or a CSV from cTrader, Tradovate, NinjaTrader and other platforms.
      </p>
      <button type="button" onClick={() => input.current?.click()} className="btn-primary mt-5 h-10 py-0">Choose a file</button>
      <input ref={input} type="file" accept=".html,.htm,.csv,.txt" onChange={e => openFile(e.target.files?.[0])} className="hidden" aria-label="Statement or CSV file" />
    </div>
  );

  return (
    <AuthenticatedLayout>
      <PageShell className="max-w-[1120px]">
        <PageHeader
          title="Import trades"
          description="Bring in your history in one go. Trades you already have are skipped, so you can import the same file twice."
        />

        {result && source ? (
          <Panel>
            <div className="py-6 sm:py-8">
              <h2 className="font-sans text-xl font-semibold text-[var(--foreground)]">
                {result.imported ? `${plural(result.imported, 'trade')} added` : result.errors.length ? 'Nothing was added' : 'Nothing new in this file'}
              </h2>
              <p className="mt-1.5 max-w-[60ch] text-sm leading-relaxed text-[var(--fg-muted)]">
                {result.skipped > 0 && `${plural(result.skipped, 'trade was', 'trades were')} already in your journal. `}
                {result.imported > 0 && 'Next, mark the mistakes. That is what turns this list into a cost you can cut.'}
              </p>
              {result.errors.length > 0 && (
                <ul role="alert" className="mt-4 space-y-1 text-sm text-[var(--loss)]">
                  {result.errors.map(e => <li key={e}>{e}</li>)}
                </ul>
              )}
              <div className="mt-6 flex flex-wrap gap-2">
                <Link href="/trades" className="btn-primary h-10 py-0">Review the trades</Link>
                <button type="button" onClick={reset} className="btn-secondary h-10 py-0">Import another file</button>
              </div>
            </div>
          </Panel>
        ) : !source ? (
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
            {dropZone}
            <Panel title="Where to find the file">
              <dl className="space-y-4 text-sm">
                <div>
                  <dt className="font-medium text-[var(--foreground)]">MetaTrader 5</dt>
                  <dd className="mt-0.5 leading-relaxed text-[var(--fg-muted)]">Open History, right-click the list, choose Report, then HTML.</dd>
                </div>
                <div>
                  <dt className="font-medium text-[var(--foreground)]">MetaTrader 4</dt>
                  <dd className="mt-0.5 leading-relaxed text-[var(--fg-muted)]">Open Account History, right-click the list, choose Save as Report.</dd>
                </div>
                <div>
                  <dt className="font-medium text-[var(--foreground)]">Other platforms</dt>
                  <dd className="mt-0.5 leading-relaxed text-[var(--fg-muted)]">Export your closed trades as CSV. We match the columns, and you can correct them.</dd>
                </div>
              </dl>
            </Panel>
          </div>
        ) : (
          <>
            <Panel
              title={source.name}
              action={<button type="button" onClick={reset} className="text-[13px] font-medium text-brand-700 underline-offset-4 hover:underline dark:text-brand-400">Choose another file</button>}
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="import-account" className="mb-1.5 block text-[13px] font-medium text-[var(--foreground)]">Add them to</label>
                  <select id="import-account" value={accountId} onChange={e => setAccountId(e.target.value)} className="input">
                    {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                    <option value="">No account</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="import-clock" className="mb-1.5 block text-[13px] font-medium text-[var(--foreground)]">Times in the file are in</label>
                  <select
                    id="import-clock"
                    value={String(clock)}
                    onChange={e => setClock(e.target.value === 'broker' || e.target.value === 'local' ? e.target.value : Number(e.target.value))}
                    className="input"
                  >
                    <option value="broker">MetaTrader server time (most brokers)</option>
                    <option value="local">My own time zone</option>
                    {OFFSETS.map(o => <option key={o} value={o}>GMT{o >= 0 ? '+' : '-'}{Math.abs(o)}</option>)}
                  </select>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--fg-subtle)]">Check one trade below. If the hour looks wrong, change this.</p>
                </div>
              </div>

              {source.kind === 'csv' && mapping && (
                <div className="mt-5 border-t border-[var(--hairline)] pt-4">
                  <div className="flex items-baseline justify-between gap-4">
                    <p className="text-sm text-[var(--fg-muted)]">
                      {missing.length
                        ? <span className="text-[var(--loss)]">Choose the column for {missing.map(f => FIELDS.find(x => x.field === f)?.label.toLowerCase()).join(', ')}.</span>
                        : 'Columns matched by name.'}
                    </p>
                    {!missing.length && (
                      <button type="button" onClick={() => setShowMapping(v => !v)} aria-expanded={showMapping} className="shrink-0 text-[13px] font-medium text-brand-700 underline-offset-4 hover:underline dark:text-brand-400">
                        {showMapping ? 'Hide columns' : 'Change columns'}
                      </button>
                    )}
                  </div>
                  {(showMapping || missing.length > 0) && (
                    <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
                      {FIELDS.map(({ field, label }) => (
                        <div key={field}>
                          <label htmlFor={`col-${field}`} className="mb-1 block text-[13px] text-[var(--fg-muted)]">{label}</label>
                          <select
                            id={`col-${field}`}
                            value={mapping[field]}
                            onChange={e => { setMapping({ ...mapping, [field]: e.target.value }); setLeft(new Set()); }}
                            className="input"
                          >
                            <option value="">Not in the file</option>
                            {source.rows[0].filter(Boolean).map((h, i) => <option key={`${h}-${i}`} value={h}>{h}</option>)}
                          </select>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {parsed && parsed.errors.length > 0 && (
                <ul role="alert" className="mt-4 space-y-1 border-t border-[var(--hairline)] pt-4 text-sm text-[var(--fg-muted)]">
                  {parsed.errors.map(e => <li key={e}>{e}</li>)}
                </ul>
              )}
            </Panel>

            {trades.length > 0 && (
              <>
                <StatStrip columns={3} label="What will be added">
                  <Stat label="Trades to add" value={chosen.length} hint={left.size ? `${left.size} left out` : undefined} />
                  <Stat label="Winners" value={chosen.filter(t => t.profit_loss > 0).length} />
                  <Stat label="Net result" value={pnl(total)} tone={moneyTone(total)} hint="After costs" className="col-span-2 sm:col-span-1" />
                </StatStrip>

                <Panel flush>
                  <div className="max-h-[520px] overflow-auto">
                    <table className="ledger-table">
                      <thead className="sticky top-0 z-10 bg-[var(--card-bg)]">
                        <tr>
                          <th className="w-0">
                            <input
                              type="checkbox"
                              aria-label="Include all trades"
                              checked={left.size === 0}
                              ref={el => { if (el) el.indeterminate = left.size > 0 && left.size < trades.length; }}
                              onChange={() => setLeft(left.size === 0 ? new Set(trades.map((_, i) => i)) : new Set())}
                              className="h-4 w-4 accent-[var(--primary)]"
                            />
                          </th>
                          <th>Symbol</th>
                          <th className="hidden sm:table-cell">Side</th>
                          <th>Opened</th>
                          <th className="num hidden sm:table-cell">Size</th>
                          <th className="num hidden md:table-cell">Entry</th>
                          <th className="num hidden md:table-cell">Exit</th>
                          <th className="num">Net result</th>
                        </tr>
                      </thead>
                      <tbody>
                        {trades.slice(0, PREVIEW_ROWS).map((t, i) => (
                          <tr key={`${t._key}-${i}`} className={left.has(i) ? 'opacity-50' : undefined}>
                            <td><input type="checkbox" aria-label={`Include ${t.symbol}, ${shortTime(t.entry_time)}`} checked={!left.has(i)} onChange={() => toggle(i)} className="h-4 w-4 accent-[var(--primary)]" /></td>
                            <td className="font-semibold text-[var(--foreground)]">{t.symbol}</td>
                            <td className="hidden sm:table-cell">{t.type}</td>
                            <td className="whitespace-nowrap tabular-nums">{shortTime(t.entry_time)}</td>
                            <td className="num hidden sm:table-cell">{t.lots || '–'}</td>
                            <td className="num hidden md:table-cell">{t.entry_price || '–'}</td>
                            <td className="num hidden md:table-cell">{t.exit_price || '–'}</td>
                            <td className={`num font-semibold ${moneyTone(t.profit_loss)}`}>{pnl(t.profit_loss)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {trades.length > PREVIEW_ROWS && (
                    <p className="border-t border-[var(--hairline)] px-5 py-3 text-[13px] text-[var(--fg-subtle)]">
                      Showing the first {PREVIEW_ROWS}. All {trades.length.toLocaleString('en-US')} are included.
                    </p>
                  )}
                </Panel>

                <div className="sticky bottom-0 -mx-4 flex justify-end gap-2 border-t border-[var(--card-border)] bg-[var(--background)] px-4 py-3 sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0">
                  <button type="button" onClick={reset} disabled={importing} className="btn-ghost h-10 py-0">Cancel</button>
                  <button type="button" onClick={runImport} disabled={importing || !chosen.length} className="btn-primary h-10 py-0">
                    {importing ? 'Importing…' : `Import ${plural(chosen.length, 'trade')}`}
                  </button>
                </div>
              </>
            )}
          </>
        )}

        {history && history.length > 0 && !source && (
          <Panel title="Earlier imports" flush>
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>File</th>
                  <th className="hidden sm:table-cell">Date</th>
                  <th className="num">Added</th>
                  <th className="num hidden sm:table-cell">Already there</th>
                  <th><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {history.map(h => (
                  <tr key={h.id}>
                    <td className="w-full max-w-0 truncate font-medium text-[var(--foreground)]">{h.file_name}</td>
                    <td className="hidden whitespace-nowrap sm:table-cell">{new Date(h.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</td>
                    <td className="num">{h.trades_imported}</td>
                    <td className="num hidden sm:table-cell">{h.duplicates_skipped}</td>
                    <td className="w-0">
                      <button type="button" onClick={() => removeRecord(h.id)} aria-label={`Remove ${h.file_name} from this list. Its trades stay.`} title="Remove from this list. Its trades stay." className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--fg-subtle)] hover:bg-[var(--surface-3)] hover:text-[var(--foreground)]">
                        <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        )}
      </PageShell>
    </AuthenticatedLayout>
  );
}
