'use client';
import { BRAND_CONFIG } from '@/config/brand';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { httpClient } from '@/api/client/httpClient';
export default function QuotesPage() {
  const [tariff, setTariff] = useState<{
    tiers: {
      id: string;
      weightKg: number;
      volumeM3: number;
      rateMinorPerKm: number;
      minimumMinor: number;
    }[];
  } | null>(null);
  useEffect(() => {
    let current = true;
    void httpClient
      .get<typeof tariff>('/api/v1/freight-tariff')
      .then((value) => {
        if (current) setTariff(value);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, []);
  return (
    <main className="space-y-5 p-6">
      <h1 className="font-archivo text-2xl font-bold">
        {BRAND_CONFIG.name} freight prices
      </h1>
      <p>
        {BRAND_CONFIG.name} calculates each job price from road distance and the
        larger of its cargo weight or space share. Buyers accept the displayed
        tariff before the job can be claimed.
      </p>
      <p>
        Open Transport Requests to review the fixed amount, booked gates and
        cargo. Select an eligible truck and Driver to accept. You do not need to
        submit a quote. Adding a pickup keeps existing accepted prices fixed and
        updates delivery estimates.
      </p>
      <Link
        href="/transport-requests"
        className="inline-block rounded bg-green-900 px-4 py-3 text-white"
      >
        View jobs and calculated prices
      </Link>
      <p>
        <Link href="/service-areas" className="underline">
          Manage confirmed bases and directed coverage corridors
        </Link>
        . Endpoint radius uses straight-line matching; job prices and saved
        routes use directed provider road distance. Truck restrictions need
        operator review.
      </p>
      {tariff && (
        <div className="text-sm">
          <p>
            Published tariff capacity bases (the larger weight/volume share
            scales the charge; {BRAND_CONFIG.name} offers the lowest fitting
            amount):
          </p>
          {tariff.tiers.map((t) => (
            <p key={t.id}>
              {t.id}: {t.weightKg} kg / {t.volumeM3} m³ · ₹
              {t.rateMinorPerKm / 100}/km at full capacity · minimum ₹
              {t.minimumMinor / 100}
            </p>
          ))}
        </div>
      )}
      <p className="text-sm">
        Tolls and special services excluded. The job’s accepted amount is
        authoritative even if published rates change later.
      </p>
    </main>
  );
}
