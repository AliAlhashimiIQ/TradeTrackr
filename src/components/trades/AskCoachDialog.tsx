'use client';

import React, { useRef, useState } from 'react';
import { PlanGate } from '@/components/billing/PlanGate';
import { Dialog } from '@/components/ui/Dialog';
import { answerTradeQuestion } from '@/lib/ai/aiService';
import { plural } from '@/lib/format';
import type { Trade } from '@/lib/types';

const SUGGESTIONS = ['Which mistake costs me the most?', 'When during the day do I trade worst?', 'Which setup should I trade more?'];

interface Turn {
  question: string;
  answer?: string;
  failed?: boolean;
}

export default function AskCoachDialog({ open, onClose, trades }: { open: boolean; onClose: () => void; trades: Trade[] }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const waiting = turns.some((t) => !t.answer && !t.failed);

  const ask = async (text: string) => {
    const question = text.trim();
    if (!question || waiting || !trades.length) return;
    setInput('');
    setTurns((list) => [...list, { question }]);
    const finish = (change: Partial<Turn>) => {
      setTurns((list) => list.map((turn, i) => (i === list.length - 1 ? { ...turn, ...change } : turn)));
      requestAnimationFrame(() => end.current?.scrollIntoView({ block: 'nearest' }));
    };
    try {
      finish({ answer: await answerTradeQuestion(trades, question) });
    } catch (error) {
      console.error('AI coach:', error);
      finish({ failed: true });
    }
  };

  return (
    <Dialog open={open} onClose={onClose} title="Ask the AI coach" description={`Reads the ${plural(trades.length, 'trade')} in your current view. It can be wrong, so check the figures it gives.`} size="lg">
      <PlanGate feature="aiCoach">
        <div className="max-h-[50vh] space-y-5 overflow-y-auto" aria-live="polite">
          {turns.length === 0 && (
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTIONS.map((s) => <button key={s} type="button" onClick={() => void ask(s)} className="chip">{s}</button>)}
            </div>
          )}
          {turns.map((turn, i) => (
            <div key={i}>
              <p className="text-sm font-semibold text-[var(--foreground)]">{turn.question}</p>
              {turn.answer ? <p className="mt-1.5 max-w-[68ch] whitespace-pre-wrap text-sm leading-relaxed text-[var(--fg-muted)]">{turn.answer}</p>
                : turn.failed ? <p className="mt-1.5 text-sm text-[var(--loss)]">The coach did not answer. <button type="button" onClick={() => { setTurns((list) => list.slice(0, -1)); setInput(turn.question); }} className="font-medium underline">Try again</button></p>
                : <p className="mt-1.5 text-sm text-[var(--fg-subtle)]">Reading your trades…</p>}
            </div>
          ))}
          <div ref={end} />
        </div>
        <form onSubmit={(e) => { e.preventDefault(); void ask(input); }} className="mt-5 flex gap-2">
          <input type="text" aria-label="Your question" maxLength={2000} value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask about your trades" className="input h-10 py-0" />
          <button type="submit" disabled={waiting || !input.trim() || !trades.length} className="btn-primary h-10 shrink-0 py-0">Ask</button>
        </form>
      </PlanGate>
    </Dialog>
  );
}
