import { expect, it, vi, beforeEach } from 'vitest';
vi.mock('../road-routing.js', async (original) => ({
  ...(await original<typeof import('../road-routing.js')>()),
  roadRoute: vi.fn(),
}));
import { roadRoute } from '../road-routing.js';
import {
  prepareListingFreight,
  validateListingPacking,
  type CheckoutLotLine,
} from '../checkout-freight.js';
const profileId = '550e8400-e29b-41d4-a716-446655440001';
const origin = {
    city: 'Pune',
    address: 'Controlled fixture pickup gate',
    latitude: 18.52,
    longitude: 73.85,
  },
  destination = {
    city: 'Mumbai',
    address: 'Controlled fixture delivery gate',
    latitude: 19.07,
    longitude: 72.87,
  };
const line: CheckoutLotLine = {
  lot: {
    id: 'lot-one',
    seller_business_id: 'seller-one',
    unit_code: 'KG',
    origin_location: origin,
    packing_profiles: [
      {
        profileId,
        profileVersion: 2,
        isDefault: true,
        archived: false,
        saleUnitCode: 'KG',
        declaration: {
          unitsPerPack: '50',
          packageType: 'SACK',
          lengthMm: 600,
          widthMm: 400,
          heightMm: 300,
          grossWeightGrams: 12500,
          stackable: true,
          maxStackHeightMm: null,
        },
      },
    ],
  },
  quantity: '125',
};
beforeEach(() => {
  vi.mocked(roadRoute)
    .mockReset()
    .mockResolvedValue({
      provider: 'OPENROUTESERVICE',
      profile: 'driving-car',
      distanceM: 250000,
      durationSeconds: 18000,
      geometry: {
        type: 'LineString',
        coordinates: [
          [73.85, 18.52],
          [72.87, 19.07],
        ],
      },
      observedAt: '2026-12-11T00:00:00Z',
      truckSafe: false,
    });
});
it('uses exact listing versions and partial-pack bounds to price provider roads without declaring cargo ready', async () => {
  const result = await prepareListingFreight([line], destination);
  expect(result).toHaveLength(1);
  expect(result[0]).toMatchObject({
    sellerBusinessId: 'seller-one',
    declarations: [
      { lotId: 'lot-one', profileId, profileVersion: 2, quantity: '125' },
    ],
    plan: {
      packageCount: 3,
      grossWeightKgUpperBound: '37.500',
      volumeM3: '0.2160',
      finalPackedMeasurementRequired: true,
    },
    measurementSource: 'SELLER_DECLARED_PLANNING',
    finalPackedMeasurementRequired: true,
  });
  expect(result[0]?.calculation.amountMinor).toBe('18750');
  expect(roadRoute).toHaveBeenCalledWith(
    { latitude: 18.52, longitude: 73.85 },
    { latitude: 19.07, longitude: 72.87 },
  );
});
it('keeps different seller consignments independent rather than averaging pickup coordinates', async () => {
  const second = {
    ...line,
    lot: {
      ...line.lot,
      id: 'lot-two',
      seller_business_id: 'seller-two',
      origin_location: {
        ...origin,
        city: 'Nashik',
        latitude: 19.99,
        longitude: 73.79,
      },
    },
  };
  const result = await prepareListingFreight([line, second], destination);
  expect(result).toHaveLength(2);
  expect(roadRoute).toHaveBeenNthCalledWith(
    2,
    { latitude: 19.99, longitude: 73.79 },
    { latitude: 19.07, longitude: 72.87 },
  );
});
it('rejects mixed pickup gates for one seller before using any provider budget', async () => {
  const second = {
    ...line,
    lot: {
      ...line.lot,
      id: 'lot-two',
      origin_location: { ...origin, address: 'Different loading gate' },
    },
  };
  await expect(
    prepareListingFreight([line, second], destination),
  ).rejects.toMatchObject({ code: 'MIXED_PICKUP_LOCATIONS' });
  expect(roadRoute).not.toHaveBeenCalled();
});
it.each(
  [
    [],
    [
      {
        profileId,
        profileVersion: 1,
        isDefault: true,
        archived: true,
        saleUnitCode: 'KG',
        declaration: {},
      },
    ],
    [
      {
        profileId,
        profileVersion: 1,
        isDefault: true,
        archived: false,
        saleUnitCode: 'BOX',
        declaration: {},
      },
    ],
  ].map((packing_profiles) => ({ packing_profiles })),
)(
  'rejects missing or unusable default declarations without fallback %j',
  async ({ packing_profiles }) => {
    await expect(
      prepareListingFreight(
        [{ ...line, lot: { ...line.lot, packing_profiles } }],
        destination,
      ),
    ).rejects.toMatchObject({ code: 'LISTING_PACKING_REQUIRED' });
    expect(roadRoute).not.toHaveBeenCalled();
  },
);

