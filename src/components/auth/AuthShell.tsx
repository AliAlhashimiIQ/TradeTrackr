'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from 'lucide-react'
import { Wordmark } from '@/components/ui/Logo'

/**
 * Two-column auth layout: the form on the left, a quiet product statement on the right.
 * Shared by sign in, sign up and password reset so the flow feels like one place.
 */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
  aside = 'default',
}: {
  title: string
  subtitle?: React.ReactNode
  children: React.ReactNode
  footer?: React.ReactNode
  aside?: 'default' | 'signup' | 'none'
}) {
  return (
    <div className="min-h-screen bg-[var(--background)] grid lg:grid-cols-[1fr_1fr]">
      <div className="flex flex-col px-5 sm:px-10 py-8">
        <Link href="/" aria-label="TradeTrackr home" className="self-start">
          <Wordmark size={26} />
        </Link>
        <main id="main-content" className="flex-1 flex items-center justify-center py-12">
          <div className="w-full max-w-[380px]">
            <h1 className="text-[28px] font-semibold leading-tight text-[var(--foreground)]">{title}</h1>
            {subtitle && <p className="mt-2 text-[15px] text-[var(--fg-muted)]">{subtitle}</p>}
            <div className="mt-8">{children}</div>
            {footer && <div className="mt-8 text-sm text-[var(--fg-muted)]">{footer}</div>}
          </div>
        </main>
      </div>
      {aside !== 'none' && <AuthAside variant={aside} />}
    </div>
  )
}

function AuthAside({ variant }: { variant: 'default' | 'signup' }) {
  const points =
    variant === 'signup'
      ? [
          'Import MT4 / MT5 reports or CSV',
          'See the dollar cost of each mistake',
          'Track prop firm drawdown limits',
          'Free plan, no credit card',
        ]
      : [
          'Your P&L calendar and equity curve',
          'Cost of mistakes, by habit',
          'Prop firm rules and daily limits',
        ]
  return (
    <aside className="hidden lg:flex flex-col justify-between bg-ink-950 text-ink-100 px-14 py-12 relative overflow-hidden">
      <div
        className="absolute inset-0 pointer-events-none opacity-60"
        style={{
          backgroundImage: 'repeating-linear-gradient(to bottom, transparent 0, transparent 39px, rgba(255,255,255,0.05) 39px, rgba(255,255,255,0.05) 40px)',
          maskImage: 'linear-gradient(to bottom, black, transparent 80%)',
          WebkitMaskImage: 'linear-gradient(to bottom, black, transparent 80%)',
        }}
        aria-hidden="true"
      />
      <div className="relative" />
      <div className="relative max-w-md">
        <p className="font-display text-[34px] leading-[1.1] font-semibold tracking-[-0.03em] !text-white">
          {variant === 'signup' ? 'Know what your mistakes cost before they cost you the account.' : 'Your journal is waiting where you left it.'}
        </p>
        <ul className="mt-8 space-y-3">
          {points.map((p) => (
            <li key={p} className="flex items-center gap-3 text-[15px] !text-ink-300">
              <CheckCircle2 className="w-4 h-4 text-brand-400 shrink-0" strokeWidth={2} />
              {p}
            </li>
          ))}
        </ul>
      </div>
      <p className="relative text-xs !text-ink-500">
        TradeTrackr is a journaling tool and does not provide financial advice.
      </p>
    </aside>
  )
}

export function Field({
  id,
  label,
  hint,
  action,
  children,
}: {
  id: string
  label: string
  hint?: React.ReactNode
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between mb-1.5">
        <label htmlFor={id} className="text-sm font-medium !text-[var(--foreground)]">{label}</label>
        {action}
      </div>
      {children}
      {hint && <div className="mt-1.5">{hint}</div>}
    </div>
  )
}

export function PasswordInput({
  id,
  value,
  onChange,
  placeholder,
  autoComplete,
}: {
  id: string
  value: string
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void
  placeholder?: string
  autoComplete?: string
}) {
  const [show, setShow] = useState(false)
  return (
    <div className="relative">
      <input
        id={id}
        type={show ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className="input h-11 pr-11"
        required
      />
      <button
        type="button"
        onClick={() => setShow(!show)}
        aria-label={show ? 'Hide password' : 'Show password'}
        className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded text-[var(--fg-subtle)] hover:text-[var(--foreground)]"
      >
        {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  )
}

export function FormAlert({ tone, children }: { tone: 'error' | 'success'; children: React.ReactNode }) {
  const Icon = tone === 'error' ? AlertCircle : CheckCircle2
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-2.5 px-3.5 py-3 rounded-md text-sm border ${
        tone === 'error'
          ? 'bg-rose-500/[0.06] border-rose-500/25 text-rose-700 dark:text-rose-300'
          : 'bg-emerald-500/[0.06] border-emerald-500/25 text-emerald-800 dark:text-emerald-300'
      }`}
    >
      <Icon className="w-4 h-4 shrink-0 mt-0.5" />
      <span>{children}</span>
    </div>
  )
}

export function SubmitButton({ loading, children, loadingLabel }: { loading: boolean; children: React.ReactNode; loadingLabel: string }) {
  return (
    <button type="submit" disabled={loading} className="btn-primary w-full h-11 text-[15px]">
      {loading && <Loader2 className="w-4 h-4 animate-spin" />}
      {loading ? loadingLabel : children}
    </button>
  )
}

export function Divider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 text-xs text-[var(--fg-subtle)]">
      <span className="flex-1 h-px bg-[var(--card-border)]" />
      {label}
      <span className="flex-1 h-px bg-[var(--card-border)]" />
    </div>
  )
}

export function GoogleButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button type="button" onClick={onClick} className="btn-secondary w-full h-11 text-[15px]">
      <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.76h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
      </svg>
      {label}
    </button>
  )
}
