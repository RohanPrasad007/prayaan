import type { PoolClient } from 'pg';
import { expect, it, vi } from 'vitest';
import { acceptUpfrontFreight } from '../upfront-order.js';
import { cargoPriceFingerprint } from '../platform-tariff.js';

function fixture() {
  const order = {
    id: 'order',
    version: 4,
    goods_subtotal_minor: '12500',
    charges_minor: '0',
  };
  const cargo = [
    {
      id: 'cargo',
      status: 'PENDING',
      packing_version: 1,
      origin: { latitude: 18.52, longitude: 73.85 },
      destination: { latitude: 19.07, longitude: 72.87 },
      weight_kg: '37.5',
      volume_m3: '.216',
      is_cargo_ready: false,
    },
  ];
  const quotes = [
    {
      id: 'quote',
      consignment_id: 'cargo',
      source: 'PLATFORM_TARIFF',
      amount_minor: '18750',
      expires_at: new Date(Date.now() + 3600000),
      accepted_at: null as Date | null,
      superseded_at: null as Date | null,
      pricing_snapshot: { cargoFingerprint: cargoPriceFingerprint(cargo[0]!) },
    },
  ];
  const existing: { id: string }[] = [];
  const query = vi.fn(async (sql: string) => {
    if (sql.startsWith('select * from app.consignments'))
      return { rows: cargo };
    if (sql.startsWith('select * from app.freight_estimates'))
      return { rows: quotes };
    if (sql.startsWith('select id from app.freight_estimates'))
      return { rows: existing };
    if (sql.startsWith('update app.freight_estimates')) return { rows: [] };
    throw new Error('Unexpected query');
  });
  const input = {
    purpose: 'ADVANCE' as const,
    method: 'NEFT_SIMULATED' as const,
    expectedOrderVersion: 4,
    expectedTotalMinor: '31250',
    freightEstimateIds: ['quote'],
  };
  return {
    client: { query } as unknown as PoolClient,
    query,
    order,
    cargo,
    quotes,
    existing,
    input,
  };
}
it('accepts planning prices atomically without treating them as measured cargo or bank settlement', async () => {
  const f = fixture();
  expect(await acceptUpfrontFreight(f.client, f.order, f.input)).toEqual({
    freight: 18750n,
    total: 31250n,
  });
  expect(
    f.query.mock.calls.filter(([sql]) => sql.startsWith('update')),
  ).toHaveLength(1);
});
it.each([
  'missing consent',
  'changed order',
  'changed total',
  'duplicate ids',
  'foreign cargo',
  'carrier quote',
  'expired quote',
  'superseded quote',
  'changed packing',
  'changed gate',
  'different accepted quote',
])('rejects %s before any price acceptance', async (reason) => {
  const f = fixture();
  if (reason === 'missing consent') f.input.expectedTotalMinor = '';
  if (reason === 'changed order') f.input.expectedOrderVersion++;
  if (reason === 'changed total') f.input.expectedTotalMinor = '31251';
  if (reason === 'duplicate ids') f.input.freightEstimateIds.push('quote');
  if (reason === 'foreign cargo')
    f.quotes[0]!.consignment_id = 'another-order-cargo';
  if (reason === 'carrier quote') f.quotes[0]!.source = 'CARRIER_QUOTE';
  if (reason === 'expired quote')
    f.quotes[0]!.expires_at = new Date(Date.now() - 1000);
  if (reason === 'superseded quote') f.quotes[0]!.superseded_at = new Date();
  if (reason === 'changed packing') f.cargo[0]!.packing_version++;
  if (reason === 'changed gate') f.cargo[0]!.destination.latitude = 20;
  if (reason === 'different accepted quote')
    f.existing.push({ id: 'different' });
  await expect(
    acceptUpfrontFreight(f.client, f.order, f.input),
  ).rejects.toHaveProperty('status', 409);
  expect(f.query.mock.calls.some(([sql]) => sql.startsWith('update'))).toBe(
    false,
  );
});
it('retains an already accepted price after its original offer expiry when cargo and consent still match', async () => {
  const f = fixture();
  f.quotes[0]!.accepted_at = new Date();
  f.quotes[0]!.expires_at = new Date(Date.now() - 1000);
  f.existing.push({ id: 'quote' });
  await expect(
    acceptUpfrontFreight(f.client, f.order, f.input),
  ).resolves.toEqual({ freight: 18750n, total: 31250n });
});
