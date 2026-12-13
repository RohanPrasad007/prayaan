/** Controlled arithmetic and identity fixture; no operational or shared database rows. */
export const progressTripId = '22222222-2222-4222-8222-222222222222';
export const progressBusinessId = '11111111-1111-4111-8111-111111111111';
export function fleetProgressFixture() {
  const qty = (weightKg: string, packageCount: number) => ({
    weightKg,
    packageCount,
    items: [
      {
        orderItemId: '44444444-4444-4444-8444-444444444444',
        quantity: weightKg,
      },
    ],
  });
  const loaded = {
    ...qty('100.000', 10),
    id: 'measure-a',
    kind: 'LOAD',
    splitDropId: null,
    status: 'RESOLVED',
    evidenceId: 'proof-a',
  };
  return {
    tripId: progressTripId,
    businessId: progressBusinessId,
    tripVersion: 3,
    tripStatus: 'IN_PROGRESS',
    fingerprint: 'controlled-progress',
    routeRevision: 2,
    waiting: true,
    stops: [
      {
        id: 'pickup',
        sequence: 0,
        kind: 'PICKUP',
        label: 'Seller gate',
        cargoIds: ['cargo-a'],
        completed: true,
        completedAt: null,
        preparedAt: null,
        evidenceId: 'proof-a',
        receiptVerifiedAt: null,
        splitDropId: null,
        measurement: loaded,
      },
      {
        id: 'drop-a',
        sequence: 1,
        kind: 'DROP',
        label: 'Buyer gate one',
        cargoIds: ['cargo-a'],
        completed: true,
        completedAt: '2026-12-13T00:00:00Z',
        preparedAt: '2026-12-12T23:59:00Z',
        evidenceId: 'proof-one',
        proofMediaAssetId: '55555555-5555-4555-8555-555555555555',
        receiptVerifiedAt: '2026-12-13T00:00:00Z',
        splitDropId: 'split-a',
        measurement: {
          ...loaded,
          ...qty('40.000', 4),
          kind: 'UNLOAD',
          id: 'unload-a',
          splitDropId: 'split-a',
        },
      },
      {
        id: 'drop-b',
        sequence: 2,
        kind: 'DROP',
        label: 'Buyer gate two',
        cargoIds: ['cargo-a'],
        completed: false,
        completedAt: null,
        preparedAt: null,
        evidenceId: null,
        receiptVerifiedAt: null,
        splitDropId: 'split-b',
        measurement: null,
      },
    ],
    actualOrder: [
      { stopId: 'pickup', completedAt: null },
      { stopId: 'drop-a', completedAt: '2026-12-13T00:00:00Z' },
    ],
    consignments: [
      {
        id: 'cargo-a',
        publicRef: 'SPLIT-A',
        status: 'IN_TRANSIT',
        pickupState: 'IN_TRANSIT',
        reviewRequired: false,
        loaded,
        unloaded: qty('40.000', 4),
        remaining: qty('60.000', 6),
        capacityReservedThroughStopId: 'drop-b',
        splitState: {
          drops: [
            {
              id: 'split-a',
              sequence: 0,
              plannedWeightKg: '40.000',
              plannedVolumeM3: '0.400000',
              plannedPackageCount: 4,
              items: [],
              receipt: { verifiedAt: '2026-12-13T00:00:00Z' },
            },
            {
              id: 'split-b',
              sequence: 1,
              plannedWeightKg: '60.000',
              plannedVolumeM3: '0.600000',
              plannedPackageCount: 6,
              items: [],
              receipt: null,
            },
          ],
          reconciliation: null,
        },
      },
      {
        id: 'cargo-b',
        publicRef: 'OTHER-B',
        status: 'ASSIGNED',
        pickupState: 'DELAYED_AWAITING_READINESS',
        reviewRequired: false,
        loaded: null,
        unloaded: null,
        remaining: null,
        capacityReservedThroughStopId: null,
        splitState: null,
      },
    ],
    legs: [
      {
        id: 'leg-a',
        sequence: 1,
        fromStopId: 'drop-a',
        toStopId: 'drop-b',
        consignmentIds: ['cargo-a'],
        plannedWeightKg: 100,
        plannedVolumeM3: 1,
        plannedPackageCount: 10,
        recordedCargo: [
          {
            consignmentId: 'cargo-a',
            remaining: qty('60.000', 6),
            reviewRequired: false,
          },
        ],
      },
    ],
    exceptions: [
      {
        id: 'exception',
        kind: 'TRAFFIC_DELAY',
        status: 'OPEN',
        description: 'Controlled road delay',
      },
    ],
  };
}
