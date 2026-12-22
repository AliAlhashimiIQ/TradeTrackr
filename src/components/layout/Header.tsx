'use client'

import { Menu, MenuButton, MenuItem, MenuItems } from '@headlessui/react'
import { PlanBadge } from '@/components/billing/PlanBadge'
import { usePlan } from '@/hooks/usePlan'
import { useState, useRef, useEffect } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useAuth } from '@/hooks/useAuth'
import { motion, AnimatePresence } from 'framer-motion'
import { useStreak } from '@/hooks/useStreak'
import { useTheme } from 'next-themes'
import {
  LayoutDashboard,
  Rows3,
  NotebookPen,
  CalendarDays,
  BarChart3,
  BookOpen,
  History,
  Wallet,
  Upload,
  Search,
  Settings,
  LogOut,
  Sun,
  Moon,
  Flame,
  PanelLeftClose,
  PanelLeftOpen,
  Menu as MenuIcon,
  X,
  ChevronsUpDown,
  CreditCard,
  User,
  type LucideIcon,
} from 'lucide-react'

import { Wordmark } from '@/components/ui/Logo'
import AccountSwitcher from '@/components/layout/AccountSwitcher'
import { Tooltip } from '@/components/ui/Tooltip'
import { StreakPanel } from '@/components/layout/StreakPanel'

type NavItem = { path: string; icon: LucideIcon; label: string }

// Grouped by the job the trader is doing: review, improve, manage data.
const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: 'Review',
    items: [
      { path: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
      { path: '/trades', icon: Rows3, label: 'Trades' },
      { path: '/journal', icon: NotebookPen, label: 'Journal' },
      { path: '/calendar', icon: CalendarDays, label: 'Calendar' },
    ],
  },
  {
    label: 'Improve',
    items: [
      { path: '/analytics', icon: BarChart3, label: 'Analytics' },
      { path: '/playbook', icon: BookOpen, label: 'Playbook' },
      { path: '/backtesting', icon: History, label: 'Backtesting' },
    ],
  },
  {
    label: 'Data',
    items: [
      { path: '/accounts', icon: Wallet, label: 'Accounts' },
      { path: '/import', icon: Upload, label: 'Import trades' },
    ],
  },
]

const ALL_ITEMS = NAV_GROUPS.flatMap((g) => g.items)

const menuItem =
  'flex h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-[13px] font-medium text-[var(--fg-muted)] data-[focus]:bg-[var(--hover-bg)] data-[focus]:text-[var(--foreground)]'

