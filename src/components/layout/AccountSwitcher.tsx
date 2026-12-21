'use client'

import React, { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Check, ChevronsUpDown } from 'lucide-react'
import { useAccount } from '@/hooks/useAccount'

const statusColor = (status?: string) =>
  status === 'CONNECTED' ? 'bg-[var(--gain)]' : status === 'ERROR' ? 'bg-[var(--loss)]' : 'bg-[var(--fg-subtle)]'

/** Which accounts every screen shows. More than one can be on at a time. */
export default function AccountSwitcher() {
  const { accounts, selectedAccountIds, selectAccount, setSelection } = useAccount()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  const all = selectedAccountIds === 'all'
  const chosen = selectedAccountIds === 'all' ? [] : selectedAccountIds
  const single = chosen.length === 1 ? accounts.find(a => a.id === chosen[0]) : undefined
  const label = all ? 'All accounts' : single ? single.name : `${chosen.length} accounts`

  useEffect(() => {
    if (!open) return
    const outside = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('mousedown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open])

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={`Accounts shown: ${label}`}
        className="flex h-9 w-full items-center gap-2 rounded-md border border-[var(--card-border)] bg-[var(--card-bg)] px-2.5 text-[13px] font-medium text-[var(--foreground)] transition-colors duration-150 hover:bg-[var(--hover-bg)]"
      >
        {single && <span className={`h-2 w-2 shrink-0 rounded-full ${statusColor(single.connection_status)}`} aria-hidden="true" />}
        <span className="min-w-0 flex-1 truncate text-left">{label}</span>
        <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-[var(--fg-subtle)]" strokeWidth={1.75} />
      </button>

      {open && (
        <div className="absolute left-0 top-full z-[100] mt-1.5 w-64 overflow-hidden rounded-lg border border-[var(--card-border)] bg-[var(--surface-raised)] shadow-xl">
          <div role="group" aria-label="Accounts shown" className="max-h-72 overflow-y-auto p-1">
            <Option checked={all} label="All accounts" onClick={() => { setSelection('all'); setOpen(false) }} />
            {accounts.map(acc => (
              <Option key={acc.id} checked={chosen.includes(acc.id)} label={acc.name} dot={statusColor(acc.connection_status)} onClick={() => selectAccount(acc.id)} />
            ))}
          </div>
          {accounts.length > 1 && <p className="px-3 pb-2 text-xs text-[var(--fg-subtle)]">Pick one or several.</p>}
          <Link href="/accounts" onClick={() => setOpen(false)} className="block border-t border-[var(--hairline)] px-3 py-2.5 text-[13px] font-medium text-brand-700 hover:bg-[var(--hover-bg)] dark:text-brand-400">
            Manage accounts
          </Link>
        </div>
      )}
    </div>
  )
}

function Option({ checked, label, dot, onClick }: { checked: boolean; label: string; dot?: string; onClick: () => void }) {
  return (
    <button type="button" role="checkbox" aria-checked={checked} onClick={onClick} className="flex h-9 w-full items-center gap-2.5 rounded-md px-2 text-left text-[13px] text-[var(--foreground)] hover:bg-[var(--hover-bg)]">
      <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${checked ? 'border-brand-600 bg-brand-600 text-white' : 'border-[var(--fg-subtle)]'}`} aria-hidden="true">
        {checked && <Check className="h-3 w-3" strokeWidth={3} />}
      </span>
      <span className="min-w-0 flex-1 truncate" title={label}>{label}</span>
      {dot && <span className={`h-2 w-2 shrink-0 rounded-full ${dot}`} aria-hidden="true" />}
    </button>
  )
}
