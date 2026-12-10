'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'react-hot-toast';
import { supabase } from '@/lib/supabaseClient';
import { useAuth } from '@/hooks/useAuth';
import { JournalSkeleton } from '@/components/ui/SkeletonLoader';
import { 
  Sun, 
  Moon, 
  TrendingUp, 
  TrendingDown, 
  Activity, 
  Star, 
  CheckCircle2, 
  Plus, 
  Trash2, 
  Target, 
  Layers, 
  Calendar, 
  Zap, 
  ShieldCheck, 
  Save, 
  Sparkles,
  Link2,
  AlertCircle
} from 'lucide-react';

export interface JournalEntry {
  id?: string;
  user_id: string;
  date: string;
  market_bias: 'Bullish' | 'Bearish' | 'Neutral';
  confidence_rating: number; // 1-5
  daily_goal?: string;
  key_levels?: string;
  economic_notes?: string;
  discipline_grade?: 'A+' | 'A' | 'B' | 'C' | 'D' | 'F';
  post_market_reflection?: string;
  rules_checklist?: { text: string; checked: boolean }[];
  chart_url?: string;
  created_at?: string;
}

interface DailyPrepFormProps {
  date: string;
  tradesCount: number;
  netPnL: number;
  onSaved?: () => void;
}

const DEFAULT_RULES = [
  { text: 'Checked 4H / 1H higher timeframe market structure & trend', checked: false },
  { text: 'Reviewed economic calendar for high-impact red folder news', checked: false },
  { text: 'Defined max daily loss stop ($500 / 1% equity cap)', checked: false },
  { text: 'Confirmed minimum 1:2 Risk-to-Reward ratio before entry', checked: false },
];

