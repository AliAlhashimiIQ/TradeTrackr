'use client';

import React, { useState, useEffect } from 'react';
import { Panel } from '@/components/ui/Page';
import { Trade } from '@/lib/types';
import { analyzeTradePatterns, TradeInsight } from '@/lib/ai/aiService';

interface AIInsightsProps {
  insights?: TradeInsight[];
  isLoading?: boolean;
  trades?: Trade[];
}

export default function AIInsights({ insights: initialInsights, isLoading: initialLoading, trades = [] }: AIInsightsProps) {
  const [insights, setInsights] = useState<TradeInsight[]>([]);
  const [isLoading, setIsLoading] = useState(initialLoading || false);
  const [error, setError] = useState<string | null>(null);
  
  useEffect(() => {
    // If insights are provided directly, use them
    if (initialInsights && initialInsights.length > 0) {
      setInsights(initialInsights);
      return;
    }
    
    // Otherwise, if we have trades, analyze them
    if (trades.length > 0 && !initialLoading) {
      const fetchInsights = async () => {
        setIsLoading(true);
        setError(null);
        try {
          const result = await analyzeTradePatterns(trades);
          setInsights(result);
        } catch (error) {
          console.error('Error analyzing trade patterns:', error);
          setError('The coach could not be reached. Your numbers above are not affected.');
        } finally {
          setIsLoading(false);
        }
      };
      
      fetchInsights();
    }
  }, [initialInsights, initialLoading, trades]);
  
  const body = trades.length < 10 ? (
    <p className="text-sm text-[var(--fg-muted)]">Needs at least 10 trades to find a pattern worth reading. You have {trades.length}.</p>
  ) : isLoading ? (
    <p className="text-sm text-[var(--fg-muted)]" aria-live="polite">Reading your last {Math.min(30, trades.length)} trades…</p>
  ) : error ? (
    <p className="text-sm text-[var(--fg-muted)]">{error}</p>
  ) : insights.length === 0 ? (
    <p className="text-sm text-[var(--fg-muted)]">Nothing stood out this time.</p>
  ) : (
    <ul className="grid gap-x-8 gap-y-4 md:grid-cols-2">
      {insights.map((insight, i) => (
        <li key={insight.id || i}>
          <h3 className="text-sm font-semibold text-[var(--foreground)]">{insight.title}</h3>
          <p className="mt-0.5 text-sm leading-relaxed text-[var(--fg-muted)]">{insight.description}</p>
        </li>
      ))}
    </ul>
  );

  return (
    <Panel title="Coach's notes" description="Written by AI from your last 30 trades. Check it against your own review.">
      {body}
    </Panel>
  );
}
