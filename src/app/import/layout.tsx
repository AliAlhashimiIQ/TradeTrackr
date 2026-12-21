import { FeatureRoute } from '@/components/billing/FeatureRoute';

export default function ImportLayout({ children }: { children: React.ReactNode }) {
  return (
    <FeatureRoute
      feature="import"
      title="Import trades"
      description="Upload an MT4 or MT5 statement or a CSV file and get months of trades in at once."
    >
      {children}
    </FeatureRoute>
  );
}
