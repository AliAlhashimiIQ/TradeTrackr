'use client';

import React, { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Combobox, Dialog, Transition } from '@headlessui/react';
import {
  BarChart3, BookOpen, Calendar, Eye, History, LayoutDashboard, NotebookPen, Plus, Search, Settings, SunMoon, Table2, Upload, Wallet, type LucideIcon,
} from 'lucide-react';
import { useTheme } from 'next-themes';
import toast from 'react-hot-toast';
import { useAuth } from '@/hooks/useAuth';
import { money } from '@/lib/format';
import { useAccount } from '@/providers/AccountProvider';
import { useSettings } from '@/providers/SettingsProvider';

interface Command {
  id: string;
  group: 'Log a trade' | 'Go to' | 'Accounts' | 'Display';
  title: string;
  hint?: string;
  /** Extra words that find this command. */
  words?: string;
  icon: LucideIcon;
  run: () => void;
}

const PAGES: { title: string; href: string; icon: LucideIcon; words?: string }[] = [
  { title: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, words: 'home overview' },
  { title: 'Trades', href: '/trades', icon: Table2, words: 'list history' },
  { title: 'Journal', href: '/journal', icon: NotebookPen, words: 'notes plan review day' },
  { title: 'Calendar', href: '/calendar', icon: Calendar, words: 'month days' },
  { title: 'Analytics', href: '/analytics', icon: BarChart3, words: 'stats charts drawdown' },
  { title: 'Cost of mistakes', href: '/analytics?tab=mistakes', icon: BarChart3, words: 'analytics fomo revenge what if' },
  { title: 'Playbook', href: '/playbook', icon: BookOpen, words: 'setups strategies rules' },
  { title: 'Backtesting', href: '/backtesting', icon: History, words: 'replay practise' },
  { title: 'Accounts', href: '/accounts', icon: Wallet, words: 'broker balance' },
  { title: 'Import trades', href: '/import', icon: Upload, words: 'csv mt4 mt5 statement' },
  { title: 'Settings', href: '/settings', icon: Settings, words: 'profile preferences' },
  { title: 'Plan and billing', href: '/settings?tab=billing', icon: Settings, words: 'upgrade pro prop invoice cancel' },
];

/** Reads "buy 0.5 EURUSD @ 1.0850". The size and the price can be left out. */
export function parseQuickTrade(text: string): { type: 'Long' | 'Short'; symbol: string; lots?: string; price?: string } | null {
  const match = text.trim().match(/^(?:\/log\s+)?(buy|sell|long|short)\s+(?:(\d*\.?\d+)\s+)?([a-z][a-z\d._-]*|\d*[a-z][a-z\d._-]*)(?:\s*(?:@|at)?\s*(\d*\.?\d+))?$/i);
  if (!match) return null;
  const [, side, lots, symbol, price] = match;
  return { type: /^(sell|short)$/i.test(side) ? 'Short' : 'Long', symbol: symbol.toUpperCase(), lots, price };
}

