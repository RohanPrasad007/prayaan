import { afterAll, expect, it } from 'vitest';
import { adminPool } from './db.js';
afterAll(async () => {
  await adminPool.end();
});
it('allows an optional note but preserves actual reviewer/time and road provenance constraints', async () => {
  const rows = await adminPool.query(
    "select conname,pg_get_expr(conbin,conrelid) as expression from pg_constraint where conrelid='app.route_legs'::regclass and conname in ('route_legs_road_provenance_check','route_legs_cargo_fit_review_pair_check')",
  );
  const road = rows.rows.find(
    (r) => r.conname === 'route_legs_road_provenance_check',
  )?.expression;
  const cargo = rows.rows.find(
    (r) => r.conname === 'route_legs_cargo_fit_review_pair_check',
  )?.expression;
  expect(road).toBeTruthy();
  expect(cargo).toBeTruthy();
  const roadAllowed = async (
    note: string | null,
    reviewer: string | null,
    provider: string | null = 'GEOAPIFY',
    distanceM = 1000,
    durationSeconds = 120,
  ) =>
    (
      await adminPool.query(
        `select (${road}) as allowed from (select 'ROAD_PROVIDER'::text as source,$4::integer as distance_m,$5::integer as duration_seconds,$3::text as road_provider,'drive'::text as road_profile,now() as road_observed_at,'{}'::jsonb as road_geometry,2 as route_version,now() as road_reviewed_at,$2::text as road_reviewed_by,$1::text as road_review_note) fixture`,
        [note, reviewer, provider, distanceM, durationSeconds],
      )
    ).rows[0].allowed;
  expect(await roadAllowed(null, 'reviewer')).toBe(true);
  expect(await roadAllowed('ok', 'reviewer')).toBe(true);
  expect(await roadAllowed(null, null)).toBe(false);
  expect(await roadAllowed(null, 'reviewer', null)).toBe(false);
  expect(await roadAllowed(null, 'reviewer', 'GEOAPIFY', 0, 0)).toBe(true);
  expect(await roadAllowed(null, 'reviewer', 'GEOAPIFY', 1000, 0)).toBe(false);
  expect(await roadAllowed(null, 'reviewer', 'GEOAPIFY', 0, -1)).toBe(false);
  const cargoAllowed = async (
    note: string | null,
    reviewer: string | null,
    time: boolean,
  ) =>
    (
      await adminPool.query(
        `select (${cargo}) as allowed from (select $1::text as cargo_fit_review_note,$2::text as cargo_fit_reviewed_by,case when $3::boolean then now() else null end as cargo_fit_reviewed_at) fixture`,
        [note, reviewer, time],
      )
    ).rows[0].allowed;
  expect(await cargoAllowed(null, 'reviewer', true)).toBe(true);
  expect(await cargoAllowed('ok', 'reviewer', true)).toBe(true);
  expect(await cargoAllowed('text', null, false)).toBe(false);
  expect(await cargoAllowed(null, 'reviewer', false)).toBe(false);
  expect(await cargoAllowed(null, null, true)).toBe(false);
  expect(await cargoAllowed(null, null, false)).toBe(true);
});
