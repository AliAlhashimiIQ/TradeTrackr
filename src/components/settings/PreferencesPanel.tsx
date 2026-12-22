'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useTheme } from 'next-themes';
import toast from 'react-hot-toast';
import { FormRow } from '@/components/ui/FormRow';
import { Panel, Segmented } from '@/components/ui/Page';
import { Switch } from '@/components/ui/Switch';
import { useAuth } from '@/hooks/useAuth';
import { loadProfileSettings, saveProfileSettings, type ProfileSettings } from '@/lib/profileSettings';
import { useSettings } from '@/providers/SettingsProvider';

const THEMES = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'Match device' },
] as const;

/** Every choice here is saved as soon as it is made. */
export default function PreferencesPanel() {
  const { user } = useAuth();
  const { theme, setTheme } = useTheme();
  const { colorblindMode, setColorblindMode, timezone, setTimezone } = useSettings();
  const [mounted, setMounted] = useState(false);
  const [balance, setBalance] = useState('');
  const [savedBalance, setSavedBalance] = useState('');
  const [weekly, setWeekly] = useState(true);
  const deviceZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  useEffect(() => setMounted(true), []);

  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    let active = true;
    loadProfileSettings(userId).then(s => {
      if (!active) return;
      const start = String(s.startingBalance ?? 10000);
      setBalance(start);
      setSavedBalance(start);
      setWeekly(s.weeklyReport !== false);
    }).catch(() => toast.error('Could not load your settings.'));
    return () => { active = false; };
  }, [userId]);

  const zones = useMemo(() => {
    const all = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];
    return [...new Set([deviceZone, timezone, ...all])].filter(Boolean).sort();
  }, [deviceZone, timezone]);

  const save = async (changes: ProfileSettings, undo: () => void) => {
    if (!user) return;
    try {
      await saveProfileSettings(user.id, user.email ?? '', changes);
      toast.success('Saved', { id: 'preferences-saved' });
    } catch (error) {
      console.error('Could not save settings', error);
      undo();
      toast.error('Could not save. Please try again.');
    }
  };

  const saveBalance = () => {
    const value = Number(balance);
    if (balance === savedBalance) return;
    if (!(value > 0)) {
      setBalance(savedBalance);
      toast.error('Enter a balance above zero.');
      return;
    }
    const before = savedBalance;
    setSavedBalance(balance);
    save({ startingBalance: value }, () => { setBalance(before); setSavedBalance(before); });
  };

  return (
    <Panel title="Preferences" description="Changes save as you make them.">
      <FormRow label="Theme">
        <Segmented label="Theme" options={[...THEMES]} value={mounted ? (theme as typeof THEMES[number]['value']) ?? 'system' : 'system'} onChange={setTheme} />
      </FormRow>
      <FormRow label="Colours">
        <div className="flex items-center justify-between gap-6 pt-1.5">
          <div>
            <p id="pref-cb" className="text-sm text-[var(--foreground)]">Blue and orange results</p>
            <p id="pref-cb-hint" className="mt-0.5 text-[13px] leading-relaxed text-[var(--fg-subtle)]">Easier to tell apart than green and red if you are colour-blind.</p>
          </div>
          <Switch
            labelledBy="pref-cb"
            describedBy="pref-cb-hint"
            checked={colorblindMode}
            onChange={on => { setColorblindMode(on); save({ colorblindMode: on }, () => setColorblindMode(!on)); }}
          />
        </div>
      </FormRow>
      <FormRow label="Time zone" htmlFor="pref-zone" hint="Decides which day counts towards your journal streak.">
        <select
          id="pref-zone"
          value={timezone}
          onChange={e => {
            const before = timezone;
            setTimezone(e.target.value);
            localStorage.setItem('settings_timezone', e.target.value);
            save({ timezone: e.target.value }, () => { setTimezone(before); localStorage.setItem('settings_timezone', before); });
          }}
          className="input"
        >
          {zones.map(z => <option key={z} value={z}>{z.replace(/_/g, ' ')}{z === deviceZone ? ' (this device)' : ''}</option>)}
        </select>
      </FormRow>
      <FormRow label="Starting balance" htmlFor="pref-balance" hint="Used for growth and drawdown until you add an account with its own balance.">
        <div className="relative">
          <span aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-[var(--fg-subtle)]">$</span>
          <input
            id="pref-balance"
            type="number"
            min="1"
            step="any"
            inputMode="decimal"
            value={balance}
            onChange={e => setBalance(e.target.value)}
            onBlur={saveBalance}
            onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
            className="input pl-7 tabular-nums"
          />
        </div>
      </FormRow>
      <FormRow label="Email">
        <div className="flex items-center justify-between gap-6 pt-1.5">
          <div>
            <p id="pref-weekly" className="text-sm text-[var(--foreground)]">Weekly report</p>
            <p id="pref-weekly-hint" className="mt-0.5 text-[13px] leading-relaxed text-[var(--fg-subtle)]">Every Monday: last week&apos;s result and what your mistakes cost. Nothing is sent for a week without trades.</p>
          </div>
          <Switch
            labelledBy="pref-weekly"
            describedBy="pref-weekly-hint"
            checked={weekly}
            onChange={on => { setWeekly(on); save({ weeklyReport: on }, () => setWeekly(!on)); }}
          />
        </div>
      </FormRow>
    </Panel>
  );
}
