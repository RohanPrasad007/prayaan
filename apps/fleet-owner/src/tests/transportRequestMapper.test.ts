import { describe, expect, it } from 'vitest';
import {
  mapTransportRequestFromDb,
  mapFreightEstimateFromDb,
} from '@/api/mappers/transportRequest.mapper';

const id = '550e8400-e29b-41d4-a716-446655440000';
const createdAt = '2026-12-04T08:00:00Z';

describe('connected transport request mapper', () => {
  it('preserves exact paise, source and accepted status without coercing unsafe amounts', () => {
    const request = mapTransportRequestFromDb({
      id,
      consignment_id: id,
      created_at: createdAt,
      status: 'OPEN',
      freight_status: 'ACCEPTED',
      freight_amount_minor: '9007199254740993',
      freight_estimate: {
        amount_minor: '9007199254740993',
        source: 'PLATFORM_TARIFF',
      },
    });
    expect(request).toMatchObject({
      freightStatus: 'ACCEPTED',
      freightAmountMinor: '9007199254740993',
      formattedEstimate: '₹9,00,71,99,25,47,409.93',
      freightSource: 'PLATFORM_TARIFF',
    });
    expect(request.freightEstimate).toBeUndefined();
  });
  it.each(['STALE', 'UNAVAILABLE'])(
    'suppresses retained old nested prices for %s',
    (freight_status) => {
      const request = mapTransportRequestFromDb({
        id,
        consignment_id: id,
        created_at: createdAt,
        freight_status,
        freight_amount_minor: null,
        formattedEstimate: '₹999',
        freight_estimate: { amount_minor: 99900 },
      });
      expect(request.freightStatus).toBe(freight_status);
      expect(request.formattedEstimate).toBeUndefined();
      expect(request.freightEstimate).toBeUndefined();
    },
  );
  it.each(['1.5', '-1', 'NaN', 9007199254740992])(
    'does not format an invalid paise amount %s',
    (freight_amount_minor) => {
      expect(
        mapTransportRequestFromDb({
          id,
          consignment_id: id,
          created_at: createdAt,
          freight_amount_minor,
        }).formattedEstimate,
      ).toBeUndefined();
    },
  );
  it('keeps paise and rejects a different nested amount instead of overriding the authoritative total', () => {
    const request = mapTransportRequestFromDb({
      id,
      consignment_id: id,
      created_at: createdAt,
      freight_amount_minor: '101',
      freight_status: 'INDICATIVE',
      freight_estimate: { amount_minor: '500' },
    });
    expect(request.formattedEstimate).toBe('₹1.01');
    expect(request.freightEstimate).toBeUndefined();
  });
  it('displays a fixed platform price, road distance and ETA without a carrier rate card', () => {
    const freight = {
      id,
      consignment_id: id,
      created_at: createdAt,
      source: 'PLATFORM_TARIFF',
      amount_minor: '40000',
      distance_m: 50000,
      accepted_at: createdAt,
      pricing_snapshot: {
        estimatedSeconds: 7920,
        tier: { rateMinorPerKm: 4000 },
      },
    };
    const request = mapTransportRequestFromDb({
      id,
      consignment_id: id,
      created_at: createdAt,
      status: 'OPEN',
      freight_estimate: freight,
      estimated_delivery_at: '2026-12-09T14:00:00Z',
    });
    expect(request).toMatchObject({
      formattedEstimate: '₹400',
      distanceKm: 50,
      estimatedTransitMinutes: 132,
      estimatedDeliveryAt: '2026-12-09T14:00:00Z',
      freightEstimate: {
        source: 'PLATFORM_TARIFF',
        totalAmountMinor: 40000,
        acceptedAt: createdAt,
      },
    });
  });
  it('uses consignment cities without inventing schedules, cargo, distance, or a deadline', () => {
    const request = mapTransportRequestFromDb({
      id,
      consignment_id: id,
      created_at: createdAt,
      status: 'OPEN',
      origin: { city: 'Jaipur' },
      destination: { city: 'Delhi' },
    });

    expect(request.origin.locationName).toBe('Jaipur');
    expect(request.destination.locationName).toBe('Delhi');
    expect(request.routeSummary).toBe('Jaipur → Delhi');
    expect(request.origin.windowStart).toBe('');
    expect(request.destination.windowEnd).toBe('');
    expect(request.cargo.commodityName).toBe('');
    expect(request.distanceKm).toBe(0);
    expect(request.deadlineAt).toBe('');
    expect(request.displayRef).toBe(id);
    expect(request.receivedAt).toBe(createdAt);
  });

  it('rejects an incomplete API row instead of fabricating identifiers or timestamps', () => {
    expect(() => mapTransportRequestFromDb({ status: 'OPEN' })).toThrow(
      'Invalid transport request response.',
    );
    expect(() =>
      mapTransportRequestFromDb({ id, created_at: createdAt }),
    ).toThrow('Invalid transport request response.');
  });

  it('shows a recorded nested freight amount without inventing its breakdown', () => {
    const request = mapTransportRequestFromDb({
      id,
      consignment_id: id,
      created_at: createdAt,
      status: 'OPEN',
      freight_estimate: { amount_minor: 50000 },
    });
    expect(request.formattedEstimate).toBe('₹500');
    expect(request.freightEstimate).toBeUndefined();
    expect(
      mapTransportRequestFromDb({
        id,
        consignment_id: id,
        created_at: createdAt,
        status: 'OPEN',
        freight_amount_minor: 75000,
      }).formattedEstimate,
    ).toBe('₹750');
  });

  it('maps complete freight records and rejects incomplete or invalid amounts', () => {
    expect(mapFreightEstimateFromDb({ amount_minor: 50000 })).toBeUndefined();
    const complete = {
      id,
      consignment_id: id,
      rate_card_id: id,
      created_at: createdAt,
      amount_minor: 50000,
      distance_m: 100000,
      base_rate_minor: 40000,
      body_multiplier_bp: 10000,
      tolls_minor: 10000,
      extras_minor: 0,
      source: 'CARRIER_QUOTE',
    };
    const estimate = mapFreightEstimateFromDb(complete);
    expect(estimate?.totalAmountMinor).toBe(50000);
    expect(estimate?.formattedTotal).toBe('₹500');
    expect(estimate?.lineItems).toEqual([]);
    expect(estimate?.source).toBe('CARRIER_QUOTE');
    expect(
      mapFreightEstimateFromDb({ ...complete, amount_minor: 'invalid' }),
    ).toBeUndefined();
  });
});