it('identifies a pinned oversized version before route use and accepts only the explicitly corrected physical declaration', async () => {
  const original = (line.lot.packing_profiles as any[])[0];
  const oversize = {
    ...line,
    quantity: '1000',
    lot: {
      ...line.lot,
      packing_profiles: [
        {
          ...original,
          profileVersion: 1,
          declaration: {
            ...original.declaration,
            lengthMm: 8000,
            widthMm: 5000,
            heightMm: 2500,
            grossWeightGrams: 51000,
          },
        },
      ],
    },
  };
  expect(() => validateListingPacking([oversize])).toThrow(/2000.0000 m³/);
  await expect(
    prepareListingFreight([oversize], destination),
  ).rejects.toMatchObject({
    code: 'PACKING_PLAN_TOO_LARGE',
    details: {
      metric: 'volumeM3',
      calculated: '2000.0000',
      limit: '1000',
      bindings: [
        {
          lotId: 'lot-one',
          profileVersion: 1,
          saleUnitCode: 'KG',
          lengthMm: 8000,
        },
      ],
    },
  });
  expect(roadRoute).not.toHaveBeenCalled();
  const corrected = {
    ...oversize,
    lot: {
      ...oversize.lot,
      packing_profiles: [
        {
          ...original,
          profileVersion: 3,
          declaration: {
            ...original.declaration,
            lengthMm: 800,
            widthMm: 500,
            heightMm: 250,
            grossWeightGrams: 51000,
          },
        },
      ],
    },
  };
  expect(validateListingPacking([corrected]).plan).toMatchObject({
    packageCount: 20,
    volumeM3: '2.0000',
    grossWeightKgUpperBound: '1020.000',
  });
  expect((oversize.lot.packing_profiles[0] as any).profileVersion).toBe(1);
  expect(() =>
    validateListingPacking([
      { ...corrected, lot: { ...corrected.lot, unit_code: 'BAG' } },
    ]),
  ).toThrow(/matching its sale unit/);
});

it('reports aggregate load overflow with all selected listing bindings before road quota is used', async () => {
  const original = (line.lot.packing_profiles as any[])[0];
  const bulky = {
    ...line,
    quantity: '1000',
    lot: {
      ...line.lot,
      packing_profiles: [
        {
          ...original,
          declaration: {
            ...original.declaration,
            lengthMm: 5000,
            widthMm: 5000,
            heightMm: 1500,
          },
        },
      ],
    },
  };
  const second = { ...bulky, lot: { ...bulky.lot, id: 'lot-two' } };
  expect(validateListingPacking([bulky]).plan.volumeM3).toBe('750.0000');
  await expect(
    prepareListingFreight([bulky, second], destination),
  ).rejects.toMatchObject({
    details: {
      calculated: '1500.0000',
      bindings: [{ lotId: 'lot-one' }, { lotId: 'lot-two' }],
    },
  });
  expect(roadRoute).not.toHaveBeenCalled();
});
it('rejects missing coordinates rather than using city centers or midpoint GPS', async () => {
  await expect(
    prepareListingFreight([line], { city: 'Mumbai' }),
  ).rejects.toMatchObject({ code: 'ROUTE_PIN_REQUIRED' });
  expect(roadRoute).not.toHaveBeenCalled();
});
it.each(['missing', 'failed'])(
  'does not invent road distances or amounts when the provider is %s',
  async (mode) => {
    if (mode === 'missing') vi.mocked(roadRoute).mockResolvedValue(null);
    else
      vi.mocked(roadRoute).mockRejectedValue(
        Error('controlled provider quota'),
      );
    await expect(
      prepareListingFreight([line], destination),
    ).rejects.toMatchObject({ code: 'ROUTE_UNAVAILABLE', status: 503 });
  },
);
it('rejects duplicate listing IDs and nonpositive measured package quantities', async () => {
  await expect(
    prepareListingFreight([line, line], destination),
  ).rejects.toMatchObject({ code: 'DUPLICATE_LOT' });
  await expect(
    prepareListingFreight([{ ...line, quantity: '0' }], destination),
  ).rejects.toMatchObject({ code: 'INVALID_PACKING_PLAN' });
  expect(roadRoute).not.toHaveBeenCalled();
});

it('validates every seller before spending any provider quota on a multi-seller cart', async () => {
  const broken = {
    ...line,
    lot: {
      ...line.lot,
      id: 'lot-two',
      seller_business_id: 'seller-two',
      packing_profiles: [],
    },
  };
  await expect(
    prepareListingFreight([line, broken], destination),
  ).rejects.toMatchObject({ code: 'LISTING_PACKING_REQUIRED' });
  expect(roadRoute).not.toHaveBeenCalled();
});
