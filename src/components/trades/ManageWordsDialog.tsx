'use client';

import React, { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Pencil, Trash2 } from 'lucide-react';
import { Dialog } from '@/components/ui/Dialog';
import { EmptyNote, Segmented } from '@/components/ui/Page';
import { useAuth } from '@/hooks/useAuth';
import { useTradeActions } from '@/hooks/useTradeActions';
import { plural } from '@/lib/format';
import { deleteTag, getUserTags, updateTag } from '@/lib/tradingApi';
import { byUse } from '@/lib/tradeVocab';
import type { Trade } from '@/lib/types';

type Kind = 'mistakes' | 'tags';

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Rename or remove a word everywhere it was used, e.g. to merge "fomo" into "FOMO Entry". */
export default function ManageWordsDialog({ open, onClose, trades }: { open: boolean; onClose: () => void; trades: Trade[] }) {
  const { user } = useAuth();
  const { saveTrades, refresh } = useTradeActions();
  const [kind, setKind] = useState<Kind>('mistakes');
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [removing, setRemoving] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const words = useMemo(() => byUse(trades.flatMap((t) => t[kind] || [])), [trades, kind]);

  const apply = async (word: string, next: string | null) => {
    setBusy(true);
    try {
      const exists = next !== null && words.some((w) => same(w.name, next) && !same(w.name, word));
      if (kind === 'tags' && user && !exists) {
        // A tag is one row shared by its trades, so changing the row changes them all.
        const rows = ((await getUserTags(user.id)) as { id: string; name: string }[]).filter((row) => same(row.name, word));
        const done = await Promise.all(rows.map((row) => (next === null ? deleteTag(row.id) : updateTag(row.id, { name: next }))));
        if (!done.length || done.includes(false)) throw new Error('Tag was not changed');
        await refresh();
      } else {
        const affected = trades.filter((t) => (t[kind] || []).some((w) => same(w, word)));
        const replace = (list: string[]) => {
          const swapped = list.flatMap((w) => (same(w, word) ? (next ? [next] : []) : [w]));
          return swapped.filter((w, i) => swapped.findIndex((other) => same(other, w)) === i);
        };
        if (!(await saveTrades(affected, (t) => ({ [kind]: replace(t[kind] || []) })))) return;
      }
      toast.success(next === null ? `“${word}” removed` : `Renamed to “${next}”`);
      setEditing(null);
      setRemoving(null);
    } catch (error) {
      console.error('Could not change word:', error);
      toast.error('Could not save the change. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const icon = 'flex h-8 w-8 items-center justify-center rounded-md text-[var(--fg-subtle)] hover:bg-[var(--hover-bg)] hover:text-[var(--foreground)]';

  return (
    <Dialog open={open} onClose={onClose} title="Mistakes and tags" description="Rename or remove a word on every trade that uses it. Give two words the same name to merge them.">
      <Segmented label="Show" value={kind} onChange={(value) => { setKind(value); setEditing(null); setRemoving(null); }} options={[{ value: 'mistakes', label: 'Mistakes' }, { value: 'tags', label: 'Tags' }]} />
      {words.length === 0 ? <EmptyNote>No {kind} on your trades yet.</EmptyNote> : (
        <ul className="-mx-2 mt-3 max-h-[46vh] overflow-y-auto">
          {words.map((word) => (
            <li key={word.name} className="flex min-h-[44px] items-center gap-2 border-t border-[var(--hairline)] px-2 first:border-t-0">
              {editing === word.name ? (
                <form className="flex w-full gap-2 py-1" onSubmit={(e) => { e.preventDefault(); if (name.trim() && name.trim() !== word.name) void apply(word.name, name.trim()); else setEditing(null); }}>
                  <input autoFocus aria-label="New name" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} className="input h-9 py-0" />
                  <button type="submit" disabled={busy} className="btn-primary h-9 shrink-0 py-0">{busy ? 'Saving…' : 'Save'}</button>
                </form>
              ) : removing === word.name ? (
                <>
                  <span className="min-w-0 flex-1 truncate text-sm text-[var(--foreground)]">Remove from {plural(word.count, 'trade')}?</span>
                  <button type="button" onClick={() => setRemoving(null)} className="btn-ghost h-8 px-2.5 py-0 text-[13px]">Keep</button>
                  <button type="button" disabled={busy} onClick={() => void apply(word.name, null)} className="btn-danger-solid h-8 px-2.5 py-0 text-[13px]">Remove</button>
                </>
              ) : (
                <>
                  <span className="min-w-0 flex-1 truncate text-sm text-[var(--foreground)]">{word.name}</span>
                  <span className="shrink-0 text-[13px] tabular-nums text-[var(--fg-subtle)]">{plural(word.count, 'trade')}</span>
                  <button type="button" aria-label={`Rename ${word.name}`} onClick={() => { setEditing(word.name); setName(word.name); }} className={icon}><Pencil className="h-3.5 w-3.5" /></button>
                  <button type="button" aria-label={`Remove ${word.name}`} onClick={() => setRemoving(word.name)} className={icon}><Trash2 className="h-3.5 w-3.5" /></button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}
