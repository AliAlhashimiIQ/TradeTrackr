import React from 'react'
import { PageShell } from '@/components/ui/Page'

/** Placeholders shaped like the page they stand in for, so nothing jumps when data lands. */

function Bone({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded bg-[var(--surface-3)] motion-reduce:animate-none ${className}`} />
}

function Loading({ children }: { children: React.ReactNode }) {
  return (
    <PageShell>
      <div role="status" className="space-y-5">
        <span className="sr-only">Loading</span>
        {children}
      </div>
    </PageShell>
  )
}

function HeaderBones({ actions = 2 }: { actions?: number }) {
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="space-y-2.5">
        <Bone className="h-8 w-52" />
        <Bone className="h-4 w-72 max-w-full" />
      </div>
      <div className="flex gap-2">
        {Array.from({ length: actions }, (_, i) => <Bone key={i} className="h-9 w-28 rounded-md" />)}
      </div>
    </div>
  )
}

function StripBones({ cells = 5 }: { cells?: number }) {
  return (
    <div className="panel grid grid-cols-2 gap-x-6 gap-y-5 p-5 sm:grid-cols-3 lg:grid-flow-col lg:auto-cols-fr lg:grid-cols-none">
      {Array.from({ length: cells }, (_, i) => (
        <div key={i} className="space-y-2.5">
          <Bone className="h-3 w-16" />
          <Bone className="h-6 w-24" />
        </div>
      ))}
    </div>
  )
}

function PanelBones({ className = 'h-80', lines = 0 }: { className?: string; lines?: number }) {
  return (
    <div className={`panel overflow-hidden p-5 ${className}`}>
      <Bone className="h-4 w-32" />
      {lines > 0
        ? <div className="mt-5 space-y-5">{Array.from({ length: lines }, (_, i) => <Bone key={i} className="h-4 w-full" />)}</div>
        : <Bone className="mt-5 h-[calc(100%-2.25rem)] w-full" />}
    </div>
  )
}

export function DashboardSkeleton() {
  return (
    <Loading>
      <HeaderBones />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <PanelBones className="h-[440px]" />
        <PanelBones className="h-[440px]" lines={8} />
      </div>
      <StripBones />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <PanelBones className="h-96" lines={8} />
        <PanelBones className="h-96" />
      </div>
    </Loading>
  )
}

export function AnalyticsSkeleton() {
  return (
    <Loading>
      <HeaderBones actions={3} />
      <StripBones cells={3} />
      <PanelBones className="h-[400px]" />
      <StripBones cells={4} />
      <div className="grid gap-5 lg:grid-cols-2">
        <PanelBones />
        <PanelBones />
      </div>
    </Loading>
  )
}

export function TradesListSkeleton() {
  return (
    <Loading>
      <HeaderBones />
      <StripBones cells={4} />
      <PanelBones className="h-[640px]" lines={14} />
    </Loading>
  )
}

export function CalendarSkeleton() {
  return (
    <Loading>
      <HeaderBones />
      <StripBones />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <PanelBones className="h-[600px]" />
        <PanelBones className="h-80" lines={5} />
      </div>
    </Loading>
  )
}

export function PlaybookSkeleton() {
  return (
    <Loading>
      <HeaderBones actions={1} />
      <div className="grid gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
        <PanelBones className="h-72" lines={5} />
        <PanelBones className="h-[560px]" lines={10} />
      </div>
    </Loading>
  )
}

/** Sits inside the journal page, which draws its own header. */
export function JournalSkeleton() {
  return (
    <div role="status" className="space-y-5">
      <span className="sr-only">Loading</span>
      <PanelBones className="h-40" lines={2} />
      <PanelBones className="h-96" lines={7} />
    </div>
  )
}

export function SettingsSkeleton() {
  return (
    <Loading>
      <HeaderBones actions={0} />
      <div className="grid gap-5 lg:grid-cols-[220px_minmax(0,1fr)]">
        <PanelBones className="h-64" lines={5} />
        <PanelBones className="h-96" lines={7} />
      </div>
    </Loading>
  )
}
