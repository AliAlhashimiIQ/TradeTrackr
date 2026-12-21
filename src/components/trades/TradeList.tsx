'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Menu, MenuButton, MenuItem, MenuItems } from '@headlessui/react';
import { ArrowDown, ArrowUp, MoreHorizontal, NotebookPen } from 'lucide-react';
import ChipPicker from '@/components/trades/ChipPicker';
import { money, moneyTone, pnl, price } from '@/lib/format';
import { tradePips, tradeR, tradeSize, type Sort, type SortKey } from '@/lib/tradeFilters';
import { heldFor } from '@/lib/tradeResult';
import { REVIEW_REASONS, type ReviewReason } from '@/lib/tradeReview';
import { moodLabel } from '@/lib/tradeVocab';
import type { Trade } from '@/lib/types';

export type ColumnId = 'side' | 'size' | 'entry' | 'exit' | 'held' | 'pips' | 'r' | 'setup' | 'mistakes' | 'mood' | 'tags' | 'costs' | 'account';

export const COLUMNS: { id: ColumnId; label: string; on: boolean }[] = [
  { id: 'side', label: 'Side', on: true },
  { id: 'size', label: 'Size', on: true },
  { id: 'entry', label: 'Entry', on: true },
  { id: 'exit', label: 'Exit', on: true },
  { id: 'held', label: 'Held', on: false },
  { id: 'pips', label: 'Pips', on: false },
  { id: 'r', label: 'R', on: false },
  { id: 'setup', label: 'Setup', on: true },
  { id: 'mistakes', label: 'Mistakes', on: true },
  { id: 'mood', label: 'Mood', on: false },
  { id: 'tags', label: 'Tags', on: false },
  { id: 'costs', label: 'Costs', on: false },
  { id: 'account', label: 'Account', on: false },
];

const NUMERIC = new Set<ColumnId>(['size', 'entry', 'exit', 'held', 'pips', 'r', 'costs']);
const SORTABLE: Partial<Record<ColumnId, SortKey>> = { size: 'size', held: 'held', pips: 'pips', r: 'r' };

const signed = (n: number | null, digits: number) => (n === null ? '—' : `${n > 0 ? '+' : ''}${n.toLocaleString('en-US', { maximumFractionDigits: digits })}`);

function opened(trade: Trade) {
  const d = new Date(trade.entry_time);
  const thisYear = d.getFullYear() === new Date().getFullYear();
  return {
    day: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(thisYear ? {} : { year: 'numeric' }) }),
    time: d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
  };
}

interface TradeListProps {
  trades: Trade[];
  columns: ColumnId[];
  sort: Sort;
  onSort: (key: SortKey) => void;
  selected: Set<string>;
  onSelect: (ids: string[], on: boolean) => void;
  reasons: Map<string, ReviewReason>;
  accountNames: Record<string, string>;
  setupOptions: string[];
  mistakeOptions: string[];
  onChange: (trade: Trade, changes: Partial<Trade>) => void;
  onShare: (trade: Trade) => void;
  onDelete: (trade: Trade) => void;
}

