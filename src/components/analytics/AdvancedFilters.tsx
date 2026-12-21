'use client';

import React, { useState, useEffect } from 'react';
import { Dialog } from '@/components/ui/Dialog';
import { Trade } from '@/lib/types';

interface AdvancedFiltersProps {
  onApplyFilters: (filters: FilterOptions) => void;
  trades: Trade[];
  isOpen: boolean;
  onClose: () => void;
}

export interface FilterOptions {
  symbols: string[];
  strategies: string[];
  tradeTypes: ('Long' | 'Short')[];
  dateRange: {
    start: string | null;
    end: string | null;
  };
  profitRange: {
    min: number | null;
    max: number | null;
  };
  tags: string[];
}

const AdvancedFilters: React.FC<AdvancedFiltersProps> = ({
  onApplyFilters,
  trades,
  isOpen,
  onClose
}) => {
  // Extract unique values from trades for filter options
  const [availableSymbols, setAvailableSymbols] = useState<string[]>([]);
  const [availableStrategies, setAvailableStrategies] = useState<string[]>([]);
  const [availableTags, setAvailableTags] = useState<string[]>([]);

  // Filter state
  const [selectedSymbols, setSelectedSymbols] = useState<string[]>([]);
  const [selectedStrategies, setSelectedStrategies] = useState<string[]>([]);
  const [selectedTradeTypes, setSelectedTradeTypes] = useState<('Long' | 'Short')[]>([]);
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [minProfit, setMinProfit] = useState<string>('');
  const [maxProfit, setMaxProfit] = useState<string>('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);

  // Extract unique values from trades
  useEffect(() => {
    if (trades.length > 0) {
      const symbols = [...new Set(trades.map(trade => trade.symbol))];
      setAvailableSymbols(symbols);

      const strategies = [...new Set(trades.map(trade => trade.strategy).filter(Boolean) as string[])];
      setAvailableStrategies(strategies);

      const tags = [...new Set(trades.flatMap(trade => trade.tags || []))];
      setAvailableTags(tags);
    }
  }, [trades]);

  const handleApplyFilters = () => {
    const filters: FilterOptions = {
      symbols: selectedSymbols,
      strategies: selectedStrategies,
      tradeTypes: selectedTradeTypes,
      dateRange: {
        start: startDate || null,
        end: endDate || null,
      },
      profitRange: {
        min: minProfit ? parseFloat(minProfit) : null,
        max: maxProfit ? parseFloat(maxProfit) : null,
      },
      tags: selectedTags,
    };

    onApplyFilters(filters);
    onClose();
  };

  const handleReset = () => {
    setSelectedSymbols([]);
    setSelectedStrategies([]);
    setSelectedTradeTypes([]);
    setStartDate('');
    setEndDate('');
    setMinProfit('');
    setMaxProfit('');
    setSelectedTags([]);
  };

  const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter(i => i !== item) : [...list, item]);

  return (
    <Dialog
      open={isOpen}
      onClose={onClose}
      title="Filters"
      size="lg"
      footer={
        <>
          <button type="button" className="btn-ghost mr-auto h-9 px-3 py-0" onClick={handleReset}>Reset</button>
          <button type="button" className="btn-secondary h-9 py-0" onClick={onClose}>Cancel</button>
          <button type="button" className="btn-primary h-9 py-0" onClick={handleApplyFilters}>Apply filters</button>
        </>
      }
    >
      <div className="space-y-5">
        <Choices label="Symbols" options={availableSymbols} selected={selectedSymbols} onToggle={v => setSelectedSymbols(l => toggle(l, v))} empty="No symbols yet" />
        <Choices label="Setups" options={availableStrategies} selected={selectedStrategies} onToggle={v => setSelectedStrategies(l => toggle(l, v))} empty="No setups on your trades yet" />
        <Choices label="Side" options={['Long', 'Short'] as const} selected={selectedTradeTypes} onToggle={v => setSelectedTradeTypes(l => toggle(l, v))} />
        {availableTags.length > 0 && (
          <Choices label="Tags" options={availableTags} selected={selectedTags} onToggle={v => setSelectedTags(l => toggle(l, v))} />
        )}
        <div className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-4">
          <Field label="From"><input type="date" className="input" value={startDate} onChange={e => setStartDate(e.target.value)} /></Field>
          <Field label="To"><input type="date" className="input" value={endDate} onChange={e => setEndDate(e.target.value)} /></Field>
          <Field label="P&L from ($)"><input type="number" className="input" placeholder="-500" value={minProfit} onChange={e => setMinProfit(e.target.value)} /></Field>
          <Field label="P&L to ($)"><input type="number" className="input" placeholder="1000" value={maxProfit} onChange={e => setMaxProfit(e.target.value)} /></Field>
        </div>
      </div>
    </Dialog>
  );
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block min-w-0"><span className="mb-1.5 block text-[13px] text-[var(--fg-muted)]">{label}</span>{children}</label>;
}

function Choices<T extends string>({ label, options, selected, onToggle, empty }: {
  label: string;
  options: readonly T[];
  selected: T[];
  onToggle: (value: T) => void;
  empty?: string;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-[13px] text-[var(--fg-muted)]">{label}</legend>
      <div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto">
        {options.length === 0 && <p className="text-[13px] text-[var(--fg-subtle)]">{empty}</p>}
        {options.map(option => {
          const active = selected.includes(option);
          return (
            <button key={option} type="button" aria-pressed={active} onClick={() => onToggle(option)} className={`chip ${active ? 'chip-on' : ''}`}>
              {option}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export default AdvancedFilters;
