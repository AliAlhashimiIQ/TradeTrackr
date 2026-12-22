'use client';

import React, { useEffect, useId, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { Dialog } from '@/components/ui/Dialog';
import { usePlan } from '@/hooks/usePlan';
import { ACCOUNT_TYPES, normalizeAccount } from '@/lib/accounts';
import { addTradingAccount, updateTradingAccount } from '@/lib/tradingApi';
import type { TradingAccount } from '@/lib/types';

const SERVERS = [
  'FTMO-Server', 'FTMO-Server2', 'FTMO-Server3', 'E8Funding-Server', 'FundedNext-Server', 'FundingPips-Server',
  'The5ers-Server', 'FinotiveMarkets-Server',
];

type Mode = 'MANUAL' | 'API';

interface FormState {
  name: string;
  type: TradingAccount['type'];
  platform: string;
  startingBalance: string;
  number: string;
  server: string;
  password: string;
}

const EMPTY: FormState = { name: '', type: 'LIVE', platform: 'MT5', startingBalance: '', number: '', server: '', password: '' };

function Field({ label, hint, children }: { label: string; hint?: React.ReactNode; children: (id: string) => React.ReactNode }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-medium text-[var(--foreground)]">{label}</label>
      {children(id)}
      {hint && <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--fg-subtle)]">{hint}</p>}
    </div>
  );
}

