'use client';

import { useRouter } from 'next/navigation';
import { TradeAllowance } from '@/components/billing/TradeAllowance';
import AuthenticatedLayout from '@/components/layout/AuthenticatedLayout';
import TradeForm from '@/components/trades/TradeForm';
import { PageHeader, PageShell } from '@/components/ui/Page';
import { useTradeActions } from '@/hooks/useTradeActions';
import { addTrade } from '@/lib/tradingApi';
import type { Trade } from '@/lib/types';

export default function NewTradePage() {
  const router = useRouter();
  const { refresh } = useTradeActions();

  const save = async (trade: Partial<Trade>, { another }: { another: boolean }) => {
    // A failure is thrown on, so the form can show it.
    await addTrade(trade as Trade);
    void refresh();
    if (another) return;
    window.sessionStorage.setItem('trigger_trade_logged_confetti', 'true');
    router.push('/dashboard');
  };

  return (
    <AuthenticatedLayout>
      <PageShell className="!max-w-[1080px]">
        <PageHeader title="Log a trade" />
        <TradeAllowance />
        <TradeForm onSubmit={save} onCancel={() => router.push('/trades')} />
      </PageShell>
    </AuthenticatedLayout>
  );
}