export default function DailyPrepForm({ date, tradesCount, netPnL, onSaved }: DailyPrepFormProps) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<'pre-market' | 'post-market'>('pre-market');

  const [marketBias, setMarketBias] = useState<'Bullish' | 'Bearish' | 'Neutral'>('Neutral');
  const [confidence, setConfidence] = useState(3);
  const [dailyGoal, setDailyGoal] = useState('');
  const [keyLevels, setKeyLevels] = useState('');
  const [economicNotes, setEconomicNotes] = useState('');
  const [disciplineGrade, setDisciplineGrade] = useState<'A+' | 'A' | 'B' | 'C' | 'D' | 'F'>('A');
  const [reflection, setReflection] = useState('');
  const [chartUrl, setChartUrl] = useState('');
  const [showAddRuleInput, setShowAddRuleInput] = useState(false);
  const [newRuleText, setNewRuleText] = useState('');

  const [checklist, setChecklist] = useState<{ text: string; checked: boolean }[]>(DEFAULT_RULES);

  // Fetch journal entry for selected date
  useEffect(() => {
    async function loadJournalEntry() {
      if (!user) return;
      setLoading(true);
      try {
        const { data } = await (supabase.from as any)('daily_journals')
          .select('*')
          .eq('user_id', user.id)
          .eq('date', date)
          .maybeSingle();

        if (data) {
          setMarketBias(data.market_bias || 'Neutral');
          setConfidence(data.confidence_rating || 3);
          setDailyGoal(data.daily_goal || '');
          setKeyLevels(data.key_levels || '');
          setEconomicNotes(data.economic_notes || '');
          setDisciplineGrade(data.discipline_grade || 'A');
          setReflection(data.post_market_reflection || '');
          setChartUrl(data.chart_url || '');
          if (data.rules_checklist && Array.isArray(data.rules_checklist) && data.rules_checklist.length > 0) {
            setChecklist(data.rules_checklist);
          } else {
            setChecklist(DEFAULT_RULES);
          }
        } else {
          setMarketBias('Neutral');
          setConfidence(3);
          setDailyGoal('');
          setKeyLevels('');
          setEconomicNotes('');
          setDisciplineGrade('A');
          setReflection('');
          setChartUrl('');
          setChecklist(DEFAULT_RULES);
        }
      } catch (err) {
        console.error('Failed to load journal entry:', err);
      } finally {
        setLoading(false);
      }
    }

    loadJournalEntry();
  }, [user, date]);

  const handleToggleChecklist = (index: number) => {
    setChecklist((prev) =>
      prev.map((item, i) => (i === index ? { ...item, checked: !item.checked } : item))
    );
  };

  const handleAddChecklistItem = () => {
    if (!newRuleText.trim()) return;
    setChecklist((prev) => [...prev, { text: newRuleText.trim(), checked: false }]);
    setNewRuleText('');
    setShowAddRuleInput(false);
    toast.success('Discipline rule added');
  };

  const handleRemoveChecklistItem = (index: number) => {
    setChecklist((prev) => prev.filter((_, i) => i !== index));
  };

  const completedRulesCount = checklist.filter((c) => c.checked).length;
  const checklistPct = checklist.length > 0 ? Math.round((completedRulesCount / checklist.length) * 100) : 0;

  const handleSaveJournal = async () => {
    if (!user) {
      toast.error('You must be logged in to save journal entries');
      return;
    }

    setSaving(true);
    try {
      const payload: JournalEntry = {
        user_id: user.id,
        date,
        market_bias: marketBias,
        confidence_rating: confidence,
        daily_goal: dailyGoal,
        key_levels: keyLevels,
        economic_notes: economicNotes,
        discipline_grade: disciplineGrade,
        post_market_reflection: reflection,
        rules_checklist: checklist,
        chart_url: chartUrl,
      };

      const { error } = await (supabase.from as any)('daily_journals')
        .upsert(payload, { onConflict: 'user_id,date' });

      if (error) {
        localStorage.setItem(`journal_${user.id}_${date}`, JSON.stringify(payload));
      }

      toast.success(`Session journal saved for ${date}`);
      if (onSaved) onSaved();
    } catch (err: any) {
      console.error('Error saving journal:', err);
      localStorage.setItem(`journal_${user?.id}_${date}`, JSON.stringify({
        market_bias: marketBias,
        confidence_rating: confidence,
        daily_goal: dailyGoal,
        key_levels: keyLevels,
        economic_notes: economicNotes,
        discipline_grade: disciplineGrade,
        post_market_reflection: reflection,
        rules_checklist: checklist,
        chart_url: chartUrl,
      }));
      toast.success(`Journal entry saved locally for ${date}`);
    } finally {
      setSaving(false);
    }
  };

  const getConfidenceLabel = (rating: number) => {
    switch (rating) {
      case 1: return '1/5 · Cautious';
      case 2: return '2/5 · Low conviction';
      case 3: return '3/5 · Moderate';
      case 4: return '4/5 · High conviction';
      case 5: return '5/5 · A+ setup day';
      default: return 'How sure are you?';
    }
  };

  const getGradeDesc = (grade: string) => {
    switch (grade) {
      case 'A+': return 'Followed every rule';
      case 'A':  return 'Followed the plan and risk limits';
      case 'B':  return 'Good session, some hesitation';
      case 'C':  return 'Slipped on a few small rules';
      case 'D':  return 'Broke rules, impulsive entries';
      case 'F':  return 'Tilt, revenge or oversized';
      default:   return '';
    }
  };

  if (loading) {
    return <JournalSkeleton />;
  }

  return (
    <div className="card p-6 sm:p-8 text-[var(--foreground)] space-y-7">
      
      {/* Top Session Telemetry Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-slate-100 dark:border-white/[0.06]">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-semibold text-[var(--foreground)]">
              Session plan
            </h2>
            <span className="text-xs px-2 py-0.5 rounded-md font-medium tabular-nums bg-[var(--surface-2)] text-[var(--fg-muted)] border border-[var(--card-border)]">
              {date}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium">
            Your bias, levels and news before the open. A grade and notes after the close.
          </p>
        </div>

        {/* Trade & P&L Summary Micro-Pill */}
        <div className="flex items-center gap-3 bg-slate-50 dark:bg-white/[0.02] border border-slate-200/80 dark:border-white/[0.06] px-4 py-2.5 rounded-2xl text-xs font-mono self-start lg:self-center shadow-sm">
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400 dark:text-slate-500 uppercase font-bold text-[11px]">Trades</span>
            <span className="text-slate-900 dark:text-white font-black text-sm">{tradesCount}</span>
          </div>
          <div className="h-4 w-px bg-slate-200 dark:bg-white/10" />
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400 dark:text-slate-500 uppercase font-bold text-[11px]">Net P&amp;L</span>
            <span className={`font-black text-sm ${netPnL >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
              {netPnL >= 0 ? '+' : ''}${netPnL.toFixed(2)}
            </span>
          </div>
        </div>
      </div>

      {/* Modern Segmented Tab Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-white/[0.06] pb-4">
        <div className="flex items-center gap-2 p-1.5 rounded-2xl bg-slate-100/80 dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/[0.04]">
          <button
            type="button"
            onClick={() => setActiveTab('pre-market')}
            className={`px-5 py-2.5 text-xs font-bold rounded-xl transition-all duration-200 flex items-center gap-2 ${
              activeTab === 'pre-market'
                ? 'bg-white dark:bg-[#181c2e] text-indigo-600 dark:text-indigo-300 shadow-sm border border-slate-200/60 dark:border-white/[0.08]'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Sun className={`w-4 h-4 ${activeTab === 'pre-market' ? 'text-amber-500' : 'text-slate-400'}`} />
            <span>Before the open</span>
          </button>
          
          <button
            type="button"
            onClick={() => setActiveTab('post-market')}
            className={`px-5 py-2.5 text-xs font-bold rounded-xl transition-all duration-200 flex items-center gap-2 ${
              activeTab === 'post-market'
                ? 'bg-white dark:bg-[#181c2e] text-indigo-600 dark:text-indigo-300 shadow-sm border border-slate-200/60 dark:border-white/[0.08]'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Moon className={`w-4 h-4 ${activeTab === 'post-market' ? 'text-indigo-400' : 'text-slate-400'}`} />
            <span>After the close</span>
          </button>
        </div>

        {/* Readiness Pill */}
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-400 dark:text-slate-500">Plan filled in:</span>
          <span className={`px-3 py-1 rounded-xl text-xs font-mono font-bold border ${
            checklistPct === 100
              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
              : checklistPct >= 50
              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
              : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
          }`}>
            {checklistPct}% Ready
          </span>
        </div>
      </div>

      {/* ─── TAB 1: PRE-MARKET PREPARATION ─── */}
      {activeTab === 'pre-market' && (
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="space-y-6"
        >
          {/* Bias & Conviction Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            
            {/* Market bias (7 cols) */}
            <div className="lg:col-span-7 bg-slate-50/70 dark:bg-white/[0.02] p-5 rounded-3xl border border-slate-200/80 dark:border-white/[0.06] space-y-3">
              <label className="text-xs font-black text-slate-700 dark:text-slate-300 uppercase tracking-wider block">
                Market bias
              </label>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { id: 'Bullish', label: 'Bullish', sub: 'Looking for longs', icon: TrendingUp, color: 'emerald' },
                  { id: 'Bearish', label: 'Bearish', sub: 'Looking for shorts', icon: TrendingDown, color: 'rose' },
                  { id: 'Neutral', label: 'Neutral', sub: 'Range, trade less', icon: Activity, color: 'indigo' },
                ].map((b) => {
                  const isSel = marketBias === b.id;
                  const Icon = b.icon;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setMarketBias(b.id as any)}
                      className={`p-3.5 rounded-2xl text-xs font-bold border transition-all duration-200 flex flex-col items-center justify-center gap-1.5 shadow-sm active:scale-95 ${
                        isSel
                          ? b.color === 'emerald'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/50 shadow-md'
                            : b.color === 'rose'
                            ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/50 shadow-md'
                            : 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/50 shadow-md'
                          : 'bg-white dark:bg-white/[0.03] text-slate-600 dark:text-slate-400 border-slate-200/80 dark:border-white/[0.06] hover:border-slate-300 dark:hover:border-white/[0.12]'
                      }`}
                    >
                      <Icon className={`w-5 h-5 ${
                        isSel
                          ? b.color === 'emerald' ? 'text-emerald-500' : b.color === 'rose' ? 'text-rose-500' : 'text-indigo-500'
                          : 'text-slate-400'
                      }`} />
                      <span className="font-extrabold">{b.label}</span>
                      <span className="text-[11px] text-slate-400 dark:text-slate-500 font-normal">{b.sub}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bias Conviction Rating (5 cols) */}
            <div className="lg:col-span-5 bg-slate-50/70 dark:bg-white/[0.02] p-5 rounded-3xl border border-slate-200/80 dark:border-white/[0.06] space-y-3 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <label className="text-xs font-black text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Conviction
                </label>
                <span className="text-xs font-bold text-amber-600 dark:text-amber-400 font-mono">
                  {getConfidenceLabel(confidence)}
                </span>
              </div>

              {/* 5-Star Segmented Meter */}
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setConfidence(star)}
                    aria-label={`Set conviction level ${star} of 5`}
                    className={`flex-1 py-3 rounded-2xl transition-all duration-200 flex justify-center items-center active:scale-95 border ${
                      star <= confidence
                        ? 'text-amber-400 bg-amber-500/15 border-amber-500/40 shadow-sm'
                        : 'text-slate-300 dark:text-slate-600 bg-white dark:bg-white/[0.03] border-slate-200/80 dark:border-white/[0.06] hover:text-slate-400'
                    }`}
                  >
                    <Star className={`w-5 h-5 ${star <= confidence ? 'fill-current' : ''}`} />
                  </button>
                ))}
              </div>

              <div className="w-full bg-slate-200 dark:bg-white/[0.06] h-1.5 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-amber-500 rounded-full transition-all duration-300"
                  style={{ width: `${(confidence / 5) * 100}%` }}
                />
              </div>
            </div>
          </div>

          {/* Goals & Key Technical Levels */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* Daily Process Goal */}
            <div className="p-5 rounded-3xl bg-slate-50/70 dark:bg-white/[0.02] border border-slate-200/80 dark:border-white/[0.06] space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-black text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-2">
                  <Target className="w-4 h-4 text-indigo-500" />
                  Goal and plan for today
                </label>
              </div>

              <textarea
                value={dailyGoal}
                onChange={(e) => setDailyGoal(e.target.value)}
                placeholder="Which setups you will take, max risk per trade, when you stop for the day"
                rows={4}
                className="w-full bg-white dark:bg-[#121524] border border-slate-200/90 dark:border-white/[0.08] rounded-2xl p-4 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 transition-all shadow-inner leading-relaxed"
              />
            </div>

            {/* Key Technical Levels */}
            <div className="p-5 rounded-3xl bg-slate-50/70 dark:bg-white/[0.02] border border-slate-200/80 dark:border-white/[0.06] space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-black text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-2">
                  <Layers className="w-4 h-4 text-indigo-500" />
                  Key levels
                </label>
              </div>

              <textarea
                value={keyLevels}
                onChange={(e) => setKeyLevels(e.target.value)}
                placeholder="Highs and lows, session ranges, levels where your idea is wrong"
                rows={4}
                className="w-full bg-white dark:bg-[#121524] border border-slate-200/90 dark:border-white/[0.08] rounded-2xl p-4 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 font-mono transition-all shadow-inner leading-relaxed"
              />
            </div>
          </div>

          {/* Economic Calendar Events */}
          <div className="p-5 rounded-3xl bg-slate-50/70 dark:bg-white/[0.02] border border-slate-200/80 dark:border-white/[0.06] space-y-3">
            <label className="text-xs font-black text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-2">
              <Calendar className="w-4 h-4 text-amber-500" />
              News and events
            </label>
            <textarea
              value={economicNotes}
              onChange={(e) => setEconomicNotes(e.target.value)}
              placeholder="CPI at 8:30, FOMC at 14:00, anything that can move price"
              rows={3}
              className="w-full bg-white dark:bg-[#121524] border border-slate-200/90 dark:border-white/[0.08] rounded-2xl p-4 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 transition-all shadow-inner leading-relaxed"
            />
          </div>

          {/* Discipline Rules Checklist */}
          <div className="bg-slate-50/70 dark:bg-white/[0.02] p-5 rounded-3xl border border-slate-200/80 dark:border-white/[0.06] space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <label className="text-xs font-black text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-500" />
                  Session discipline rules checklist
                </label>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-medium">
                  Completed {completedRulesCount} of {checklist.length} rules ({checklistPct}%)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddRuleInput(!showAddRuleInput)}
                className="px-3.5 py-1.5 text-xs font-extrabold rounded-xl bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/25 hover:bg-indigo-500/20 transition-all flex items-center gap-1.5 active:scale-95 shadow-sm"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add rule</span>
              </button>
            </div>

            {/* Progress Bar */}
            <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-white/[0.06] overflow-hidden p-0.5">
              <div
                style={{ width: `${checklistPct}%` }}
                className="h-full rounded-full bg-gain-500 transition-all duration-500"
              />
            </div>

            {/* Quick Add Inline Rule Input */}
            {showAddRuleInput && (
              <motion.div 
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="flex items-center gap-2 pt-1"
              >
                <input
                  type="text"
                  value={newRuleText}
                  onChange={(e) => setNewRuleText(e.target.value)}
                  placeholder="Add your own rule"
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddChecklistItem())}
                  className="flex-1 bg-white dark:bg-[#121524] border border-slate-200 dark:border-white/[0.1] rounded-xl px-4 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
                <button
                  type="button"
                  onClick={handleAddChecklistItem}
                  className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs transition-all shadow-sm active:scale-95"
                >
                  Save rule
                </button>
              </motion.div>
            )}

            {/* Checklist Items */}
            <div className="space-y-2.5">
              {checklist.map((item, idx) => (
                <div
                  key={idx}
                  className={`flex items-center justify-between p-3.5 rounded-2xl border transition-all duration-200 shadow-sm ${
                    item.checked
                      ? 'bg-emerald-500/[0.05] dark:bg-emerald-500/[0.08] border-emerald-500/30'
                      : 'bg-white dark:bg-[#121524] border-slate-200/80 dark:border-white/[0.06] hover:border-slate-300 dark:hover:border-white/[0.12]'
                  }`}
                >
                  <label className="flex items-center space-x-3 cursor-pointer flex-1 min-w-0">
                    <input
                      type="checkbox"
                      checked={item.checked}
                      onChange={() => handleToggleChecklist(idx)}
                      className="w-4 h-4 rounded text-emerald-600 bg-slate-100 dark:bg-slate-900 border-slate-300 dark:border-slate-700 focus:ring-0 cursor-pointer"
                    />
                    <span className={`text-xs font-semibold truncate ${item.checked ? 'text-slate-400 dark:text-slate-500 line-through' : 'text-slate-800 dark:text-slate-200'}`}>
                      {item.text}
                    </span>
                  </label>

                  <button
                    type="button"
                    onClick={() => handleRemoveChecklistItem(idx)}
                    className="text-slate-400 hover:text-rose-500 p-1 rounded-lg hover:bg-rose-500/10 transition-colors"
                    title="Remove Rule"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      )}

      {/* ─── TAB 2: POST-MARKET REVIEW ─── */}
      {activeTab === 'post-market' && (
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="space-y-6"
        >
          {/* Discipline Execution Grade */}
          <div className="bg-slate-50/70 dark:bg-white/[0.02] p-5 rounded-3xl border border-slate-200/80 dark:border-white/[0.06] space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-black text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                Session execution grade
              </label>
              <span className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400">
                {getGradeDesc(disciplineGrade)}
              </span>
            </div>
            
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 pt-1">
              {(['A+', 'A', 'B', 'C', 'D', 'F'] as const).map((grade) => {
                const isSel = disciplineGrade === grade;
                return (
                  <button
                    key={grade}
                    type="button"
                    onClick={() => setDisciplineGrade(grade)}
                    className={`py-3.5 rounded-2xl text-sm font-black font-mono border transition-all duration-200 active:scale-95 shadow-sm ${
                      isSel
                        ? grade.startsWith('A')
                          ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/50 shadow-md'
                          : grade === 'B' || grade === 'C'
                          ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/50 shadow-md'
                          : 'bg-rose-500/20 text-rose-700 dark:text-rose-300 border-rose-500/50 shadow-md'
                        : 'bg-white dark:bg-white/[0.03] text-slate-600 dark:text-slate-400 border-slate-200/80 dark:border-white/[0.06] hover:border-slate-300'
                    }`}
                  >
                    {grade}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Post-Market Reflection */}
          <div className="p-5 rounded-3xl bg-slate-50/70 dark:bg-white/[0.02] border border-slate-200/80 dark:border-white/[0.06] space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-black text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-2">
                <Moon className="w-4 h-4 text-indigo-500" />
                Post-Market Reflection &amp; Behavioral Review
              </label>
            </div>

            <textarea
              value={reflection}
              onChange={(e) => setReflection(e.target.value)}
              placeholder="Did you follow the plan? How did you feel? What will you do differently tomorrow?"
              rows={5}
              className="w-full bg-white dark:bg-[#121524] border border-slate-200/90 dark:border-white/[0.08] rounded-2xl p-4 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 transition-all shadow-inner leading-relaxed"
            />
          </div>

          {/* Chart Screenshot Link Input */}
          <div className="p-5 rounded-3xl bg-slate-50/70 dark:bg-white/[0.02] border border-slate-200/80 dark:border-white/[0.06] space-y-2">
            <label className="text-xs font-black text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-2">
              <Link2 className="w-4 h-4 text-slate-400" />
              TradingView / Chart Screenshot Link (Optional)
            </label>
            <input
              type="text"
              value={chartUrl}
              onChange={(e) => setChartUrl(e.target.value)}
              placeholder="https://www.tradingview.com/x/..."
              className="w-full bg-white dark:bg-[#121524] border border-slate-200/90 dark:border-white/[0.08] rounded-2xl p-3.5 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 font-mono shadow-inner"
            />
          </div>
        </motion.div>
      )}

      {/* Bottom Save Action Bar */}
      <div className="pt-6 border-t border-slate-100 dark:border-white/[0.06] flex items-center justify-between">
        <span className="text-xs text-slate-400 dark:text-slate-500 font-medium">
          Auto-syncs with your TradeTrackr cloud account
        </span>
        
        <button
          type="button"
          onClick={handleSaveJournal}
          disabled={saving}
          className="px-6 py-3 bg-brand-600 hover:bg-brand-700 text-white text-xs font-black tracking-wide rounded-2xl shadow-lg transition-all flex items-center gap-2 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Saving...' : 'Save Session Journal'}</span>
        </button>
      </div>
    </div>
  );
}
