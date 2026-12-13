import { expect, it, vi } from 'vitest';
import type { Pool } from 'pg';
import {
  readOrderFreight,
  freightComponent,
  orderFreightProjection,
} from '../order-freight-view.js';
import { cargoPriceFingerprint } from '../platform-tariff.js';
const order = {
  id: 'order',
  goods_subtotal_minor: '10000',
  charges_minor: '0',
  total_minor: '10000',
};
it('requires an explicit accepted quote for a genuine zero; missing and estimated zero remain different', () => {
  expect(freightComponent({ id: 'a' })).toMatchObject({
    state: 'UNKNOWN',
    amountMinor: null,
    estimateId: null,
  });
  expect(
    freightComponent({
      id: 'a',
      estimated_estimate_id: 'proposal',
      estimated_amount_minor: '0',
    }),
  ).toMatchObject({ state: 'ESTIMATED', amountMinor: '0' });
  expect(
    orderFreightProjection(order, [
      { id: 'a', accepted_estimate_id: 'accepted', accepted_amount_minor: '0' },
    ]),
  ).toMatchObject({
    freightView: { state: 'ACCEPTED', amountMinor: '0' },
    landedTotalMinor: '10000',
  });
});
it('only reconciles all active accepted components; mixed estimates and unknowns cannot establish a landed total', () => {
  const accepted = {
    id: 'a',
    accepted_estimate_id: 'quote-a',
    accepted_amount_minor: '1000',
  };
  const estimated = {
    id: 'b',
    estimated_estimate_id: 'quote-b',
    estimated_amount_minor: '1000',
  };
  expect(orderFreightProjection(order, [accepted, estimated])).toMatchObject({
    freightView: { state: 'ESTIMATED', amountMinor: '2000' },
    landedTotalMinor: null,
  });
  expect(orderFreightProjection(order, [accepted, { id: 'b' }])).toMatchObject({
    freightView: { state: 'UNKNOWN', amountMinor: null },
    landedTotalMinor: null,
  });
  expect(orderFreightProjection(order, []).freightView).toEqual({
    state: 'NOT_REQUIRED',
    amountMinor: null,
  });
  expect(
    orderFreightProjection({ ...order, total_minor: '11000' }, [
      accepted,
      { ...estimated, status: 'CANCELLED' },
    ]),
  ).toMatchObject({
    freightView: { state: 'ACCEPTED', amountMinor: '1000' },
    landedTotalMinor: '11000',
  });
  expect(orderFreightProjection(order, [accepted]).landedTotalMinor).toBeNull();
});
it('keeps exact bigint paise and refuses a malformed quote amount', () => {
  const amount = '900719925474099301';
  expect(
    orderFreightProjection(
      { ...order, goods_subtotal_minor: '0', total_minor: amount },
      [{ id: 'a', accepted_estimate_id: 'q', accepted_amount_minor: amount }],
    ).landedTotalMinor,
  ).toBe(amount);
  expect(
    freightComponent({
      id: 'a',
      accepted_estimate_id: 'q',
      accepted_amount_minor: '-1',
    }).state,
  ).toBe('UNKNOWN');
});
it.each([true, false])(
  'shares upfront cargo-snapshot validation without changing legacy policy (upfront %s)',
  async (upfront) => {
    const row = {
      id: 'cargo',
      status: 'READY',
      origin: { latitude: 1 },
      destination: { latitude: 2 },
      weight_kg: '20',
      volume_m3: '1',
      packing_version: 2,
      accepted_estimate_id: 'q',
      accepted_amount_minor: '5000',
      accepted_snapshot: { cargoFingerprint: 'stale' },
    };
    const query = vi
      .fn()
      .mockResolvedValue({ rows: [{ ...row }], rowCount: 1 });
    const result = await readOrderFreight(
      { query } as unknown as Pick<Pool, 'query'>,
      {
        id: 'order',
        advance_schedule: upfront
          ? 'UPFRONT_20_TOTAL'
          : 'LEGACY_GOODS_20_FREIGHT_FULL',
      },
    );
    expect(freightComponent(result.rows[0]).state).toBe(
      upfront ? 'UNKNOWN' : 'ACCEPTED',
    );
    const sql = query.mock.calls[0]![0] as string;
    expect(sql).toContain('f.superseded_at is null');
    expect(sql).toContain('f.expires_at>now()');
    expect(sql).toContain("c.status<>'CANCELLED'");
    expect(query.mock.calls[0]![1]).toEqual(['order', upfront]);
    row.accepted_snapshot.cargoFingerprint = cargoPriceFingerprint(row);
    query.mockResolvedValue({ rows: [row], rowCount: 1 });
    expect(
      freightComponent(
        (
          await readOrderFreight({ query } as unknown as Pick<Pool, 'query'>, {
            id: 'order',
            advance_schedule: 'UPFRONT_20_TOTAL',
          })
        ).rows[0],
      ).state,
    ).toBe('ACCEPTED');
  },
);
