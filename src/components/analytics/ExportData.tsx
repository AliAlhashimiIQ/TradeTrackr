'use client';

import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { Dialog } from '@/components/ui/Dialog';
import { Segmented } from '@/components/ui/Page';
import { localDay, plural } from '@/lib/format';
import { Trade } from '@/lib/types';
import { 
  PerformanceMetrics, 
  TimeSeriesPerformance, 
  TradeDistribution,
  MonthlyPerformance,
  StrategyPerformance,
  SymbolPerformance,
  TradeTypePerformance,
  HeatmapData
} from '@/lib/tradeMetrics';

interface ExportDataProps {
  isOpen: boolean;
  onClose: () => void;
  trades: Trade[];
  metrics: PerformanceMetrics | null;
  equityCurveData: TimeSeriesPerformance[];
  distributionData: TradeDistribution[];
  monthlyData: MonthlyPerformance[];
  strategyData: StrategyPerformance[];
  symbolData: SymbolPerformance[];
  tradeTypeData: TradeTypePerformance[];
  heatmapData: HeatmapData[];
}

type ExportFormat = 'csv' | 'json';
type ExportDataType = 'trades' | 'metrics' | 'equityCurve' | 'distribution' | 'monthly' | 'strategy' | 'symbol' | 'tradeType' | 'heatmap';

const DATA_TYPES: { id: ExportDataType; label: string }[] = [
  { id: 'trades', label: 'Trades' },
  { id: 'metrics', label: 'Key figures' },
  { id: 'equityCurve', label: 'Equity curve' },
  { id: 'monthly', label: 'Months' },
  { id: 'strategy', label: 'Setups' },
  { id: 'symbol', label: 'Symbols' },
  { id: 'tradeType', label: 'Long and short' },
  { id: 'distribution', label: 'Result sizes' },
  { id: 'heatmap', label: 'Day and hour' },
];

const ExportData: React.FC<ExportDataProps> = ({
  isOpen,
  onClose,
  trades,
  metrics,
  equityCurveData,
  distributionData,
  monthlyData,
  strategyData,
  symbolData,
  tradeTypeData,
  heatmapData
}) => {
  const [exportFormat, setExportFormat] = useState<ExportFormat>('csv');
  const [selectedDataTypes, setSelectedDataTypes] = useState<ExportDataType[]>(['trades']);
  const [isExporting, setIsExporting] = useState(false);

  const handleToggleDataType = (dataType: ExportDataType) => {
    if (selectedDataTypes.includes(dataType)) {
      setSelectedDataTypes(selectedDataTypes.filter(type => type !== dataType));
    } else {
      setSelectedDataTypes([...selectedDataTypes, dataType]);
    }
  };

  const allSelected = selectedDataTypes.length === DATA_TYPES.length;

  const convertToCSV = (data: any[]): string => {
    if (data.length === 0) return '';
    
    // Get headers from first object
    const headers = Object.keys(data[0]);
    
    // Create CSV header row
    const headerRow = headers.join(',');
    
    // Create data rows
    const rows = data.map(item => {
      return headers.map(header => {
        const value = item[header];
        // Handle arrays, objects, and special characters
        if (value === null || value === undefined) {
          return '';
        } else if (typeof value === 'object') {
          return `"${JSON.stringify(value).replace(/"/g, '""')}"`;
        } else if (typeof value === 'string') {
          return `"${value.replace(/"/g, '""')}"`;
        }
        return value;
      }).join(',');
    });
    
    // Combine header and rows
    return [headerRow, ...rows].join('\n');
  };

  const downloadCSV = (data: any[], filename: string) => {
    const csv = convertToCSV(data);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    
    const url = URL.createObjectURL(blob);
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    link.setAttribute('href', url);
    link.setAttribute('download', `${filename}.csv`);
    link.style.visibility = 'hidden';
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const downloadJSON = (data: any, filename: string) => {
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const link = document.createElement('a');
    
    const url = URL.createObjectURL(blob);
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    link.setAttribute('href', url);
    link.setAttribute('download', `${filename}.json`);
    link.style.visibility = 'hidden';
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExport = async () => {
    setIsExporting(true);
    
    try {
      // Create a timestamp for filenames
      const timestamp = localDay(Date.now());
      
      // Export each selected data type
      for (const dataType of selectedDataTypes) {
        let data;
        let filename = `tradetrackr-${dataType}-${timestamp}`;
        
        switch (dataType) {
          case 'trades':
            data = trades;
            break;
          case 'metrics':
            data = metrics ? [metrics] : [];
            break;
          case 'equityCurve':
            data = equityCurveData;
            break;
          case 'distribution':
            data = distributionData;
            break;
          case 'monthly':
            data = monthlyData;
            break;
          case 'strategy':
            data = strategyData;
            break;
          case 'symbol':
            data = symbolData;
            break;
          case 'tradeType':
            data = tradeTypeData;
            break;
          case 'heatmap':
            data = heatmapData;
            break;
        }
        
        if (data) {
          if (exportFormat === 'csv') {
            downloadCSV(Array.isArray(data) ? data : [data], filename);
          } else if (exportFormat === 'json') {
            downloadJSON(data, filename);
          }
          
          // Add a small delay between downloads to avoid browser issues
          await new Promise(resolve => setTimeout(resolve, 300));
        }
      }
      
      onClose();
    } catch (error) {
      console.error('Error exporting data:', error);
      toast.error('The export did not finish. Try again.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Dialog
      open={isOpen}
      onClose={onClose}
      title="Export data"
      description={`${plural(trades.length, 'trade')} in the current view. Each item downloads as its own file.`}
      footer={
        <>
          <button type="button" className="btn-secondary h-9 py-0" onClick={onClose}>Cancel</button>
          <button type="button" className="btn-primary h-9 py-0" onClick={handleExport} disabled={selectedDataTypes.length === 0 || isExporting}>
            {isExporting ? 'Exporting…' : `Export ${plural(selectedDataTypes.length, 'file')}`}
          </button>
        </>
      }
    >
      <div className="flex items-center justify-between">
        <Segmented label="File format" options={[{ value: 'csv', label: 'CSV' }, { value: 'json', label: 'JSON' }]} value={exportFormat} onChange={setExportFormat} />
        <button type="button" onClick={() => setSelectedDataTypes(allSelected ? [] : DATA_TYPES.map(d => d.id))} className="text-[13px] font-medium text-brand-700 hover:underline dark:text-brand-400">
          {allSelected ? 'Clear all' : 'Select all'}
        </button>
      </div>
      <div className="mt-4 grid grid-cols-1 gap-x-6 sm:grid-cols-2">
        {DATA_TYPES.map(({ id, label }) => (
          <label key={id} className="flex cursor-pointer items-center gap-2.5 py-2 text-sm text-[var(--foreground)]">
            <input type="checkbox" className="h-4 w-4 rounded" checked={selectedDataTypes.includes(id)} onChange={() => handleToggleDataType(id)} />
            {label}
          </label>
        ))}
      </div>
    </Dialog>
  );
};

export default ExportData;
