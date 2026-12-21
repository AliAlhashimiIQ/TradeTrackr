import { FeatureRoute } from '@/components/billing/FeatureRoute';

export default function BacktestingLayout({ children }: { children: React.ReactNode }) {
  return (
    <FeatureRoute
      feature="backtesting"
      title="Backtesting"
      description="Replay past price action one candle at a time and practise your entries before risking money."
    >
      {children}
    </FeatureRoute>
  );
}
