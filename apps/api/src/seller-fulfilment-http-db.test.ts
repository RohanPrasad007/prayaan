import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import express from 'express';
import pg from 'pg';
import { expect, it, vi } from 'vitest';
import { config } from './config.js';
const state = vi.hoisted(() => ({
  client: null as pg.Client | null,
}));
vi.mock('./db.js', async (original) => ({
  ...(await original<typeof import('./db.js')>()),
  pool: {
    query: (...args: unknown[]) =>
      Reflect.apply(state.client!.query, state.client, args),
  },
  transaction: async (run: (client: pg.Client) => Promise<unknown>) => {
    await state.client!.query('savepoint http_write');
    try {
      const result = await run(state.client!);
      await state.client!.query('release savepoint http_write');
      return result;
    } catch (error) {
      await state.client!.query('rollback to savepoint http_write');
      await state.client!.query('release savepoint http_write');
      throw error;
    }
  },
}));
import routes from './routes/seller-dispatch.js';
import { errorHandler } from './http.js';
it('executes isolated seller dispatch, proof and per-cargo buyer confirmation with real RLS and rollback-only fixtures', async () => {
  const client = new pg.Client({
    connectionString: config.DATABASE_URL,
    connectionTimeoutMillis: 10000,
    query_timeout: 15000,
  });
  state.client = client;
  await client.connect();
  const users = Array.from({ length: 4 }, () => randomUUID()),
    biz = Array.from({ length: 3 }, () => randomUUID()),
    cargo = [randomUUID(), randomUUID()],
    order = randomUUID();
  let server: ReturnType<ReturnType<typeof express>['listen']> | undefined;
  try {
    await client.query('begin');
    await client.query("set local lock_timeout='5s'");
    await client.query("set local statement_timeout='15s'");
    await client.query('grant prayaan_api to current_user');
    for (const id of users)
      await client.query(
        `insert into better_auth."user"(id,name,email)values($1,'Seller fulfilment HTTP fixture',$2)`,
        [id, `${id}@example.test`],
      );
    for (let i = 0; i < 3; i++) {
      await client.query(
        "insert into app.businesses(id,public_ref,name,kind,created_by,self_dispatch_enabled)values($1,$2,'Seller fulfilment HTTP fixture','VENDOR',$3,true)",
        [biz[i], `FULHTTP-${biz[i]}`, users[i]],
      );
      await client.query(
        "insert into app.business_memberships(business_id,auth_user_id,role)values($1,$2,'OWNER')",
        [biz[i], users[i]],
      );
      await client.query(
        'insert into app.business_capabilities(business_id,capability)values($1,$2)',
        [biz[i], i === 0 ? 'BUYER' : 'SELLER'],
      );
    }
    await client.query(
      "insert into app.orders(id,public_ref,buyer_business_id,goods_subtotal_minor,freight_total_minor,total_minor,advance_due_minor,status,version)values($1,$2,$3,200,20,220,40,'CONFIRMED',2)",
      [order, `FULHTTP-${order}`, biz[0]],
    );
    for (let i = 0; i < 2; i++) {
      const category = randomUUID(),
        commodity = randomUUID(),
        lot = randomUUID(),
        beneficiary = randomUUID();
      await client.query(
        `insert into app.commodity_categories(id,code,name)values($1,$2,$3)`,
        [category, `FULHTTP-${category}`, `Fulfilment HTTP ${category}`],
      );
      await client.query(
        `insert into app.commodities(id,category_id,code,name)values($1,$2,$3,$4)`,
        [
          commodity,
          category,
          `FULHTTP-${commodity}`,
          `Fulfilment HTTP ${commodity}`,
        ],
      );
      await client.query(
        "insert into app.product_lots(id,public_ref,seller_business_id,title,unit_code,asking_price_minor,available_qty,minimum_order_qty,commodity_id)values($1,$2,$3,'Fixture lot','KG',100,10,1,$4)",
        [lot, `FULHTTP-${lot}`, biz[i + 1], commodity],
      );
      await client.query(
        "insert into app.order_items(order_id,seller_business_id,lot_id,title_snapshot,unit_code,quantity,unit_price_minor,line_total_minor)values($1,$2,$3,'Fixture lot','KG',1,100,100)",
        [order, biz[i + 1], lot],
      );
      await client.query(
        "insert into app.consignments(id,public_ref,order_id,seller_business_id,status,is_cargo_ready)values($1,$2,$3,$4,'READY',true)",
        [cargo[i], `FULHTTP-${cargo[i]}`, order, biz[i + 1]],
      );
      await client.query(
        "insert into app.bank_beneficiary_versions(id,business_id,version,account_holder,ifsc,account_last4,account_ciphertext,created_by)values($1,$2,1,'Fixture beneficiary','ABCD0123456','1234','fixture-not-real-account',$3)",
        [beneficiary, biz[i + 1], users[i + 1]],
      );
      await client.query(
        "insert into app.direct_bank_instructions(consignment_id,purpose,payer_business_id,payee_business_id,beneficiary_version_id,amount_minor,order_version,payment_reference,created_by,status)values($1,'GOODS',$2,$3,$4,100,1,$5,$6,'PAYEE_CONFIRMED')",
        [
          cargo[i],
          biz[0],
          biz[i + 1],
          beneficiary,
          `FULHTTP-${cargo[i]}`,
          users[0],
        ],
      );
      await client.query(
        "insert into app.transport_requests(consignment_id,public_ref,status)values($1,$2,'OPEN')",
        [cargo[i], `FULHTTP-${cargo[i]}`],
      );
    }
    await client.query('set local role prayaan_api');
    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => {
      const user = users[Number(req.header('x-fixture-actor') ?? 1)]!;
      Object.assign(req, { actor: { userId: user, sessionId: randomUUID() } });
      void client
        .query("select set_config('app.actor_user_id',$1,true)", [user])
        .then(() => next(), next);
    });
    app.use(routes, errorHandler);
    server = app.listen(0);
    await once(server, 'listening');
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    let seq = 0;
    const send = (
      i: number,
      suffix = '',
      body: unknown = {
        vehicleRegistration: 'MH12AB1234',
        driverName: 'Fixture Driver',
        driverPhoneE164: '+919876543210',
      },
      actor = 1,
      key = `fulfilment-http-${++seq}`,
    ) =>
      fetch(`${base}/consignments/${cargo[i]}/self-dispatch${suffix}`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-fixture-actor': String(actor),
          'idempotency-key': key,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(20000),
      });
    expect((await send(0, '', undefined, 3)).status).toBe(404);
    expect((await send(0, '', undefined, 0)).status).toBe(403);
    const key = 'fulfilment-http-replay-key';
    const dispatched = await send(0, '', undefined, 1, key);
    expect(dispatched.status).toBe(201);
    const snapshot = await dispatched.json();
    expect(snapshot.data).toMatchObject({
      consignment_id: cargo[0],
      status: 'IN_TRANSIT',
    });
    const replay = await send(0, '', undefined, 1, key);
    expect(replay.status).toBe(201);
    expect(await replay.json()).toEqual(snapshot);
    expect((await send(0)).status).toBe(409);
    expect(
      (
        await send(0, '/submit-delivery', {
          proofReference: 'short',
          receiverName: 'Receiver',
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await send(0, '/submit-delivery', {
          proofReference: 'POD-FIXTURE-001',
          receiverName: 'Fixture Receiver',
        })
      ).status,
    ).toBe(200);
    // Other sellers can still dispatch their own READY cargo after the aggregate advanced.
    expect((await send(1, '', undefined, 2)).status).toBe(201);
    await client.query("select set_config('app.actor_user_id',$1,true)", [
      users[0],
    ]);
    expect(
      (
        await client.query(
          'select count(*)::int as n from app.seller_dispatches where order_id=$1',
          [order],
        )
      ).rows[0].n,
    ).toBe(2);
    expect(
      (
        await client.query(
          'select status from app.transport_requests where consignment_id=$1',
          [cargo[1]],
        )
      ).rows[0].status,
    ).toBe('CANCELLED');
    // An unverified challenge must fail even in local development (never omit it).
    const confirmation = randomUUID();
    await client.query('reset role');
    const version = (
      await client.query('select version from app.consignments where id=$1', [
        cargo[0],
      ])
    ).rows[0].version;
    await client.query(
      "insert into app.action_confirmations(id,actor_user_id,action,resource_id,resource_version,code_hash,expires_at)values($1,$2,'CONFIRM_DELIVERY',$3,$4,'fixture-hash',now()+interval '5 minutes')",
      [confirmation, users[0], cargo[0], version],
    );
    await client.query('set local role prayaan_api');
    expect(
      (await send(0, '/confirm-delivery', { confirmationId: confirmation }, 0))
        .status,
    ).toBe(403);
    await client.query('reset role');
    await client.query(
      'update app.action_confirmations set verified_at=now() where id=$1',
      [confirmation],
    );
    await client.query('set local role prayaan_api');
    const accepted = await send(
      0,
      '/confirm-delivery',
      { confirmationId: confirmation },
      0,
    );
    expect(accepted.status).toBe(200);
    expect((await accepted.json()).data).toMatchObject({
      consignment_id: cargo[0],
      status: 'DELIVERED',
    });
    expect(
      (await send(0, '/confirm-delivery', { confirmationId: confirmation }, 0))
        .status,
    ).toBe(409);
    expect(
      (await client.query('select status from app.orders where id=$1', [order]))
        .rows[0].status,
    ).not.toBe('DELIVERED');
    expect(
      (
        await client.query('select status from app.consignments where id=$1', [
          cargo[1],
        ])
      ).rows[0].status,
    ).toBe('IN_TRANSIT');
    await client.query("select set_config('app.actor_user_id',$1,true)", [
      users[3],
    ]);
    expect(
      (
        await client.query(
          'select * from app.seller_dispatches where order_id=$1',
          [order],
        )
      ).rowCount,
    ).toBe(0);
  } finally {
    server?.close();
    await client.query('rollback');
    await client.end();
    state.client = null;
  }
}, 60000);
