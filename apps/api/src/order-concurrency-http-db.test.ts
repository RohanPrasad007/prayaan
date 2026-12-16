import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { setTimeout as pause } from 'node:timers/promises';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { withCurrentCommerceFixture } from './testing/current-commerce-http-fixture.js';
import * as db from './db.js';
import { createApp } from './server.js';
import { assertIsolatedAdminFixture } from './isolated-admin-fixture.js';

const controls = vi.hoisted(() => ({
  codes: new Map<string, string>(),
  route: undefined as undefined | (() => Promise<void>),
}));
vi.mock('./email-otp-delivery.js', () => ({
  sendEmailOtp: vi.fn(async (email: string, code: string) => {
    controls.codes.set(email, code);
  }),
}));
vi.mock('./road-routing.js', async (original) => ({
  ...(await original<typeof import('./road-routing.js')>()),
  roadRoute: vi.fn(async () => {
    await controls.route?.();
    return {
      provider: 'OPENROUTESERVICE',
      profile: 'driving-car',
      distanceM: 25000,
      durationSeconds: 1800,
      observedAt: new Date().toISOString(),
      truckSafe: false,
    };
  }),
}));

let server: Server;
let base: string;
let runtimeLogin: string;

beforeAll(async () => {
  vi.stubEnv('NODE_ENV', 'test');
  vi.stubEnv('EMAIL_OTP_MODE', 'smtp');
  vi.stubEnv('SMTP_HOST', 'smtp.example.test');
  vi.stubEnv('SMTP_USER', 'ci@example.test');
  vi.stubEnv('SMTP_PASSWORD', 'ci-only-placeholder');
  vi.stubEnv('SMTP_FROM', 'ci@example.test');
  assertIsolatedAdminFixture();
  runtimeLogin = (await db.pool.query('select session_user as name')).rows[0]
    .name;
  server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}, 60_000);

afterAll(async () => {
  if (server)
    await new Promise<void>((resolve) => server.close(() => resolve()));
  if (db)
    await Promise.all([db.pool.end(), db.authPool.end(), db.adminPool.end()]);
  vi.unstubAllEnvs();
});

async function withOrderFixture(
  run: Parameters<typeof withCurrentCommerceFixture>[1],
) {
  try {
    await withCurrentCommerceFixture(
      { base, codeForEmail: (email) => controls.codes.get(email) },
      run,
    );
  } finally {
    controls.route = undefined;
  }
}

/** Hold the provider boundary to prove requests overlap without timing sleeps. */
function holdRoadRequests(count = 1) {
  let entered = 0;
  let onReady!: () => void;
  let release!: () => void;
  const ready = new Promise<void>((resolve) => {
    onReady = resolve;
  });
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  controls.route = async () => {
    if (++entered === count) onReady();
    await released;
  };
  return { ready, release };
}

async function expectTwoLockWaiters(pattern: string) {
  const deadline = Date.now() + 10_000;
  let waiting = 0;
  while (waiting < 2 && Date.now() < deadline) {
    const locks = await db.adminPool.query(
      `select count(*)::int as n from pg_stat_activity
      where datname=current_database() and usename=$2 and wait_event_type='Lock'
      and query ilike $1`,
      [pattern, runtimeLogin],
    );
    waiting = locks.rows[0].n;
    if (waiting < 2) await pause(10);
  }
  expect(
    waiting,
    'Both restricted HTTP transactions must overlap at the row lock',
  ).toBe(2);
}

