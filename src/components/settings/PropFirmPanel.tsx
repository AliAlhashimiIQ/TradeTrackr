'use client';

import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { FormRow } from '@/components/ui/FormRow';
import { Panel } from '@/components/ui/Page';
import { useAuth } from '@/hooks/useAuth';
import { localDay, money } from '@/lib/format';
import { loadProfileSettings, saveProfileSettings } from '@/lib/profileSettings';
import { PROP_FIRMS } from '@/lib/propFirms';

export default function PropFirmPanel() {
  const { user } = useAuth();
  const [firmId, setFirmId] = useState('');
  const [tierName, setTierName] = useState('');
  const [startDate, setStartDate] = useState(() => localDay(new Date()));
  const [balance, setBalance] = useState('');
  const [tracking, setTracking] = useState(false);
  const [busy, setBusy] = useState(false);

  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    let active = true;
    loadProfileSettings(userId).then(s => {
      if (!active || !s.propFirmId) return;
      setFirmId(s.propFirmId);
      setTierName(s.propFirmTier ?? '');
      if (s.challengeStartDate) setStartDate(s.challengeStartDate.slice(0, 10));
      if (s.challengeStartBalance) setBalance(String(s.challengeStartBalance));
      setTracking(true);
    }).catch(() => toast.error('Could not load your challenge.'));
    return () => { active = false; };
  }, [userId]);

  const firm = PROP_FIRMS.find(f => f.id === firmId);
  const tier = firm?.tiers.find(t => t.tierName === tierName);

  const chooseTier = (nextFirm: string, name: string) => {
    const next = PROP_FIRMS.find(f => f.id === nextFirm)?.tiers.find(t => t.tierName === name);
    setTierName(name);
    if (next) setBalance(String(next.accountSize));
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !firm || !tier) return;
    setBusy(true);
    try {
      await saveProfileSettings(user.id, user.email ?? '', {
        propFirmId: firm.id,
        propFirmTier: tier.tierName,
        challengeStartDate: startDate,
        challengeStartBalance: Number(balance) || tier.accountSize,
      });
      setTracking(true);
      toast.success('Challenge saved');
    } catch {
      toast.error('Could not save. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const stop = async () => {
    if (!user) return;
    setBusy(true);
    try {
      await saveProfileSettings(user.id, user.email ?? '', { propFirmId: null, propFirmTier: null, challengeStartDate: null, challengeStartBalance: null });
      setFirmId('');
      setTierName('');
      setBalance('');
      setTracking(false);
      toast.success('Challenge removed');
    } catch {
      toast.error('Could not save. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const size = Number(balance) || tier?.accountSize || 0;
  const rules = tier ? [
    ['Profit target', `${tier.profitTargetPercent}%`, money(size * tier.profitTargetPercent / 100, { decimals: 0 })],
    ['Most you can lose in a day', tier.maxDailyLossPercent ? `${tier.maxDailyLossPercent}%` : 'No limit', tier.maxDailyLossPercent ? money(size * tier.maxDailyLossPercent / 100, { decimals: 0 }) : ''],
    [tier.trailingDrawdown ? 'Most you can lose from your highest balance' : 'Most you can lose in total', `${tier.maxTotalLossPercent}%`, money(size * tier.maxTotalLossPercent / 100, { decimals: 0 })],
    ['Minimum trading days', tier.minTradingDays ? String(tier.minTradingDays) : 'None', ''],
  ] : [];

  return (
    <Panel title="Prop firm challenge" description="The dashboard then shows how much of each limit is left.">
      <form onSubmit={save}>
        <FormRow label="Firm" htmlFor="prop-firm">
          <select
            id="prop-firm"
            value={firmId}
            onChange={e => { setFirmId(e.target.value); chooseTier(e.target.value, PROP_FIRMS.find(f => f.id === e.target.value)?.tiers[0].tierName ?? ''); }}
            className="input"
          >
            <option value="" disabled>Choose a firm</option>
            {PROP_FIRMS.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
        </FormRow>
        {firm && (
          <>
            <FormRow label="Account" htmlFor="prop-tier">
              <select id="prop-tier" value={tierName} onChange={e => chooseTier(firm.id, e.target.value)} className="input">
                {firm.tiers.map(t => <option key={t.tierName} value={t.tierName}>{t.tierName}</option>)}
              </select>
            </FormRow>
            <FormRow label="Started on" htmlFor="prop-start" hint="Only trades from this day on count.">
              <input id="prop-start" type="date" required value={startDate} onChange={e => setStartDate(e.target.value)} className="input" />
            </FormRow>
            <FormRow label="Starting balance" htmlFor="prop-balance">
              <div className="relative">
                <span aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-[var(--fg-subtle)]">$</span>
                <input id="prop-balance" type="number" min="1" step="any" required value={balance} onChange={e => setBalance(e.target.value)} className="input pl-7 tabular-nums" />
              </div>
            </FormRow>
          </>
        )}
        {tier && (
          <FormRow label="Rules" hint="Firms change their rules. Compare these with your own agreement before you rely on them.">
            <dl className="divide-y divide-[var(--hairline)] text-sm">
              {rules.map(([label, value, amount]) => (
                <div key={label} className="flex items-baseline justify-between gap-4 py-2">
                  <dt className="text-[var(--fg-muted)]">{label}</dt>
                  <dd className="whitespace-nowrap font-medium tabular-nums text-[var(--foreground)]">
                    {value}{amount && <span className="ml-2 inline-block min-w-[64px] text-right font-normal text-[var(--fg-subtle)]">{amount}</span>}
                  </dd>
                </div>
              ))}
              {tier.consistencyRule && <p className="py-2 text-[var(--fg-muted)]">One day can&apos;t make up too much of the profit.</p>}
              {tier.newsRestrictionMinutes > 0 && <p className="py-2 text-[var(--fg-muted)]">No trades within {tier.newsRestrictionMinutes} minutes of major news.</p>}
            </dl>
          </FormRow>
        )}
        {firm && (
          <div className="flex justify-end gap-2 border-t border-[var(--hairline)] pt-4">
            {tracking && <button type="button" onClick={stop} disabled={busy} className="btn-ghost">Stop tracking</button>}
            <button type="submit" disabled={busy || !tier} className="btn-primary">{busy ? 'Saving…' : 'Save challenge'}</button>
          </div>
        )}
      </form>
    </Panel>
  );
}