export default function TradeList({ trades, columns, sort, onSort, selected, onSelect, reasons, accountNames, setupOptions, mistakeOptions, onChange, onShare, onDelete }: TradeListProps) {
  const router = useRouter();
  const allSelected = trades.length > 0 && trades.every((t) => selected.has(t.id));
  const shown = COLUMNS.filter((c) => columns.includes(c.id));

  const sortHeader = (key: SortKey, label: string, numeric = false) => {
    const active = sort.key === key;
    const Arrow = sort.descending ? ArrowDown : ArrowUp;
    return (
      <th key={key} scope="col" className={numeric ? 'num' : ''} aria-sort={active ? (sort.descending ? 'descending' : 'ascending') : 'none'}>
        <button type="button" onClick={() => onSort(key)} className={`inline-flex items-center gap-1 font-medium hover:text-[var(--foreground)] ${active ? 'text-[var(--foreground)]' : ''}`}>
          {label}
          {active && <Arrow className="h-3 w-3" aria-hidden="true" />}
        </button>
      </th>
    );
  };

  const cell = (trade: Trade, id: ColumnId): React.ReactNode => {
    switch (id) {
      case 'side': return trade.type;
      case 'size': return tradeSize(trade) ?? '—';
      case 'entry': return price(trade.symbol, trade.entry_price);
      case 'exit': return price(trade.symbol, trade.exit_price);
      case 'held': return heldFor(trade.entry_time, trade.exit_time) || '—';
      case 'pips': return signed(tradePips(trade), 1);
      case 'r': return signed(tradeR(trade), 2);
      case 'setup': return <ChipPicker variant="cell" noun="setup" single placeholder="Add" value={trade.strategy ? [trade.strategy] : []} options={setupOptions} onChange={([name]) => onChange(trade, { strategy: name ?? null })} />;
      case 'mistakes': return <ChipPicker variant="cell" noun="mistake" tone="loss" placeholder="Add" value={trade.mistakes || []} options={mistakeOptions} onChange={(mistakes) => onChange(trade, { mistakes })} />;
      case 'mood': return moodLabel(trade.emotional_state) || '—';
      case 'tags': return <span className="block max-w-[180px] truncate" title={(trade.tags || []).join(', ')}>{(trade.tags || []).join(', ') || '—'}</span>;
      case 'costs': return trade.commission || trade.swap ? money(-Math.abs(trade.commission || 0) + (trade.swap || 0)) : '—';
      case 'account': return <span className="block max-w-[140px] truncate">{(trade.account_id && accountNames[trade.account_id]) || '—'}</span>;
    }
  };

  const rowMenu = (trade: Trade) => {
    const item = 'block w-full rounded-md px-2.5 py-1.5 text-left text-sm text-[var(--foreground)] data-[focus]:bg-[var(--hover-bg)]';
    return (
      <Menu>
        <MenuButton onClick={(e) => e.stopPropagation()} aria-label={`More for ${trade.symbol}`} className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--fg-subtle)] hover:bg-[var(--surface-3)] hover:text-[var(--foreground)]">
          <MoreHorizontal className="h-4 w-4" />
        </MenuButton>
        <MenuItems anchor={{ to: 'bottom end', gap: 4, padding: 8 }} onClick={(e) => e.stopPropagation()} className="z-50 w-40 rounded-lg border border-[var(--card-border)] bg-[var(--card-bg)] p-1 shadow-xl focus:outline-none">
          <MenuItem><Link href={`/trades/${trade.id}`} className={item}>Open</Link></MenuItem>
          <MenuItem><Link href={`/trades/${trade.id}/edit`} className={item}>Edit</Link></MenuItem>
          <MenuItem><button type="button" onClick={() => onShare(trade)} className={item}>Share</button></MenuItem>
          <MenuItem><button type="button" onClick={() => onDelete(trade)} className={`${item} !text-[var(--loss)]`}>Delete</button></MenuItem>
        </MenuItems>
      </Menu>
    );
  };

  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="ledger-table">
          <thead>
            <tr>
              <th scope="col" className="w-10">
                <input type="checkbox" aria-label="Select this page" checked={allSelected} onChange={(e) => onSelect(trades.map((t) => t.id), e.target.checked)} className="block h-4 w-4 accent-brand-600" />
              </th>
              {sortHeader('symbol', 'Symbol')}
              {sortHeader('opened', 'Opened')}
              {shown.map((c) => {
                const key = SORTABLE[c.id];
                return key ? sortHeader(key, c.label, true) : <th key={c.id} scope="col" className={NUMERIC.has(c.id) ? 'num' : ''}>{c.label}</th>;
              })}
              {sortHeader('result', 'Net result', true)}
              <th scope="col" className="w-10"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {trades.map((trade) => {
              const at = opened(trade);
              const reason = reasons.get(trade.id);
              return (
                <tr key={trade.id} data-href onClick={() => router.push(`/trades/${trade.id}`)} className={selected.has(trade.id) ? 'bg-[var(--hover-bg)]' : ''}>
                  <td onClick={(e) => e.stopPropagation()}>
                    <input type="checkbox" aria-label={`Select ${trade.symbol}, ${at.day}`} checked={selected.has(trade.id)} onChange={(e) => onSelect([trade.id], e.target.checked)} className="block h-4 w-4 accent-brand-600" />
                  </td>
                  <td className="whitespace-nowrap">
                    <Link href={`/trades/${trade.id}`} onClick={(e) => e.stopPropagation()} className="font-semibold text-[var(--foreground)]">{trade.symbol}</Link>
                    {reason && <NotebookPen className="ml-1.5 inline h-3.5 w-3.5 text-[var(--fg-subtle)]" role="img" aria-label={REVIEW_REASONS[reason]}><title>{REVIEW_REASONS[reason]}</title></NotebookPen>}
                  </td>
                  <td className="whitespace-nowrap tabular-nums">{at.day}<span className="ml-2 text-[var(--fg-subtle)]">{at.time}</span></td>
                  {shown.map((c) => (
                    <td key={c.id} className={NUMERIC.has(c.id) ? 'num' : c.id === 'setup' || c.id === 'mistakes' ? 'max-w-[170px]' : ''}>{cell(trade, c.id)}</td>
                  ))}
                  <td className={`num font-semibold ${moneyTone(trade.profit_loss)}`}>{pnl(trade.profit_loss)}</td>
                  <td className="!py-1.5">{rowMenu(trade)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <ul className="md:hidden">
        {trades.map((trade) => {
          const at = opened(trade);
          const marks = trade.mistakes || [];
          return (
            <li key={trade.id} className="border-t border-[var(--hairline)] first:border-t-0">
              <Link href={`/trades/${trade.id}`} className="flex items-start justify-between gap-4 px-4 py-3 active:bg-[var(--hover-bg)]">
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-[var(--foreground)]">{trade.symbol} <span className="font-normal text-[var(--fg-muted)]">{trade.type.toLowerCase()}</span></span>
                  <span className="mt-0.5 block truncate text-[13px] text-[var(--fg-subtle)]">{at.day}, {at.time}{trade.strategy ? `, ${trade.strategy}` : ''}</span>
                  {marks.length > 0 && <span className="mt-0.5 block truncate text-[13px] text-[var(--loss)]">{marks.join(', ')}</span>}
                </span>
                <span className={`shrink-0 text-[15px] font-semibold tabular-nums ${moneyTone(trade.profit_loss)}`}>{pnl(trade.profit_loss)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