it('overlapping identical submissions save one fixed-freight order and replay its exact response', async () => {
  await withOrderFixture(async (f) => {
    const key = randomUUID();
    const road = holdRoadRequests();
    const first = f.submit(key);
    let duplicate;
    try {
      await Promise.race([
        road.ready,
        first.then((reply) => {
          throw new Error(
            `Order returned before the controlled road boundary: ${JSON.stringify(reply)}`,
          );
        }),
      ]);
      duplicate = await f.submit(key);
    } finally {
      road.release();
    }
    const saved = await first;
    expect(saved.status, JSON.stringify(saved.body)).toBe(201);
    expect(duplicate).toMatchObject({
      status: 409,
      body: { error: { code: 'REQUEST_IN_PROGRESS' } },
    });
    const replay = await f.submit(key);
    expect(replay).toEqual(saved);
    const rows = await db.adminPool.query(
      'select id,freight_total_minor,advance_schedule from app.orders where buyer_business_id=$1',
      [f.businesses[1]],
    );
    expect(rows.rows).toHaveLength(1);
    expect(rows.rows[0]).toMatchObject({
      id: saved.body.data.id,
      advance_schedule: 'UPFRONT_20_TOTAL',
    });
    expect(BigInt(rows.rows[0].freight_total_minor)).toBeGreaterThan(0n);
    const effects = await db.adminPool.query(
      `select
      (select count(*)::int from app.stock_ledger where order_id=$1 and event_kind='ORDER_RESERVED') as reservations,
      (select count(*)::int from app.freight_estimates f join app.consignments c on c.id=f.consignment_id where c.order_id=$1 and f.source='PLATFORM_TARIFF') as freight,
      (select available_qty::text from app.product_lots where id=$2) as stock`,
      [saved.body.data.id, f.lot],
    );
    expect(effects.rows[0]).toEqual({
      reservations: 1,
      freight: 1,
      stock: '8.0000',
    });
  });
});

it('changed terms under an in-flight or completed key never create another order', async () => {
  await withOrderFixture(async (f) => {
    const key = randomUUID();
    const road = holdRoadRequests();
    const first = f.submit(key);
    let changed;
    try {
      await Promise.race([
        road.ready,
        first.then((reply) => {
          throw new Error(
            `Order returned before the controlled road boundary: ${JSON.stringify(reply)}`,
          );
        }),
      ]);
      changed = await f.submit(key, f.body(1, 3));
    } finally {
      road.release();
    }
    const saved = await first;
    expect(saved.status, JSON.stringify(saved.body)).toBe(201);
    expect(changed).toMatchObject({
      status: 409,
      body: { error: { code: 'IDEMPOTENCY_MISMATCH' } },
    });
    expect(await f.submit(key, f.body(1, 3))).toMatchObject({
      status: 409,
      body: { error: { code: 'IDEMPOTENCY_MISMATCH' } },
    });
    const rows = await db.adminPool.query(
      'select id from app.orders where buyer_business_id=$1',
      [f.businesses[1]],
    );
    expect(rows.rows).toEqual([{ id: saved.body.data.id }]);
    const stock = await db.adminPool.query(
      'select available_qty::text from app.product_lots where id=$1',
      [f.lot],
    );
    expect(stock.rows[0].available_qty).toBe('8.0000');
  });
});

it('two independent Buyer sessions cannot oversell the same committed stock', async () => {
  await withOrderFixture(async (f) => {
    const blocker = await db.adminPool.connect();
    const road = holdRoadRequests(2);
    let requests: ReturnType<typeof f.submit>[] = [];
    try {
      await blocker.query('begin');
      // Compatible with both FK KEY SHARE checks, but blocks reservation writers.
      await blocker.query(
        'select id from app.product_lots where id=$1 for no key update',
        [f.lot],
      );
      requests = [
        f.submit(randomUUID(), f.body(1, 7), 1),
        f.submit(randomUUID(), f.body(2, 7), 2),
      ];
      await Promise.race([
        road.ready,
        ...requests.map((request) =>
          request.then((reply) => {
            throw new Error(
              `Order returned before both road requests overlapped: ${JSON.stringify(reply)}`,
            );
          }),
        ),
      ]);
      road.release();
      await expectTwoLockWaiters('%from app.product_lots%for%update%');
    } finally {
      road.release();
      await blocker.query('rollback');
      blocker.release();
      await Promise.allSettled(requests);
    }
    const replies = await Promise.all(requests);
    expect(
      replies.map((r) => r.status).sort(),
      JSON.stringify(replies),
    ).toEqual([201, 409]);
    expect(replies.find((r) => r.status === 409)!.body.error.code).toBe(
      'LOT_CHANGED',
    );
    const success = replies.find((r) => r.status === 201)!;
    const rows = await db.adminPool.query(
      'select id from app.orders where buyer_business_id=any($1::uuid[])',
      [f.businesses.slice(1)],
    );
    expect(rows.rows).toEqual([{ id: success.body.data.id }]);
    const stock = await db.adminPool.query(
      `select available_qty::text,
      (select count(*)::int from app.stock_ledger where lot_id=$1 and event_kind='ORDER_RESERVED') as reservations from app.product_lots where id=$1`,
      [f.lot],
    );
    expect(stock.rows[0]).toEqual({ available_qty: '3.0000', reservations: 1 });
  });
});

