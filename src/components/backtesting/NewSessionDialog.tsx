'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { Dialog } from '@/components/ui/Dialog';
import { useAuth } from '@/hooks/useAuth';
import { TIMEFRAMES, type Timeframe } from '@/hooks/useReplay';
import { useSetups } from '@/hooks/useSetups';
import { localDay } from '@/lib/format';
import { unsupportedReason } from '@/lib/replayEngine';
import { createBacktestSession } from '@/lib/services/backtestService';

const MARKETS = ['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'USDCAD', 'XAUUSD', 'US30', 'NAS100', 'SPX500', 'BTCUSD', 'ETHUSD'];
const OTHER = 'other';
const DAY = 86_400_000;
const label = 'mb-1.5 block text-[13px] font-medium text-[var(--foreground)]';

export default function NewSessionDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { user } = useAuth();
  const { setups } = useSetups();
  const [market, setMarket] = useState('EURUSD');
  const [custom, setCustom] = useState('');
  const [start, setStart] = useState('');
  const [timeframe, setTimeframe] = useState<Timeframe>('15m');
  const [balance, setBalance] = useState('10000');
  const [setup, setSetup] = useState('');
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    // About a month back, on a Monday: most markets are closed at the weekend.
    const date = new Date(Date.now() - 30 * DAY);
    date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
    setStart(localDay(date));
  }, [open]);

  const symbol = (market === OTHER ? custom : market).trim().toUpperCase();
  const problem = symbol ? unsupportedReason(symbol) : null;
  const month = start ? new Date(`${start}T00:00:00`).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : '';
  const suggestedName = [symbol, setup || month].filter(Boolean).join(' ');

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !symbol || problem) return;
    setSaving(true);
    try {
      const session = await createBacktestSession(user.id, {
        name: name.trim() || suggestedName,
        symbol,
        timeframe,
        strategy: setup || null,
        initial_balance: Number(balance),
        start_date: `${start}T00:00:00Z`,
      });
      router.push(`/backtesting/${session.id}`);
    } catch (error) {
      console.error('Backtesting: could not create a session', error);
      toast.error('Could not start the session. Please try again.');
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={() => !saving && onClose()}
      title="New replay session"
      description="Pick a day in the past. The chart starts there, and you decide without knowing what comes next."
      footer={
        <>
          <button type="button" onClick={onClose} disabled={saving} className="btn-secondary h-9 py-0">Cancel</button>
          <button type="submit" form="new-session" disabled={saving || !symbol || Boolean(problem)} className="btn-primary h-9 py-0">{saving ? 'Starting…' : 'Start replay'}</button>
        </>
      }
    >
      <form id="new-session" onSubmit={create} className="space-y-4">
        <div>
          <label htmlFor="session-market" className={label}>Market</label>
          <select id="session-market" value={market} onChange={e => setMarket(e.target.value)} className="input">
            {MARKETS.map(m => <option key={m} value={m}>{m}</option>)}
            <option value={OTHER}>Another market</option>
          </select>
          {market === OTHER && (
            <input value={custom} onChange={e => setCustom(e.target.value)} aria-label="Symbol" placeholder="Symbol, e.g. NZDUSD or AAPL" autoFocus required maxLength={20} className="input mt-2 uppercase placeholder:normal-case" />
          )}
          {problem && <p role="alert" className="mt-1.5 text-[13px] text-[var(--loss)]">{problem}</p>}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="session-start" className={label}>Start on</label>
            <input id="session-start" type="date" required value={start} max={localDay(new Date(Date.now() - 2 * DAY))} onChange={e => setStart(e.target.value)} className="input" />
          </div>
          <div>
            <label htmlFor="session-length" className={label}>Candle length</label>
            <select id="session-length" value={timeframe} onChange={e => setTimeframe(e.target.value as Timeframe)} className="input">
              {(Object.keys(TIMEFRAMES) as Timeframe[]).map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="session-balance" className={label}>Starting balance</label>
            <div className="relative">
              <span aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-[var(--fg-subtle)]">$</span>
              <input id="session-balance" type="number" min="1" step="any" required value={balance} onChange={e => setBalance(e.target.value)} className="input pl-7 tabular-nums" />
            </div>
          </div>
          <div>
            <label htmlFor="session-setup" className={label}>Setup to test</label>
            <select id="session-setup" value={setup} onChange={e => setSetup(e.target.value)} className="input">
              <option value="">None</option>
              {setups.map(s => <option key={s.id} value={s.name}>{s.name}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="session-name" className={label}>Name</label>
          <input id="session-name" value={name} onChange={e => setName(e.target.value)} placeholder={suggestedName} maxLength={80} className="input" />
        </div>
      </form>
    </Dialog>
  );
}
