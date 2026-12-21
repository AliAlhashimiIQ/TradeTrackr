'use client';

import React, { Fragment } from 'react';
import { Dialog as HDialog, Transition } from '@headlessui/react';
import { X } from 'lucide-react';

/** The one dialog shell: title, optional description, body, footer buttons. */
export function Dialog({ open, onClose, title, description, children, footer, size = 'md' }: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg';
}) {
  const width = { sm: 'max-w-sm', md: 'max-w-md', lg: 'max-w-2xl' }[size];
  return (
    <Transition appear show={open} as={Fragment}>
      <HDialog as="div" className="relative z-[1100]" onClose={onClose}>
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-150" enterFrom="opacity-0" enterTo="opacity-100"
          leave="ease-in duration-100" leaveFrom="opacity-100" leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-ink-950/50" />
        </Transition.Child>
        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-end justify-center p-3 sm:items-center sm:p-4">
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-200" enterFrom="opacity-0 translate-y-2" enterTo="opacity-100 translate-y-0"
              leave="ease-in duration-100" leaveFrom="opacity-100" leaveTo="opacity-0"
            >
              <HDialog.Panel className={`w-full ${width} rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] text-left shadow-xl`}>
                <div className="flex items-start justify-between gap-4 px-5 pt-5">
                  <div>
                    <HDialog.Title className="font-sans text-base font-semibold text-[var(--foreground)]">{title}</HDialog.Title>
                    {description && <div className="mt-1.5 text-sm leading-relaxed text-[var(--fg-muted)]">{description}</div>}
                  </div>
                  <button type="button" onClick={onClose} aria-label="Close" className="-mr-1.5 -mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[var(--fg-subtle)] hover:bg-[var(--hover-bg)] hover:text-[var(--foreground)]">
                    <X className="h-4 w-4" />
                  </button>
                </div>
                {children && <div className="px-5 pt-4">{children}</div>}
                <div className={`flex justify-end gap-2 px-5 pb-5 ${footer ? 'pt-5' : 'pt-1'}`}>{footer}</div>
              </HDialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </HDialog>
    </Transition>
  );
}
