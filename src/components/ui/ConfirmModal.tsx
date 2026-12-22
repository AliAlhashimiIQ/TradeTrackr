'use client';

import React from 'react';
import { Dialog } from '@/components/ui/Dialog';

interface ConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'info';
  isLoading?: boolean;
}

export default function ConfirmModal({
  isOpen, onClose, onConfirm, title, description,
  confirmLabel = 'Confirm', cancelLabel = 'Cancel', variant = 'info', isLoading = false,
}: ConfirmModalProps) {
  return (
    <Dialog
      open={isOpen}
      onClose={onClose}
      title={title}
      description={description}
      size="sm"
      footer={
        <>
          <button type="button" className="btn-secondary h-9 py-0" onClick={onClose} disabled={isLoading}>{cancelLabel}</button>
          <button
            type="button"
            className={`${variant === 'danger' ? 'btn-danger-solid' : 'btn-primary'} h-9 py-0`}
            onClick={onConfirm}
            disabled={isLoading}
          >
            {isLoading ? 'Working…' : confirmLabel}
          </button>
        </>
      }
    />
  );
}
