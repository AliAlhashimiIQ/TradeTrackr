'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { Dialog } from '@/components/ui/Dialog';
import { FormRow } from '@/components/ui/FormRow';
import { Panel } from '@/components/ui/Page';
import { useAuth } from '@/hooks/useAuth';
import { localDay } from '@/lib/format';
import { supabase } from '@/lib/supabaseClient';

async function authHeader(): Promise<Record<string, string>> {
  const { data: { session } } = await supabase.auth.getSession();
  return session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {};
}

async function failure(res: Response, fallback: string): Promise<Error> {
  const body: { error?: string } = await res.json().catch(() => ({}));
  return new Error(body.error || fallback);
}

export default function DataPanel() {
  const { signOut } = useAuth();
  const router = useRouter();
  const [exporting, setExporting] = useState(false);
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [deleting, setDeleting] = useState(false);

  const download = async () => {
    setExporting(true);
    try {
      const res = await fetch('/api/account/export', { headers: await authHeader() });
      if (!res.ok) throw await failure(res, 'Export failed. Please try again.');
      const url = URL.createObjectURL(await res.blob());
      const link = document.createElement('a');
      link.href = url;
      link.download = `tradetrackr-export-${localDay(new Date())}.json`;
      link.click();
      URL.revokeObjectURL(url);
      toast.success('Export downloaded');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Export failed. Please try again.');
    } finally {
      setExporting(false);
    }
  };

  const remove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (typed !== 'DELETE') return;
    setDeleting(true);
    try {
      const res = await fetch('/api/account', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', ...(await authHeader()) },
        body: JSON.stringify({ confirm: 'DELETE' }),
      });
      if (!res.ok) throw await failure(res, 'Could not delete your account. Please try again.');
      toast.success('Your account and data are deleted.');
      await signOut().catch(() => undefined);
      router.push('/');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not delete your account.');
      setDeleting(false);
    }
  };

  return (
    <Panel title="Your data">
      <FormRow label="Export" hint="Trades, notes, tags, setups, accounts, backtests and settings in one JSON file. Broker passwords are left out. Free on every plan.">
        <button type="button" onClick={download} disabled={exporting} className="btn-secondary">{exporting ? 'Preparing…' : 'Download everything'}</button>
      </FormRow>
      <FormRow label="Delete account" hint="Cancels any subscription straight away and deletes your trades, notes, screenshots and login for good.">
        <button type="button" onClick={() => { setTyped(''); setOpen(true); }} className="btn-danger">Delete my account</button>
      </FormRow>
      <Dialog
        open={open}
        onClose={() => !deleting && setOpen(false)}
        title="Delete your account?"
        description="This can't be undone, and we can't get your trades back. Download an export first if you may want them later."
        footer={
          <>
            <button type="button" onClick={() => setOpen(false)} disabled={deleting} className="btn-secondary h-9 py-0">Keep my account</button>
            <button type="submit" form="delete-account" disabled={typed !== 'DELETE' || deleting} className="btn-danger-solid h-9 py-0">{deleting ? 'Deleting…' : 'Delete for good'}</button>
          </>
        }
      >
        <form id="delete-account" onSubmit={remove}>
          <label htmlFor="delete-confirm" className="mb-1.5 block text-sm text-[var(--foreground)]">Type <span className="font-semibold">DELETE</span> to confirm</label>
          <input id="delete-confirm" value={typed} onChange={e => setTyped(e.target.value)} autoComplete="off" className="input" />
        </form>
      </Dialog>
    </Panel>
  );
}