/** Ctrl or Cmd + K: jump to a page, pick an account or start a trade by typing it. */
export default function CommandPalette() {
  const router = useRouter();
  const { user } = useAuth();
  const { resolvedTheme, setTheme } = useTheme();
  const { colorblindMode, setColorblindMode } = useSettings();
  const { accounts, setSelection } = useAccount();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuery('');
        setOpen(shown => !shown);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const commands = useMemo<Command[]>(() => {
    const dark = resolvedTheme === 'dark';
    return [
      { id: 'new', group: 'Log a trade', title: 'Log a trade', hint: 'Or type it: buy 0.5 EURUSD @ 1.0850', words: 'new add', icon: Plus, run: () => router.push('/trades/new') },
      ...PAGES.map(page => ({ id: page.href, group: 'Go to' as const, title: page.title, words: page.words, icon: page.icon, run: () => router.push(page.href) })),
      ...(accounts.length > 1 ? [{ id: 'all', group: 'Accounts' as const, title: 'Show all accounts', icon: Wallet, run: () => setSelection('all') }] : []),
      ...accounts.map(account => ({
        id: `account-${account.id}`,
        group: 'Accounts' as const,
        title: `Show only ${account.name}`,
        hint: account.balance == null ? undefined : money(Number(account.balance)),
        words: account.platform ?? '',
        icon: Wallet,
        run: () => setSelection([account.id]),
      })),
      { id: 'theme', group: 'Display', title: dark ? 'Use the light theme' : 'Use the dark theme', words: 'mode colour color', icon: SunMoon, run: () => setTheme(dark ? 'light' : 'dark') },
      {
        id: 'colorblind',
        group: 'Display',
        title: colorblindMode ? 'Use green and red for results' : 'Use colour-blind friendly results',
        words: 'color colorblind accessibility blue orange',
        icon: Eye,
        run: () => {
          setColorblindMode(!colorblindMode);
          toast.success(colorblindMode ? 'Results are green and red' : 'Results use colour-blind friendly colours');
        },
      },
    ];
  }, [accounts, colorblindMode, resolvedTheme, router, setColorblindMode, setSelection, setTheme]);

  if (!user) return null;

  const quick = parseQuickTrade(query);
  const wanted = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const shown: Command[] = quick
    ? [{
        id: 'quick',
        group: 'Log a trade',
        title: `${quick.type === 'Long' ? 'Buy' : 'Sell'} ${quick.lots ? `${quick.lots} lots of ` : ''}${quick.symbol}${quick.price ? ` at ${quick.price}` : ''}`,
        hint: 'Opens the form with this filled in',
        icon: Plus,
        run: () => {
          const params = new URLSearchParams({ symbol: quick.symbol, type: quick.type });
          if (quick.lots) params.set('lots', quick.lots);
          if (quick.price) params.set('entry_price', quick.price);
          router.push(`/trades/new?${params}`);
        },
      }]
    : commands.filter(c => {
        const text = `${c.group} ${c.title} ${c.words ?? ''}`.toLowerCase();
        return wanted.every(word => text.includes(word));
      });
  const groups = Array.from(new Set(shown.map(c => c.group)));

  const choose = (command: Command | null) => {
    if (!command) return;
    setOpen(false);
    command.run();
  };

  return (
    <Transition show={open} as={Fragment} afterEnter={() => input.current?.focus()} afterLeave={() => setQuery('')}>
      <Dialog as="div" className="relative z-[1100]" onClose={() => setOpen(false)} aria-label="Command menu">
        <Transition.Child as={Fragment} enter="ease-out duration-100" enterFrom="opacity-0" enterTo="opacity-100" leave="ease-in duration-75" leaveFrom="opacity-100" leaveTo="opacity-0">
          <div className="fixed inset-0 bg-ink-950/50" />
        </Transition.Child>
        <div className="fixed inset-0 flex items-start justify-center p-3 sm:pt-[12vh]">
          <Transition.Child as={Fragment} enter="ease-out duration-100" enterFrom="opacity-0" enterTo="opacity-100" leave="ease-in duration-75" leaveFrom="opacity-100" leaveTo="opacity-0">
            <Dialog.Panel className="w-full max-w-[560px] overflow-hidden rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] text-left shadow-xl">
              <Combobox<Command | null> value={null} onChange={choose} immediate>
                <div className="flex items-center gap-3 border-b border-[var(--card-border)] px-4">
                  <Search className="h-4 w-4 shrink-0 text-[var(--fg-subtle)]" strokeWidth={1.75} aria-hidden="true" />
                  <Combobox.Input
                    ref={input}
                    autoFocus
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    aria-label="Find a page or type a trade"
                    placeholder="Find a page, or type buy 0.5 EURUSD"
                    autoComplete="off"
                    className="h-12 w-full border-0 bg-transparent p-0 text-base text-[var(--foreground)] outline-none placeholder:text-[var(--fg-subtle)] focus:outline-none focus:ring-0 sm:text-[15px]"
                  />
                </div>
                <Combobox.Options static className="max-h-[min(440px,60vh)] overflow-y-auto p-2">
                  {groups.map(group => (
                    <li key={group} role="presentation">
                      <p className="px-3 pb-1 pt-2 text-[12px] text-[var(--fg-subtle)]" aria-hidden="true">{group}</p>
                      <ul role="group" aria-label={group}>
                        {shown.filter(c => c.group === group).map(command => (
                          <Combobox.Option
                            key={command.id}
                            value={command}
                            className="cursor-pointer text-[14px] text-[var(--foreground)]"
                          >
                            {({ active }) => (
                              <span className={`flex items-center gap-3 rounded-md px-3 py-2.5 sm:py-2 ${active ? 'bg-[var(--surface-3)]' : ''}`}>
                                <command.icon className="h-4 w-4 shrink-0 text-[var(--fg-subtle)]" strokeWidth={1.75} aria-hidden="true" />
                                <span className="min-w-0 flex-1 truncate">{command.title}</span>
                                {command.hint && <span className="hidden shrink-0 text-[13px] tabular-nums text-[var(--fg-subtle)] sm:block">{command.hint}</span>}
                              </span>
                            )}
                          </Combobox.Option>
                        ))}
                      </ul>
                    </li>
                  ))}
                  {shown.length === 0 && <li className="px-3 py-8 text-center text-sm text-[var(--fg-muted)]">Nothing matches. Try a page name, or type a trade such as sell 1 XAUUSD.</li>}
                </Combobox.Options>
              </Combobox>
            </Dialog.Panel>
          </Transition.Child>
        </div>
      </Dialog>
    </Transition>
  );
}
