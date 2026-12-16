'use client';
import { BRAND_CONFIG } from '@/config/brand';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { httpClient } from '@/api/client/httpClient';
import { Button } from '@/components/common/Button';
import {
  useWorkflowLocale,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

type Tariff = {
  tiers: {
    id: string;
    weightKg: number;
    volumeM3: number;
    rateMinorPerKm: number;
    minimumMinor: number;
  }[];
};
function validTariff(value: unknown): value is Tariff {
  if (
    !value ||
    typeof value !== 'object' ||
    !('tiers' in value) ||
    !Array.isArray(value.tiers) ||
    !value.tiers.length
  )
    return false;
  const ids = new Set<string>();
  return value.tiers.every((tier: unknown) => {
    if (!tier || typeof tier !== 'object') return false;
    const t = tier as Tariff['tiers'][number];
    if (typeof t.id !== 'string' || !t.id.trim() || ids.has(t.id)) return false;
    ids.add(t.id);
    return (
      [t.weightKg, t.volumeM3].every(
        (v) => typeof v === 'number' && Number.isFinite(v) && v > 0,
      ) &&
      [t.rateMinorPerKm, t.minimumMinor].every(
        (v) => Number.isSafeInteger(v) && v >= 0,
      )
    );
  });
}

export default function QuotesPage() {
  const vt = useWorkflowMessages();
  const locale = useWorkflowLocale();
  const [tariff, setTariff] = useState<Tariff | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let current = true;
    setLoading(true);
    setFailed(false);
    void httpClient
      .get<unknown>('/api/v1/freight-tariff')
      .then((value) => {
        if (!current) return;
        if (!validTariff(value)) {
          setFailed(true);
          return;
        }
        setTariff(value);
      })
      .catch(() => {
        if (current) setFailed(true);
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [attempt]);
  const money = (minor: number) =>
    new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2,
    }).format(minor / 100);
  return (
    <main className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-archivo text-3xl font-bold tracking-tight text-ink">
            {BRAND_CONFIG.name} {vt('mb0a5d349aad1')}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-muted">
            {vt('freightTariffIntro')}
          </p>
        </div>
        <Link
          href="/transport-requests"
          className="inline-flex min-h-11 items-center rounded bg-green-900 px-4 py-3 font-semibold text-white"
        >
          {vt('ma8b749508f52')}
        </Link>
      </header>
      <div className="grid gap-4 md:grid-cols-2">
        <section className="space-y-2 rounded-card border border-line bg-white p-5">
          <h2 className="font-archivo text-lg font-bold">
            {vt('freightAcceptedTitle')}
          </h2>
          <p className="text-sm leading-relaxed">{vt('m7e63f568e2fd')}</p>
        </section>
        <section className="space-y-2 rounded-card border border-line bg-sand-elevated p-5">
          <h2 className="font-archivo text-lg font-bold">
            {vt('freightBankSeparate')}
          </h2>
          <p className="text-sm leading-relaxed">{vt('freightDemoSeparate')}</p>
          <Link
            href="/freight-payments"
            className="inline-flex min-h-11 items-center font-semibold text-sage underline"
          >
            {vt('m9eff27146dde')}
          </Link>
        </section>
      </div>
      <section
        aria-labelledby="tariff-title"
        className="space-y-4 rounded-card border border-line bg-white p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="tariff-title" className="font-archivo text-xl font-bold">
            {vt('freightTariffTitle')}
          </h2>
          <Button
            variant="secondary"
            className="min-h-11"
            disabled={loading}
            onClick={() => setAttempt((value) => value + 1)}
          >
            {vt('freightTariffRefresh')}
          </Button>
        </div>
        {loading && <p role="status">{vt('freightTariffLoading')}</p>}
        {failed && (
          <div
            role="alert"
            className="rounded border border-amber-300 bg-amber-50 p-4 text-sm"
          >
            {vt('freightTariffError')}
            {tariff && (
              <p className="mt-2 font-semibold">{vt('freightTariffStale')}</p>
            )}
          </div>
        )}
        {tariff && (
          <div
            role="region"
            aria-label={vt('freightTariffTable')}
            tabIndex={0}
            className="overflow-x-auto rounded border border-line focus-visible:outline-2"
          >
            <table className="w-full min-w-[36rem] text-left text-sm">
              <caption className="p-4 text-left text-ink-muted">
                {vt('freightTariffBasis')}
              </caption>
              <thead className="bg-sand-canvas">
                <tr>
                  {[
                    vt('freightTier'),
                    vt('freightWeight'),
                    vt('freightVolume'),
                    vt('freightRate'),
                    vt('freightMinimum'),
                  ].map((heading, index) => (
                    <th
                      key={index}
                      scope="col"
                      className="px-4 py-3 font-semibold"
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tariff.tiers.map((tier) => (
                  <tr key={tier.id} className="border-t border-line">
                    <th scope="row" className="px-4 py-4 font-semibold">
                      {tier.id}
                    </th>
                    <td className="px-4 py-4 tabular-nums">
                      {tier.weightKg.toLocaleString(locale)}
                    </td>
                    <td className="px-4 py-4 tabular-nums">
                      {tier.volumeM3.toLocaleString(locale)}
                    </td>
                    <td className="px-4 py-4 tabular-nums">
                      {money(tier.rateMinorPerKm)}
                    </td>
                    <td className="px-4 py-4 tabular-nums">
                      {money(tier.minimumMinor)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <details className="rounded-card border border-line bg-white p-5">
        <summary className="min-h-11 cursor-pointer font-semibold">
          {vt('freightHowPrice')}
        </summary>
        <div className="space-y-3 pt-3 text-sm leading-relaxed">
          <p>
            {BRAND_CONFIG.name} {vt('m55431b43fa3c')}
          </p>
          <p>{vt('m5ba1c0d22ce5')}</p>
          <p>
            <Link href="/service-areas" className="underline">
              {vt('m28c8997b107f')}
            </Link>
            {vt('m0fcb1f2d9f26')}
          </p>
        </div>
      </details>
    </main>
  );
}