/** Adds an account, or edits the one given. */
export default function AccountDialog({ open, account, syncAvailable, onClose, onSaved }: {
  open: boolean;
  account?: TradingAccount | null;
  syncAvailable: boolean;
  onClose: () => void;
  /** `created` is false after an edit. */
  onSaved: (account: TradingAccount, created: boolean) => void;
}) {
  const { can } = usePlan();
  const [mode, setMode] = useState<Mode>('MANUAL');
  const [form, setForm] = useState<FormState>(EMPTY);
  const [saving, setSaving] = useState(false);
  const canSync = syncAvailable && can('brokerSync');

  useEffect(() => {
    if (!open) return;
    if (account) {
      const { type, synced } = normalizeAccount(account);
      setMode(synced ? 'API' : 'MANUAL');
      setForm({
        name: account.name,
        type,
        platform: account.platform || 'MT5',
        startingBalance: account.initial_balance ? String(account.initial_balance) : '',
        number: account.account_number ?? '',
        server: account.server_name ?? '',
        password: '',
      });
    } else {
      setMode('MANUAL');
      setForm(EMPTY);
    }
  }, [open, account]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm(f => ({ ...f, [key]: value }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = form.name.trim() || (mode === 'API' && form.server ? `${form.server.split('-')[0]} ${form.number}` : '');
    if (!name) {
      toast.error('Give the account a name.');
      return;
    }
    setSaving(true);
    try {
      const fields = {
        name,
        type: form.type,
        platform: form.platform,
        initial_balance: form.startingBalance ? Number(form.startingBalance) : null,
        ...(mode === 'API' ? { account_number: form.number.trim(), server_name: form.server.trim() } : {}),
        ...(form.password ? { password: form.password } : {}),
      };
      const saved = account
        ? await updateTradingAccount(account.id, fields)
        : await addTradingAccount({ ...fields, connection_type: mode });
      onSaved(saved, !account);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save the account.');
    } finally {
      setSaving(false);
    }
  };

  const choice = (value: Mode, title: string, text: React.ReactNode, disabled = false) => (
    <label className={`flex gap-3 rounded-lg border p-3 ${
      mode === value ? 'border-brand-600 bg-brand-600/[0.06] dark:border-brand-400' : 'border-[var(--card-border)]'
    } ${disabled ? '' : 'cursor-pointer hover:bg-[var(--hover-bg)]'}`}
    >
      <input
        type="radio"
        name="account-mode"
        checked={mode === value}
        disabled={disabled}
        onChange={() => setMode(value)}
        className="mt-0.5 h-4 w-4 accent-[var(--primary)]"
      />
      <span>
        <span className={`block text-sm font-medium ${disabled ? 'text-[var(--fg-muted)]' : 'text-[var(--foreground)]'}`}>{title}</span>
        <span className="mt-0.5 block text-[13px] leading-relaxed text-[var(--fg-subtle)]">{text}</span>
      </span>
    </label>
  );

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={account ? 'Edit account' : 'Add an account'}
      footer={
        <>
          <button type="button" onClick={onClose} disabled={saving} className="btn-secondary h-9 py-0">Cancel</button>
          <button type="submit" form="account-form" disabled={saving} className="btn-primary h-9 py-0">
            {saving ? 'Saving…' : account ? 'Save changes' : mode === 'API' ? 'Connect account' : 'Add account'}
          </button>
        </>
      }
    >
      <form id="account-form" onSubmit={save} className="space-y-4">
        {!account && (
          <fieldset className="space-y-2">
            <legend className="sr-only">How trades get in</legend>
            {choice('MANUAL', 'Type or import trades', 'Log trades yourself, or upload a statement when you want to.')}
            {choice(
              'API',
              'Sync with MetaTrader',
              !syncAvailable
                ? 'Not available on this server yet.'
                : !can('brokerSync')
                ? <>Part of the Pro plan. <Link href="/settings?tab=billing" className="font-medium text-brand-700 underline-offset-4 hover:underline dark:text-brand-400">See plans</Link></>
                : 'New trades come in from MT4 or MT5 when you press sync.',
              !canSync
            )}
          </fieldset>
        )}

        <Field label="Name">
          {id => <input id={id} value={form.name} onChange={e => set('name', e.target.value)} className="input" placeholder="FTMO 100K" maxLength={120} autoComplete="off" />}
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Kind">
            {id => (
              <select id={id} value={form.type} onChange={e => set('type', e.target.value as FormState['type'])} className="input">
                {ACCOUNT_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            )}
          </Field>
          <Field label="Platform">
            {id => (
              <select id={id} value={form.platform} onChange={e => set('platform', e.target.value)} className="input">
                {(mode === 'API' ? ['MT5', 'MT4'] : ['MT5', 'MT4', 'cTrader', 'DXtrade', 'TradeLocker', 'NinjaTrader', 'TradingView', 'Other']).map(p => <option key={p}>{p}</option>)}
              </select>
            )}
          </Field>
        </div>

        <Field label="Starting balance" hint="What the account held before the first trade you log here. Your growth and drawdown are measured from it.">
          {id => (
            <div className="relative">
              <span aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-[var(--fg-subtle)]">$</span>
              <input id={id} type="number" min="0" step="any" inputMode="decimal" value={form.startingBalance} onChange={e => set('startingBalance', e.target.value)} className="input pl-7 tabular-nums" />
            </div>
          )}
        </Field>

        {mode === 'API' && (
          <>
            <Field label="Server">
              {id => (
                <>
                  <input id={id} list={`${id}-servers`} required value={form.server} onChange={e => set('server', e.target.value)} className="input" placeholder="FTMO-Server3" autoComplete="off" spellCheck={false} />
                  <datalist id={`${id}-servers`}>{SERVERS.map(s => <option key={s} value={s} />)}</datalist>
                </>
              )}
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Login number">
                {id => <input id={id} required inputMode="numeric" value={form.number} onChange={e => set('number', e.target.value)} className="input tabular-nums" autoComplete="off" />}
              </Field>
              <Field label={account ? 'New password' : 'Investor password'}>
                {id => <input id={id} type="password" required={!account} value={form.password} onChange={e => set('password', e.target.value)} className="input" autoComplete="new-password" placeholder={account ? 'Leave empty to keep' : undefined} />}
              </Field>
            </div>
            <p className="text-[13px] leading-relaxed text-[var(--fg-muted)]">
              Use the investor password. It can read your trades but can&apos;t place or close any. We store it encrypted.
            </p>
          </>
        )}
      </form>
    </Dialog>
  );
}
