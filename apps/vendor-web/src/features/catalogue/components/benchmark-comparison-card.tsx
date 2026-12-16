'use client';
import type { MarketBenchmark } from '@/types/product';
import {
  useWorkflowLocale,
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

export function BenchmarkComparisonCard({
  askingPrice,
  unit,
  benchmark,
}: {
  askingPrice: number;
  unit: string;
  benchmark?: MarketBenchmark;
}) {
  const workflowText = useWorkflowPresentation();

  const workflowLocale = useWorkflowLocale();

  const vt = useWorkflowMessages();

  if (!benchmark)
    return (
      <section className="space-y-2 rounded-lg border border-dashed bg-muted/30 p-4">
        <h3 className="font-semibold">{vt('m54e0c60e1668')}</h3>
        <p className="text-sm text-muted-foreground">{vt('mfcacce6f794c')}</p>
      </section>
    );
  const reference =
    Number.isFinite(benchmark.pricePerUnit) && benchmark.pricePerUnit >= 0
      ? `₹${benchmark.pricePerUnit.toLocaleString(workflowLocale)} / ${benchmark.unit}`
      : 'Reference amount unavailable';
  return (
    <section className="space-y-4 rounded-lg border bg-muted/30 p-4">
      <h3 className="font-semibold">
        {benchmark.isSeeded ? vt('m2f9c67f87c1c') : vt('m27cac592f97e')}
      </h3>
      <dl className="grid gap-4 text-sm sm:grid-cols-2">
        {[
          [
            'Seller asking price',
            `₹${askingPrice.toLocaleString(workflowLocale)} / ${unit}`,
          ],
          ['Reference price', reference],
          ['Source', benchmark.source || 'Source unavailable'],
          ['Market', benchmark.marketLocation || 'Market unavailable'],
          ['Reported date', benchmark.date || 'Date unavailable'],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-muted-foreground">{workflowText(label)}</dt>
            <dd className="mt-1 font-medium break-words">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-sm text-muted-foreground">{vt('mde00cc481a6d')}</p>
    </section>
  );
}
