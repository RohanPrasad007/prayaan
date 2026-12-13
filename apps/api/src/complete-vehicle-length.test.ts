import { expect, it, vi } from 'vitest';
import { completeMissingVehicleLength } from './complete-vehicle-length.js';
const vehicle = {
  id: 'vehicle',
  owner_business_id: 'fleet',
  max_cargo_length_m: null,
  body_type: 'CLOSED',
  refrigerated: false,
  hazmat_permitted: false,
  payload_kg: 19000,
  volume_m3: 58,
  package_capacity: 100,
};
const cargo = {
  id: 'cargo',
  status: 'ASSIGNED',
  version: 3,
  packing_version: 1,
  max_package_length_m: 0.8,
  weight_kg: 1020,
  volume_m3: 2,
  package_equivalent: null,
  required_body_type: null,
  requires_refrigeration: false,
  is_hazmat: false,
};
function setup(
  options: {
    tripStatus?: string;
    length?: number;
    loading?: boolean;
    changed?: boolean;
    oversize?: boolean;
    unreviewed?: boolean;
    owner?: string;
  } = {},
) {
  const query = vi.fn(async (sql: string, args?: unknown[]) => {
    if (sql.includes('select a.id,a.trip_id'))
      return { rows: [{ id: 'assignment', trip_id: 'trip' }], rowCount: 1 };
    if (sql.includes('select * from app.trips'))
      return {
        rows: [
          {
            id: 'trip',
            owner_business_id: options.owner ?? 'fleet',
            status: options.tripStatus ?? 'ACKNOWLEDGED',
            version: 4,
          },
        ],
        rowCount: 1,
      };
    if (sql.includes('select * from app.vehicles'))
      return {
        rows: [{ ...vehicle, max_cargo_length_m: options.length ?? null }],
        rowCount: 1,
      };
    if (sql.includes('order by id for update'))
      return {
        rows: [
          {
            id: options.changed ? 'replacement' : 'assignment',
            trip_id: 'trip',
          },
        ],
        rowCount: 1,
      };
    if (sql.includes('from app.load_events'))
      return {
        rows: options.loading ? [{}] : [],
        rowCount: options.loading ? 1 : 0,
      };
    if (sql.includes('from app.trip_consignments')) {
      expect(sql).toContain('pv.version=c.packing_version');
      return {
        rows: options.oversize
          ? [
              { ...cargo, weight_kg: 12000 },
              { ...cargo, id: 'cargo2', weight_kg: 12000 },
            ]
          : [cargo],
        rowCount: options.oversize ? 2 : 1,
      };
    }
    if (sql.includes('from app.route_legs'))
      return {
        rows: [
          {
            id: 'leg',
            cargo_fit_reviewed_at: options.unreviewed ? null : 'now',
            cargo_fit_reviewed_by: 'operator',
            cargo_ids: options.oversize ? ['cargo', 'cargo2'] : ['cargo'],
          },
        ],
        rowCount: 1,
      };
    if (sql.includes('update app.vehicles'))
      return {
        rows: [{ ...vehicle, max_cargo_length_m: args?.[1] }],
        rowCount: 1,
      };
    if (
      sql.includes('update app.trips') ||
      sql.includes('insert into app.trip_events')
    )
      return { rows: [], rowCount: 1 };
    throw Error(`Unexpected query ${sql}`);
  });
  return { query };
}
const input = {
  maxCargoLengthM: 5.5,
  auditNote: 'Measured internal cargo area and reviewed all assigned packages.',
};
it('fills only the missing value after rechecking packing and route, increments version and records audit', async () => {
  const db = setup();
  const result = await completeMissingVehicleLength(
    db as never,
    'vehicle',
    'fleet',
    'actor',
    input,
  );
  expect(result.max_cargo_length_m).toBe(5.5);
  const update = db.query.mock.calls.find(([sql]) =>
    sql.includes('update app.vehicles'),
  );
  expect(update?.[0]).toContain('max_cargo_length_m is null');
  expect(update?.[1]).toEqual(['vehicle', 5.5]);
  const audit = db.query.mock.calls.find(([sql]) =>
    sql.includes('insert into app.trip_events'),
  );
  expect(JSON.parse(String(audit?.[1]?.[2]))).toMatchObject({
    previousLengthM: null,
    maxCargoLengthM: 5.5,
    auditNote: input.auditNote,
    assignmentId: 'assignment',
  });
  expect(
    db.query.mock.calls.some(([sql]) => sql.includes('version=version+1')),
  ).toBe(true);
  expect(
    db.query.mock.calls.some(([sql]) =>
      /update app\.(consignments|route_legs|freight_estimates)/.test(sql),
    ),
  ).toBe(false);
});
it.each([
  [{ tripStatus: 'IN_PROGRESS' }, 'TRIP_ALREADY_STARTED'],
  [{ length: 4 }, 'VEHICLE_LENGTH_ALREADY_DECLARED'],
  [{ loading: true }, 'LOADING_ALREADY_RECORDED'],
  [{ changed: true }, 'STALE_ASSIGNMENT'],
  [{ oversize: true }, 'VEHICLE_INCOMPATIBLE'],
  [{ unreviewed: true }, 'CARGO_FIT_REVIEW_REQUIRED'],
  [{ owner: 'another-fleet' }, 'TRIP_ALREADY_STARTED'],
] as const)(
  'blocks unsafe completion without writes: %j',
  async (options, code) => {
    const db = setup(options);
    await expect(
      completeMissingVehicleLength(
        db as never,
        'vehicle',
        'fleet',
        'actor',
        input,
      ),
    ).rejects.toMatchObject({ code });
    expect(
      db.query.mock.calls.some(
        ([sql]) => sql.startsWith('update ') || sql.includes('insert into'),
      ),
    ).toBe(false);
  },
);
it('blocks a new length shorter than an assigned package', async () => {
  const db = setup();
  await expect(
    completeMissingVehicleLength(db as never, 'vehicle', 'fleet', 'actor', {
      ...input,
      maxCargoLengthM: 0.7,
    }),
  ).rejects.toMatchObject({ code: 'VEHICLE_INCOMPATIBLE' });
  expect(db.query.mock.calls.some(([sql]) => sql.startsWith('update '))).toBe(
    false,
  );
});
