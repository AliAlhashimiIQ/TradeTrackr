'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/lib/supabaseClient';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, Check, Loader2, Upload, PenLine } from 'lucide-react';
import { Wordmark } from '@/components/ui/Logo';

const CURRENCIES = [
  { code: 'USD', symbol: '$', label: 'US Dollar' },
  { code: 'EUR', symbol: '€', label: 'Euro' },
  { code: 'GBP', symbol: '£', label: 'British Pound' },
  { code: 'AUD', symbol: 'A$', label: 'Australian Dollar' },
  { code: 'CAD', symbol: 'C$', label: 'Canadian Dollar' },
  { code: 'JPY', symbol: '¥', label: 'Japanese Yen' },
];

export default function WelcomePage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [step, setStep] = useState(1);
  const [currency, setCurrency] = useState('USD');
  const [balance, setBalance] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login');
    }
  }, [user, loading, router]);

  const handleComplete = async () => {
    if (!user) return;
    setIsSaving(true);
    setErrorMsg('');

    try {
      const numericBalance = parseFloat(balance) || 0;
      
      // Fetch current settings if they exist
      const { data: profile } = await supabase
        .from('profiles')
        .select('settings')
        .eq('id', user.id)
        .single();

      const currentSettings = (profile?.settings as any) || {};
      const updatedSettings = {
        ...currentSettings,
        onboarded: true,
        currency,
        startingBalance: numericBalance,
      };

      const { error } = await supabase
        .from('profiles')
        .upsert({ 
          id: user.id, 
          email: user.email || '',
          settings: updatedSettings,
          updated_at: new Date().toISOString()
        });

      if (error) {
        throw error;
      }

      router.push('/dashboard');
    } catch (err: any) {
      console.error('Error saving onboarding data:', err);
      setErrorMsg(err.message || 'We could not save your setup. Try again.');
      setIsSaving(false);
    }
  };

  const nextStep = () => {
    if (step === 2 && (!balance || isNaN(parseFloat(balance)))) {
      setErrorMsg('Enter your starting balance as a number, for example 10000.');
      return;
    }
    setErrorMsg('');
    setStep(s => s + 1);
  };

  if (loading || !user) {
    return <div className="min-h-screen bg-[var(--background)]" aria-busy="true" />;
  }

  const STEPS = ['Currency', 'Starting balance', 'First trades'];
  const symbol = CURRENCIES.find(c => c.code === currency)?.symbol;
  const stepMotion = {
    initial: { opacity: 0, x: 8 },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: -8 },
    transition: { duration: 0.18, ease: [0.22, 1, 0.36, 1] as const },
  };

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] flex flex-col">
      <header className="px-5 sm:px-10 py-8">
        <Wordmark size={26} />
      </header>

      <main id="main-content" className="flex-1 flex items-start sm:items-center justify-center px-5 pb-16">
        <div className="w-full max-w-lg">
          {/* Progress */}
          <ol className="flex items-center gap-2 mb-10" aria-label="Setup progress">
            {STEPS.map((label, idx) => {
              const n = idx + 1;
              const done = step > n;
              const current = step === n;
              return (
                <li key={label} className="flex-1" aria-current={current ? 'step' : undefined}>
                  <div className={`h-1 rounded-full ${done || current ? 'bg-brand-600 dark:bg-brand-400' : 'bg-[var(--surface-3)]'}`} />
                  <p className={`mt-2 text-xs ${current ? 'font-semibold text-[var(--foreground)]' : 'text-[var(--fg-subtle)]'}`}>
                    {done && <Check className="inline w-3 h-3 mr-1 -mt-0.5" strokeWidth={3} />}
                    {label}
                  </p>
                </li>
              );
            })}
          </ol>

          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.section key="step1" {...stepMotion}>
                <p className="text-sm text-[var(--fg-subtle)]">Step 1 of 3</p>
                <h1 className="mt-1 text-[28px] font-semibold leading-tight">Which currency is your account in?</h1>
                <p className="mt-2 text-[15px] text-[var(--fg-muted)]">We use it to show P&amp;L, drawdown and the cost of mistakes.</p>

                <div className="mt-8 grid grid-cols-2 sm:grid-cols-3 gap-2" role="radiogroup" aria-label="Currency">
                  {CURRENCIES.map(c => {
                    const selected = currency === c.code;
                    return (
                      <button
                        key={c.code}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => setCurrency(c.code)}
                        className={`h-16 px-4 rounded-lg border text-left transition-colors duration-150 ${
                          selected
                            ? 'border-brand-600 dark:border-brand-400 bg-brand-500/[0.06] ring-1 ring-brand-600 dark:ring-brand-400'
                            : 'border-[var(--card-border)] bg-[var(--card-bg)] hover:border-[var(--border)]'
                        }`}
                      >
                        <span className="block text-[15px] font-semibold">{c.code} <span className="font-normal text-[var(--fg-subtle)]">{c.symbol}</span></span>
                        <span className="block text-xs text-[var(--fg-subtle)]">{c.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-10 flex justify-end">
                  <button type="button" onClick={nextStep} className="btn-primary h-11 px-6">
                    Continue <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </motion.section>
            )}

            {step === 2 && (
              <motion.section key="step2" {...stepMotion}>
                <p className="text-sm text-[var(--fg-subtle)]">Step 2 of 3</p>
                <h1 className="mt-1 text-[28px] font-semibold leading-tight">What was your starting balance?</h1>
                <p className="mt-2 text-[15px] text-[var(--fg-muted)]">Your equity curve and drawdown are measured from this number. You can change it later in Settings.</p>

                <div className="mt-8">
                  <label htmlFor="starting-balance" className="text-sm font-medium !text-[var(--foreground)]">Starting balance</label>
                  <div className="relative mt-1.5">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg text-[var(--fg-subtle)] pointer-events-none">{symbol}</span>
                    <input
                      id="starting-balance"
                      type="number"
                      inputMode="decimal"
                      value={balance}
                      onChange={e => setBalance(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter') nextStep(); }}
                      placeholder="10000"
                      aria-invalid={!!errorMsg}
                      aria-describedby={errorMsg ? 'balance-error' : undefined}
                      className="input h-14 pl-10 text-xl font-semibold tabular-nums"
                      autoFocus
                    />
                  </div>
                  {errorMsg && <p id="balance-error" className="mt-2 text-sm !text-rose-600 dark:!text-rose-400">{errorMsg}</p>}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {['5000', '10000', '25000', '100000'].map(v => (
                      <button key={v} type="button" onClick={() => setBalance(v)} className="h-8 px-3 rounded-md border border-[var(--card-border)] text-[13px] text-[var(--fg-muted)] hover:border-[var(--border)] hover:text-[var(--foreground)] tabular-nums">
                        {symbol}{Number(v).toLocaleString('en-US')}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-10 flex justify-between items-center">
                  <button type="button" onClick={() => setStep(1)} className="btn-ghost h-11">Back</button>
                  <button type="button" onClick={nextStep} className="btn-primary h-11 px-6">
                    Continue <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </motion.section>
            )}

            {step === 3 && (
              <motion.section key="step3" {...stepMotion}>
                <p className="text-sm text-[var(--fg-subtle)]">Step 3 of 3</p>
                <h1 className="mt-1 text-[28px] font-semibold leading-tight">You are set up. Now add your trades.</h1>
                <p className="mt-2 text-[15px] text-[var(--fg-muted)]">
                  Your dashboard fills in as soon as there are trades. Most traders start by importing last month.
                </p>

                <ul className="mt-8 rounded-lg border border-[var(--card-border)] bg-[var(--card-bg)] divide-y divide-[var(--card-border)]">
                  <li className="flex gap-4 p-4">
                    <Upload className="w-5 h-5 mt-0.5 text-brand-600 dark:text-brand-400 shrink-0" strokeWidth={1.75} />
                    <div>
                      <p className="text-[15px] font-semibold !text-[var(--foreground)]">Import a report</p>
                      <p className="text-sm">MT5 HTML report or a CSV from your broker. Find it under Import trades.</p>
                    </div>
                  </li>
                  <li className="flex gap-4 p-4">
                    <PenLine className="w-5 h-5 mt-0.5 text-[var(--fg-subtle)] shrink-0" strokeWidth={1.75} />
                    <div>
                      <p className="text-[15px] font-semibold !text-[var(--foreground)]">Log a trade by hand</p>
                      <p className="text-sm">Use the Log trade button on your dashboard.</p>
                    </div>
                  </li>
                </ul>

                {errorMsg && <p role="alert" className="mt-4 text-sm !text-rose-600 dark:!text-rose-400">{errorMsg}</p>}

                <div className="mt-10 flex justify-between items-center gap-4">
                  <button type="button" onClick={() => setStep(2)} disabled={isSaving} className="btn-ghost h-11 disabled:opacity-50">Back</button>
                  <button type="button" onClick={handleComplete} disabled={isSaving} className="btn-primary h-11 px-6">
                    {isSaving ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving…</> : <>Go to my dashboard <ArrowRight className="w-4 h-4" /></>}
                  </button>
                </div>
              </motion.section>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
