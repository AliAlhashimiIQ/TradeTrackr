'use client';

import { useRouter } from 'next/navigation';
import AuthenticatedLayout from '@/components/layout/AuthenticatedLayout';
import TradeForm from '@/components/trades/TradeForm';
import TradeNotFound from '@/components/trades/TradeNotFound';
import { LoadError, PageHeader, PageShell } from '@/components/ui/Page';
import { useTrade } from '@/hooks/useTrade';
import { useTradeActions } from '@/hooks/useTradeActions';
import { updateTrade } from '@/lib/tradingApi';
import type { Trade } from '@/lib/types';

export default function EditTradePage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const { trade, isLoading, error, retry } = useTrade(params.id);
  const { refresh } = useTradeActions();
  const back = () => router.push(`/trades/${params.id}`);

  const save = async (changes: Partial<Trade>) => {
    await updateTrade({ ...trade, ...changes } as Trade);
    await refresh();
    back();
  };

  return (
    <AuthenticatedLayout>
      <PageShell className="!max-w-[1080px]">
        {isLoading ? (
          <div className="h-[60vh]" aria-busy="true" aria-label="Loading trade" />
        ) : error ? (
          <LoadError what="this trade" onRetry={retry} />
        ) : !trade ? (
          <TradeNotFound />
        ) : (
          <>
            <PageHeader title={`Edit ${trade.symbol} trade`} />
            <TradeForm key={trade.id} trade={trade} onSubmit={save} onCancel={back} />
          </>
        )}
      </PageShell>
    </AuthenticatedLayout>
  );
}
