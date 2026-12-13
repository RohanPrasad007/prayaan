import { randomUUID } from 'node:crypto';
import { expect, it, vi } from 'vitest';
import express from 'express';
import pg from 'pg';
import { config } from './config.js';
const adapter = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock('./db.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./db.js')>();
  return {
    ...actual,
    pool: { query: adapter.query },
    transaction: async (
      run: (client: { query: typeof adapter.query }) => unknown,
    ) => run({ query: adapter.query }),
  };
});
import { actorContext, adminPool, authPool } from './db.js';
import platform from './routes/platform.js';
import documents from './routes/documents.js';
import { verifyRuntimeDatabase } from './runtime-preflight.js';
import { type AuthedRequest, errorHandler } from './http.js';

const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(
  new URL(config.DATABASE_URL).hostname,
);
it.skipIf(loopback)(
  'executes bounded platform reads under the restricted role and rolls back every audit write; extras and outsiders are denied',
  async () => {
    const target = new URL(config.DATABASE_URL);
    if (
      !target.username.endsWith('.aqziacloliklfqxvtzjj') &&
      target.hostname !== 'db.aqziacloliklfqxvtzjj.supabase.co'
    )
      throw new Error('Canonical VT target required for existing-staff smoke');
    const owner = new pg.Client({ connectionString: config.DATABASE_URL });
    const runtime = new pg.Client({
      connectionString: config.RUNTIME_DATABASE_URL,
    });
    await owner.connect();
    await runtime.connect();
    await verifyRuntimeDatabase(runtime);
    let checked = 0;
    const staff = await owner.query(
      `select u.id,r.role from better_auth."user" u join app.platform_admin_roster r on r.email=lower(u.email) where r.active and u."emailVerified" and r.role=app.approved_platform_role(r.email) order by r.role desc`,
    );
    expect(staff.rows.length).toBeGreaterThan(0);
    const actors = staff.rows.map((row) => row.id as string),
      superActor = staff.rows.find((row) => row.role === 'SUPER_ADMIN')?.id as
        string | undefined;
    const extra = await owner.query(
      `select u.id from better_auth."user" u join app.platform_admin_roster r on r.email=lower(u.email) where app.approved_platform_role(r.email) is null limit 1`,
    );
    const samples: { type: string; id: string; ref: string }[] = [];
    for (const [type, table] of [
      ['business', 'businesses'],
      ['order', 'orders'],
      ['consignment', 'consignments'],
      ['trip', 'trips'],
    ]) {
      const sample = await owner.query(
        `select id,public_ref from app.${table} order by id desc limit 1`,
      );
      if (sample.rows[0])
        samples.push({
          type: type!,
          id: sample.rows[0].id,
          ref: sample.rows[0].public_ref,
        });
    }
    await runtime.query('begin');
    adapter.query.mockImplementation(async (sql: string, args: unknown[]) => {
      await runtime.query("select set_config('app.actor_user_id',$1,true)", [
        actorContext.getStore() ?? 'non-roster-test-actor',
      ]);
      return runtime.query(sql, args);
    });
    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => {
      const actor = req.header('x-test-actor') ?? superActor ?? actors[0]!;
      actorContext.run(actor, () => {
        (req as AuthedRequest).actor = {
          userId: actor,
          sessionId: 'database-boundary-test',
          sessionCreatedAt: new Date(),
        };
        next();
      });
    });
    app.use(platform, documents, errorHandler);
    const server = app.listen(0),
      address = server.address();
    if (!address || typeof address === 'string') throw Error('No test port');
    const base = `http://127.0.0.1:${address.port}/platform`;
    try {
      const paths = [
        '/me',
        '/overview',
        '/cases',
        '/document-review-queue?status=NEEDS_REVIEW',
        '/document-review-queue?status=EXPIRED',
        '/verifications?status=NEEDS_REVIEW',
        '/verifications?status=REJECTED',
        '/eway',
        '/ratings',
        '/operations?type=JOBS',
        '/operations?type=OUTBOX',
        ...(superActor ? ['/staff', '/audit'] : []),
      ];
      const document = await owner.query(
        'select id from app.vehicle_documents order by id limit 1',
      );
      expect(document.rows[0]).toBeTruthy();
      paths.push(`/document-reviews/VEHICLE_DOCUMENT/${document.rows[0].id}`);
      for (const sample of samples)
        paths.push(
          `/records?type=${sample.type}&q=${encodeURIComponent(sample.ref)}`,
          `/records/${sample.type}/${sample.id}`,
        );
      for (const path of paths) {
        await runtime.query('savepoint route_probe');
        const response = await fetch(base + path);
        const body = await response.json();
        expect(response.status, `${path}: ${body.error?.message ?? ''}`).toBe(
          200,
        );
        checked++;
        await runtime.query('rollback to savepoint route_probe');
      }
      const fleetOwner =
        await owner.query(`select d.owner_business_id,m.auth_user_id from app.vehicle_documents d
        join app.businesses b on b.id=d.owner_business_id and b.status='ACTIVE'
        join app.business_memberships m on m.business_id=b.id and m.status='ACTIVE'
        join app.business_capabilities c on c.business_id=b.id and c.capability='FLEET_OPERATOR' and c.status='ACTIVE' limit 1`);
      expect(fleetOwner.rows[0]).toBeTruthy();
      const fleetPath =
        base.replace('/platform', '') +
        '/documents?businessId=' +
        fleetOwner.rows[0].owner_business_id;
      const fleetResponse = await fetch(fleetPath, {
        headers: { 'x-test-actor': fleetOwner.rows[0].auth_user_id },
      });
      expect(fleetResponse.status).toBe(200);
      const fleetBody = await fleetResponse.json();
      expect(fleetBody.data.length).toBeGreaterThan(0);
      expect(
        fleetBody.data.every(
          (item: { reviewState: unknown }) => item.reviewState !== null,
        ),
      ).toBe(true);
      expect(
        (
          await fetch(fleetPath, {
            headers: { 'x-test-actor': 'non-roster-test-actor' },
          })
        ).status,
      ).toBe(403);
      checked += 2;
      for (const actor of [
        'non-roster-test-actor',
        ...(extra.rows[0] ? [extra.rows[0].id] : []),
      ])
        expect(
          (await fetch(base + '/me', { headers: { 'x-test-actor': actor } }))
            .status,
        ).toBe(403);
      for (const actor of actors.filter((id) => id !== superActor)) {
        expect(
          (await fetch(base + '/audit', { headers: { 'x-test-actor': actor } }))
            .status,
        ).toBe(403);
      }
      const support = await owner.query(
        'select id,status from app.driver_support_requests order by id limit 1',
      );
      let triageRollback = false;
      if (support.rows[0]) {
        await runtime.query('savepoint triage_probe');
        const target = support.rows[0].id,
          key = randomUUID(),
          body = {
            action: 'STATE',
            state: 'ACKNOWLEDGED',
            reason: 'Controlled rollback-only Admin audit regression',
          };
        const post = (value: object) =>
          fetch(`${base}/cases/SUPPORT/${target}/triage`, {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              'idempotency-key': key,
            },
            body: JSON.stringify(value),
          });
        const first = await post(body);
        expect(first.status).toBe(200);
        expect((await first.json()).data.replayed).toBe(false);
        const repeated = await post(body);
        expect(repeated.status).toBe(200);
        expect((await repeated.json()).data.replayed).toBe(true);
        expect((await post({ ...body, state: 'CLOSED_INTERNAL' })).status).toBe(
          409,
        );
        const detail = await fetch(`${base}/cases/SUPPORT/${target}`);
        expect((await detail.json()).data.internalState).toBe('ACKNOWLEDGED');
        const current = await runtime.query(
          'select status from app.driver_support_requests where id=$1',
          [target],
        );
        expect(current.rows[0].status).toBe(support.rows[0].status);
        await runtime.query('rollback to savepoint triage_probe');
        triageRollback = true;
      }
      console.info(
        JSON.stringify({
          boundedReadPaths: checked,
          triageRollback,
          extraAndOutsiderDenial: true,
        }),
      );
      expect(checked).toBeGreaterThanOrEqual(13);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await runtime.query('rollback');
      await runtime.end();
      await owner.end();
      await Promise.all([adminPool.end(), authPool.end()]);
    }
  },
  60000,
);