export default function Header() {
  const pathname = usePathname()
  const router = useRouter()
  const { signOut, user } = useAuth()
  const { streak, isLoading: isLoadingStreak, tradeDates, frozenDates, streakFreezes, totalDays, thisWeek, thisMonth, totalTrades } = useStreak()
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [streakPanelOpen, setStreakPanelOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('sidebar_collapsed') === 'true'
      setSidebarCollapsed(saved)
    }
  }, [])

  const toggleSidebar = () => {
    const nextVal = !sidebarCollapsed
    setSidebarCollapsed(nextVal)
    if (typeof window !== 'undefined') {
      localStorage.setItem('sidebar_collapsed', String(nextVal))
      window.dispatchEvent(new Event('sidebar_collapse_changed'))
    }
  }

  useEffect(() => {
    setMounted(true)
  }, [])

  const handleLogout = async () => {
    await signOut()
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem('onboarded')
    }
    router.push('/login')
  }

  // Lock body scroll when mobile menu is open
  useEffect(() => {
    document.body.style.overflow = mobileMenuOpen ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [mobileMenuOpen])

  // "/" focuses search, as in most pro tools.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      const typing = target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.isContentEditable
      if (e.key === '/' && !typing) {
        e.preventDefault()
        searchRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const isActive = (path: string) => pathname === path || (path !== '/dashboard' && !!pathname?.startsWith(path))
  const isDark = !mounted || theme === 'dark'
  const displayName = (user?.user_metadata as { full_name?: string } | undefined)?.full_name || user?.email?.split('@')[0]
  const streakDays = streak.currentStreak || 0
  const { plan, planName, isTrialing, isPastDue, isLoading: isLoadingPlan } = usePlan()
  // The plan line earns its place only when there is something to act on
  const showPlanLine = !isLoadingPlan && (plan === 'free' || isTrialing || isPastDue)

  return (
    <>
      {/* Mobile top bar */}
      <header className="sticky top-0 z-50 w-full lg:hidden bg-[var(--surface-overlay)] backdrop-blur border-b border-[var(--card-border)]">
        <div className="px-4 h-14 flex justify-between items-center">
          <Link href="/dashboard" aria-label="TradeTrackr dashboard">
            <Wordmark size={22} />
          </Link>

          <div className="flex items-center gap-2">
            {user && !isLoadingStreak && (
              <button
                type="button"
                onClick={() => setStreakPanelOpen(true)}
                className="flex items-center gap-1 h-9 px-2.5 rounded-md text-xs font-semibold text-[var(--fg-muted)] border border-[var(--card-border)] tabular-nums"
                aria-label={`${streakDays} day journaling streak`}
              >
                <Flame className={`w-3.5 h-3.5 ${streakDays > 0 ? 'text-amber-500' : ''}`} strokeWidth={2} />
                {streakDays}d
              </button>
            )}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
              className="w-10 h-10 flex items-center justify-center rounded-md text-[var(--foreground)] hover:bg-[var(--hover-bg)]"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <MenuIcon className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Desktop sidebar */}
      <aside
        className={`fixed top-0 bottom-0 left-0 w-56 hidden lg:flex flex-col z-30 border-r border-[var(--card-border)] bg-[var(--card-bg)] transition-transform duration-200 ease-out ${
          sidebarCollapsed ? '-translate-x-full pointer-events-none' : 'translate-x-0'
        }`}
        aria-label="Main navigation"
      >
        <div className="flex items-center justify-between h-16 px-4">
          <Link href="/dashboard" aria-label="TradeTrackr dashboard">
            <Wordmark size={24} />
          </Link>
          <Tooltip label="Collapse sidebar" position="right">
            <button
              onClick={toggleSidebar}
              className="w-8 h-8 flex items-center justify-center rounded-md text-[var(--fg-subtle)] hover:text-[var(--foreground)] hover:bg-[var(--hover-bg)]"
              aria-label="Collapse sidebar"
            >
              <PanelLeftClose className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </Tooltip>
        </div>

        <div className="relative z-10 space-y-2 px-3 pb-4">
          {user && <AccountSwitcher />}
          <label className="relative block">
            <span className="sr-only">Search trades or symbols</span>
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--fg-subtle)] pointer-events-none" strokeWidth={1.75} />
            <input
              ref={searchRef}
              type="search"
              placeholder="Search trades"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  router.push(`/trades?search=${encodeURIComponent(e.currentTarget.value)}`)
                  e.currentTarget.value = ''
                  e.currentTarget.blur()
                }
              }}
              className="block w-full h-9 pl-8 pr-8 rounded-md text-[13px] bg-[var(--surface-2)] text-[var(--foreground)] border border-[var(--card-border)] placeholder:text-[var(--fg-subtle)] focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-brand-500/20"
            />
            <kbd className="absolute right-2 top-1/2 -translate-y-1/2 px-1.5 rounded border border-[var(--card-border)] text-[11px] leading-4 text-[var(--fg-subtle)] font-sans pointer-events-none">
              /
            </kbd>
          </label>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 pb-4 space-y-5" aria-label="Sections">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="px-2.5 mb-1 text-[11px] font-medium text-[var(--fg-subtle)]">{group.label}</p>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const active = isActive(item.path)
                  const Icon = item.icon
                  return (
                    <li key={item.path}>
                      <Link
                        href={item.path}
                        aria-current={active ? 'page' : undefined}
                        className={`group relative flex items-center gap-2.5 h-9 px-2.5 rounded-md text-[13.5px] transition-colors duration-150 ${
                          active
                            ? 'bg-[var(--surface-3)] text-[var(--foreground)] font-semibold'
                            : 'text-[var(--fg-muted)] font-medium hover:text-[var(--foreground)] hover:bg-[var(--hover-bg)]'
                        }`}
                      >
                        {active && <span className="absolute left-0 top-2 bottom-2 w-[2px] rounded-full bg-brand-600 dark:bg-brand-400" aria-hidden="true" />}
                        <Icon
                          className={`w-[17px] h-[17px] shrink-0 ${active ? 'text-brand-600 dark:text-brand-400' : 'text-[var(--fg-subtle)] group-hover:text-[var(--fg-muted)]'}`}
                          strokeWidth={1.75}
                        />
                        {item.label}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="space-y-0.5 border-t border-[var(--card-border)] p-3">
          {user && !isLoadingStreak && (
            <button
              type="button"
              onClick={() => setStreakPanelOpen(true)}
              className="flex h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-[13px] text-[var(--fg-muted)] transition-colors hover:bg-[var(--hover-bg)] hover:text-[var(--foreground)]"
            >
              <Flame className={`h-4 w-4 shrink-0 ${streakDays > 0 ? 'text-amber-500' : 'text-[var(--fg-subtle)]'}`} strokeWidth={1.75} />
              <span><span className="font-semibold tabular-nums text-[var(--foreground)]">{streakDays}-day</span> journal streak</span>
            </button>
          )}
          {user && showPlanLine && <PlanBadge />}
          <Menu as="div" className="relative">
            <MenuButton className="flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-left transition-colors hover:bg-[var(--hover-bg)] data-[open]:bg-[var(--hover-bg)]">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--surface-3)] text-xs font-semibold text-[var(--foreground)]" aria-hidden="true">
                {displayName?.[0]?.toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold leading-tight text-[var(--foreground)]">{displayName}</span>
                <span className="mt-0.5 block truncate text-xs leading-tight text-[var(--fg-subtle)]">{planName} plan</span>
              </span>
              <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-[var(--fg-subtle)]" strokeWidth={1.75} />
            </MenuButton>
            <MenuItems className="absolute bottom-full left-0 z-[100] mb-1.5 w-full overflow-hidden rounded-lg border border-[var(--card-border)] bg-[var(--surface-raised)] p-1 shadow-xl focus:outline-none">
              <p className="truncate px-2.5 pb-1.5 pt-1.5 text-xs text-[var(--fg-subtle)]">{user?.email}</p>
              <MenuItem>
                <Link href="/settings?tab=profile" className={menuItem}><User className="h-4 w-4" strokeWidth={1.75} />Profile</Link>
              </MenuItem>
              <MenuItem>
                <Link href="/settings" className={menuItem}><Settings className="h-4 w-4" strokeWidth={1.75} />Settings</Link>
              </MenuItem>
              <MenuItem>
                <Link href="/settings?tab=billing" className={menuItem}><CreditCard className="h-4 w-4" strokeWidth={1.75} />Plan and billing</Link>
              </MenuItem>
              <MenuItem>
                <button type="button" onClick={() => setTheme(isDark ? 'light' : 'dark')} className={menuItem}>
                  {isDark ? <Sun className="h-4 w-4" strokeWidth={1.75} /> : <Moon className="h-4 w-4" strokeWidth={1.75} />}
                  {isDark ? 'Light theme' : 'Dark theme'}
                </button>
              </MenuItem>
              <div className="my-1 border-t border-[var(--hairline)]" />
              <MenuItem>
                <button type="button" onClick={handleLogout} className={menuItem}><LogOut className="h-4 w-4" strokeWidth={1.75} />Sign out</button>
              </MenuItem>
            </MenuItems>
          </Menu>
        </div>
      </aside>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-ink-950/50 z-[999] lg:hidden"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="fixed top-0 right-0 bottom-0 w-[288px] border-l border-[var(--card-border)] bg-[var(--card-bg)] z-[1000] lg:hidden flex flex-col"
              role="dialog"
              aria-modal="true"
              aria-label="Navigation"
            >
              <div className="flex items-center justify-between h-14 px-4 border-b border-[var(--card-border)]">
                <Wordmark size={22} />
                <button
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-10 h-10 flex items-center justify-center rounded-md text-[var(--fg-muted)] hover:bg-[var(--hover-bg)]"
                  aria-label="Close menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {user && <div className="relative z-10 px-3 pt-3"><AccountSwitcher /></div>}
              <nav className="flex-1 overflow-y-auto p-3 space-y-5">
                {NAV_GROUPS.map((group) => (
                  <div key={group.label}>
                    <p className="px-3 mb-1 text-[11px] font-medium text-[var(--fg-subtle)]">{group.label}</p>
                    {group.items.map((item) => {
                      const active = isActive(item.path)
                      const Icon = item.icon
                      return (
                        <Link
                          key={item.path}
                          href={item.path}
                          onClick={() => setMobileMenuOpen(false)}
                          aria-current={active ? 'page' : undefined}
                          className={`flex items-center gap-3 h-11 px-3 rounded-md text-sm ${
                            active ? 'bg-[var(--surface-3)] text-[var(--foreground)] font-semibold' : 'text-[var(--fg-muted)] font-medium hover:bg-[var(--hover-bg)]'
                          }`}
                        >
                          <Icon className={`w-[18px] h-[18px] ${active ? 'text-brand-600 dark:text-brand-400' : 'text-[var(--fg-subtle)]'}`} strokeWidth={1.75} />
                          {item.label}
                        </Link>
                      )
                    })}
                  </div>
                ))}
              </nav>

              <div className="p-3 border-t border-[var(--card-border)] space-y-3">
                {user && (
                  <div onClick={() => setMobileMenuOpen(false)}>
                    <PlanBadge />
                  </div>
                )}
                <p className="px-1 text-xs text-[var(--fg-subtle)] truncate">{user?.email}</p>
                <div className="grid grid-cols-3 gap-1">
                  <button
                    onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                    className="flex items-center justify-center gap-1.5 h-10 rounded-md text-xs font-medium text-[var(--fg-muted)] border border-[var(--card-border)]"
                  >
                    {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                    Theme
                  </button>
                  <Link
                    href="/settings"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center justify-center gap-1.5 h-10 rounded-md text-xs font-medium text-[var(--fg-muted)] border border-[var(--card-border)]"
                  >
                    <Settings className="w-4 h-4" />
                    Settings
                  </Link>
                  <button
                    onClick={handleLogout}
                    className="flex items-center justify-center gap-1.5 h-10 rounded-md text-xs font-medium text-[var(--fg-muted)] border border-[var(--card-border)]"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign out
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {sidebarCollapsed && (
        <Tooltip label="Expand sidebar" position="right">
          <button
            onClick={toggleSidebar}
            className="fixed left-3 top-4 z-50 w-9 h-9 hidden lg:flex items-center justify-center rounded-md border border-[var(--card-border)] bg-[var(--card-bg)] text-[var(--fg-muted)] hover:text-[var(--foreground)]"
            aria-label="Expand sidebar"
          >
            <PanelLeftOpen className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </Tooltip>
      )}

      <StreakPanel
        isOpen={streakPanelOpen}
        onClose={() => setStreakPanelOpen(false)}
        currentStreak={streak.currentStreak}
        longestStreak={streak.longestStreak}
        isStreakActiveToday={streak.isStreakActiveToday}
        tradeDates={tradeDates}
        frozenDates={frozenDates}
        streakFreezes={streakFreezes}
        totalDays={totalDays}
        thisWeek={thisWeek}
        thisMonth={thisMonth}
        totalTrades={totalTrades}
      />
    </>
  )
}

export { ALL_ITEMS as NAV_ITEMS }