it('overlapping pre-loading cancellations restock and revise the advance exactly once', async () => {
  await withOrderFixture(async (f) => {
    const booked = await f.submit(randomUUID());
    expect(booked.status, JSON.stringify(booked.body)).toBe(201);
    const order = booked.body.data.id as string;
    const cargo = await db.adminPool.query(
      'select id from app.consignments where order_id=$1',
      [order],
    );
    const id = cargo.rows[0].id as string;
    // A fixture-owned row lock makes both independent HTTP transactions wait at
    // the same business-state boundary. Observe those waits before releasing it.
    const blocker = await db.adminPool.connect();
    let requests: ReturnType<typeof f.request>[] = [];
    try {
      await blocker.query('begin');
      await blocker.query('select id from app.orders where id=$1 for update', [
        order,
      ]);
      requests = [
        f.request(`/consignments/${id}/cancel`, randomUUID(), {
          reason: 'Controlled concurrent cancellation',
        }),
        f.request(`/consignments/${id}/cancel`, randomUUID(), {
          reason: 'Controlled concurrent cancellation',
        }),
      ];
      await expectTwoLockWaiters('%from app.orders%for update%');
    } finally {
      await blocker.query('rollback');
      blocker.release();
      // Do not leave requests running if the concurrency observation fails.
      await Promise.allSettled(requests);
    }
    const replies = await Promise.all(requests);
    expect(replies.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(['INVALID_ORDER_STATE', 'INVALID_CONSIGNMENT_STATE']).toContain(
      replies.find((r) => r.status === 409)!.body.error.code,
    );
    const saved = await db.adminPool.query(
      `select status,total_minor::text,advance_due_minor::text,
      (select status from app.consignments where order_id=$1) as consignment_status,
      (select available_qty::text from app.product_lots where id=$2) as stock,
      (select count(*)::int from app.stock_ledger where order_id=$1 and event_kind='CONSIGNMENT_CANCELLED') as restocks,
      (select count(*)::int from app.order_payment_adjustments where order_id=$1 and adjustment_type='REVISED_ADVANCE_DUE') as adjustments
      from app.orders where id=$1`,
      [order, f.lot],
    );
    expect(saved.rows[0]).toEqual({
      status: 'CANCELLED',
      consignment_status: 'CANCELLED',
      total_minor: '0',
      advance_due_minor: '0',
      stock: '10.0000',
      restocks: 1,
      adjustments: 1,
    });
  });
});

it('accepts the current platform freight before advance and replays acceptance without another version change', async () => {
  await withOrderFixture(async (f) => {
    const booked = await f.submit(randomUUID());
    expect(booked.status, JSON.stringify(booked.body)).toBe(201);
    const order = booked.body.data;
    const estimates = await db.adminPool.query(
      `select f.id,f.source,f.accepted_at from app.freight_estimates f
      join app.consignments c on c.id=f.consignment_id where c.order_id=$1 and f.superseded_at is null`,
      [order.id],
    );
    expect(estimates.rows).toHaveLength(1);
    expect(estimates.rows[0]).toMatchObject({
      source: 'PLATFORM_TARIFF',
      accepted_at: null,
    });
    const key = randomUUID();
    const terms = {
      estimateIds: estimates.rows.map((e) => e.id),
      expectedOrderVersion: Number(order.version),
      expectedTotalMinor: order.total_minor,
    };
    const accepted = await f.request(
      `/orders/${order.id}/accept-freight`,
      key,
      terms,
    );
    expect(accepted.status, JSON.stringify(accepted.body)).toBe(200);
    expect(
      await f.request(`/orders/${order.id}/accept-freight`, key, terms),
    ).toEqual(accepted);
    const persisted = await db.adminPool.query(
      'select * from app.orders where id=$1',
      [order.id],
    );
    const saved = persisted.rows[0];
    expect(Number(saved.version)).toBe(Number(order.version) + 1);
    expect(saved.advance_schedule).toBe('UPFRONT_20_TOTAL');
    expect(BigInt(saved.advance_due_minor)).toBe(
      (BigInt(saved.total_minor) + 4n) / 5n,
    );
    const freight = await db.adminPool.query(
      'select accepted_at from app.freight_estimates where id=$1',
      [estimates.rows[0].id],
    );
    expect(freight.rows[0].accepted_at).toBeInstanceOf(Date);
  });
});
