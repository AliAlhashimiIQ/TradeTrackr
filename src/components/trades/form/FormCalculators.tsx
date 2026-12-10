import React from 'react';
import { Trade } from '@/lib/types';

interface FormCalculatorsProps {
  formData: Partial<Trade>;
  isForex: boolean;
  errors: Record<string, string>;
  onChange: (field: string, value: unknown) => void;
}

export const FormCalculators: React.FC<FormCalculatorsProps> = ({
  formData,
  isForex,
  errors,
  onChange,
}) => {
  const handleChange = (field: string, value: unknown) => {
    onChange(field, value);
  };

  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <h2 className="text-[15px] font-semibold text-[var(--foreground)]">Trade details</h2>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--card-border)] px-4 py-3 transition-colors focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/20">
          <label htmlFor="form-entry-price" className="text-[13px] font-medium text-[var(--fg-muted)] block mb-1.5 cursor-pointer">Entry price</label>
          <input
            id="form-entry-price"
            type="number"
            step="any"
            value={formData.entry_price ?? ''}
            onChange={e => handleChange('entry_price', e.target.value)}
            placeholder="0.00"
            className={`w-full px-0 bg-transparent text-gray-900 dark:text-white text-xl font-bold font-mono tabular-nums placeholder-gray-400 dark:placeholder-gray-700 focus:outline-none ${errors.entry_price ? 'text-red-500 dark:text-red-400' : ''}`}
          />
          {errors.entry_price && <p className="text-xs text-red-500 mt-1" role="alert">{errors.entry_price}</p>}
        </div>
        <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--card-border)] px-4 py-3 transition-colors focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/20">
          <label htmlFor="form-exit-price" className="text-[13px] font-medium text-[var(--fg-muted)] block mb-1.5 cursor-pointer">Exit price</label>
          <input
            id="form-exit-price"
            type="number"
            step="any"
            value={formData.exit_price ?? ''}
            onChange={e => handleChange('exit_price', e.target.value)}
            placeholder="0.00"
            className={`w-full px-0 bg-transparent text-gray-900 dark:text-white text-xl font-bold font-mono tabular-nums placeholder-gray-400 dark:placeholder-gray-700 focus:outline-none ${errors.exit_price ? 'text-red-500 dark:text-red-400' : ''}`}
          />
          {errors.exit_price && <p className="text-xs text-red-500 mt-1" role="alert">{errors.exit_price}</p>}
        </div>
        <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--card-border)] px-4 py-3 transition-colors focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/20">
          <label htmlFor="form-quantity" className="text-[13px] font-medium text-[var(--fg-muted)] block mb-1.5 cursor-pointer">{isForex ? 'Lots' : 'Quantity'}</label>
          <input
            id="form-quantity"
            type="number"
            step="any"
            value={isForex ? (formData.lots ?? '') : (formData.quantity ?? '')}
            onChange={e => handleChange(isForex ? 'lots' : 'quantity', e.target.value)}
            placeholder={isForex ? "0.01" : "1.0"}
            className={`w-full px-0 bg-transparent text-gray-900 dark:text-white text-xl font-bold font-mono tabular-nums placeholder-gray-400 dark:placeholder-gray-700 focus:outline-none ${errors.quantity ? 'text-red-500 dark:text-red-400' : ''}`}
          />
          {errors.quantity && <p className="text-xs text-red-500 mt-1" role="alert">{errors.quantity}</p>}
        </div>
        <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--card-border)] px-4 py-3 transition-colors focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/20">
          <label htmlFor="form-pips" className="text-[13px] font-medium text-[var(--fg-muted)] block mb-1.5 cursor-pointer">Pips</label>
          <div className="flex items-center">
            <input
              id="form-pips"
              type="number"
              step="any"
              value={formData.pips ?? ''}
              onChange={e => handleChange('pips', e.target.value)}
              placeholder="0.0"
              className="w-full px-0 bg-transparent text-[var(--foreground)] text-xl font-bold font-mono tabular-nums placeholder-gray-400 dark:placeholder-gray-700 focus:outline-none"
            />
            <span className="text-[13px] font-medium text-[var(--fg-subtle)] ml-1" aria-hidden="true">pips</span>
          </div>
        </div>
      </div>
      <div className="mt-3 bg-[var(--card-bg)] rounded-xl border border-[var(--card-border)] px-4 py-3 transition-colors focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/20">
        <label htmlFor="form-entry-date" className="text-[13px] font-medium text-[var(--fg-muted)] block mb-1.5 cursor-pointer">Date</label>
        <input
          id="form-entry-date"
          type="date"
          value={formData.entry_time || ''}
          onChange={e => { handleChange('entry_time', e.target.value); handleChange('exit_time', e.target.value); }}
          className={`w-full px-0 bg-transparent text-gray-900 dark:text-white text-base font-medium focus:outline-none dark:[color-scheme:dark] ${errors.entry_time ? 'text-red-500 dark:text-red-400' : ''}`}
        />
        {errors.entry_time && <p className="text-xs text-red-500 mt-1" role="alert">{errors.entry_time}</p>}
      </div>
    </div>
  );
};
