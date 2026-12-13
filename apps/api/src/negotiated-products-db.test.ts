import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import express from 'express';
import { afterAll, expect, it } from 'vitest';
import { actorContext, adminPool, authPool, pool } from './db.js';
import { errorHandler, type AuthedRequest } from './http.js';
import offersRouter from './routes/offers.js';
afterAll(async () => {
  await Promise.all([pool.end(), authPool.end(), adminPool.end()]);
});
it('preserves all mixed-unit products, freezes units, scopes participants and rejects stale responses with real HTTP/RLS', async () => {
  const installedSchema = process.env.VT_TEST_INSTALLED_MIGRATIONS === '1';
  if (installedSchema) {
    const installed = await adminPool.query(
      "select 1 from prayaan_meta.schema_migrations where version='20261211017100' and source='APPLIED'",
    );
    expect(
      installed.rowCount,
      'Installed-schema acceptance requires applied migration 171',
    ).toBe(1);
  }
  const users = Array.from({ length: 3 }, () => randomUUID()),
    businesses = Array.from({ length: 3 }, () => randomUUID()),
    lots = Array.from({ length: 3 }, () => randomUUID());
  const app = express();
  app.use(express.json());
  app.use((request, _response, next) => {
    const index = Number(request.header('x-test-actor') ?? 0);
    actorContext.run(users[index]!, () => {
      (request as AuthedRequest).actor = {
        userId: users[index]!,
        sessionId: randomUUID(),
        sessionCreatedAt: new Date(),
      };
      next();
    });
  });
  app.use(offersRouter, errorHandler);
  const server = app.listen(0);
  try {
    for (let i = 0; i < 3; i++) {
      await adminPool.query(
        'insert into better_auth."user"(id,name,email,"emailVerified") values($1,$2,$3,true)',
        [users[i], `Negotiated fixture ${i}`, `${users[i]}@example.test`],
      );
      await adminPool.query(
        "insert into app.businesses(id,public_ref,name,kind,created_by) values($1,$2,$3,'VENDOR',$4)",
        [
          businesses[i],
          `NEG-${businesses[i]}`,
          `Negotiated fixture ${i}`,
          users[i],
        ],
      );
      await adminPool.query(
        "insert into app.business_memberships(business_id,auth_user_id,role) values($1,$2,'OWNER')",
        [businesses[i], users[i]],
      );
      await adminPool.query(
        "insert into app.business_capabilities(business_id,capability,status) values($1,$2,'ACTIVE') on conflict(business_id,capability) do update set status='ACTIVE'",
        [businesses[i], i === 0 ? 'BUYER' : 'SELLER'],
      );
    }
    for (let i = 0; i < 3; i++)
      await adminPool.query(
        "insert into app.product_lots(id,public_ref,seller_business_id,title,unit_code,asking_price_minor,available_qty,minimum_order_qty,status) values($1,$2,$3,$4,$5,100,20,1,'PUBLISHED')",
        [
          lots[i],
          `NEG-LOT-${lots[i]}`,
          businesses[i === 2 ? 2 : 1],
          i === 1 ? 'Oil' : 'Grain',
          i === 1 ? 'LITRE' : 'KG',
        ],
      );
    const address = server.address();
    if (!address || typeof address === 'string')
      throw Error('Missing fixture port');
    const call = (method: string, path: string, body?: unknown, actor = 0) =>
      fetch(`http://127.0.0.1:${address.port}${path}`, {
        method,
        headers: {
          'content-type': 'application/json',
          'x-test-actor': String(actor),
          'idempotency-key': randomUUID(),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        signal: AbortSignal.timeout(20000),
      });
    const items = [
      { lotId: lots[0], quantity: 2, unitPriceMinor: 125 },
      { lotId: lots[1], quantity: 3, unitPriceMinor: 200 },
    ];
    const create = async () => {
      const response = await call('POST', '/offers', {
        lotId: lots[0],
        buyerBusinessId: businesses[0],
        proposedByBusinessId: businesses[0],
        validUntil: new Date(Date.now() + 86400000).toISOString(),
        items,
      });
      expect(response.status, await response.clone().text()).toBe(201);
      return (await response.json()).data.id as string;
    };
    const request = {
      lotId: lots[0],
      buyerBusinessId: businesses[0],
      proposedByBusinessId: businesses[0],
      validUntil: new Date(Date.now() + 86400000).toISOString(),
      items,
    };
    const selfTrade = await call(
      'POST',
      '/offers',
      {
        ...request,
        buyerBusinessId: businesses[1],
        proposedByBusinessId: businesses[1],
      },
      1,
    );
    expect(selfTrade.status).toBe(400);
    expect((await selfTrade.json()).error.code).toBe('SELF_OFFER');
    const foreignActor = await call('POST', '/offers', {
      ...request,
      proposedByBusinessId: businesses[2],
    });
    expect(foreignActor.status).toBe(400);
    expect((await foreignActor.json()).error.code).toBe('INVALID_OFFER_ACTOR');
    expect((await call('POST', '/offers', request, 2)).status).toBe(403);
    expect(
      (
        await call('POST', '/offers', {
          ...request,
          proposedByBusinessId: businesses[1],
        })
      ).status,
    ).toBe(403);
    const sellerActingAsBuyer = await call(
      'POST',
      '/offers',
      {
        ...request,
        buyerBusinessId: businesses[2],
        proposedByBusinessId: businesses[2],
      },
      2,
    );
    expect(sellerActingAsBuyer.status).toBe(403);
    const id = await create();
    for (const actor of [0, 1]) {
      const inbox = await call(
        'GET',
        `/offers/mine?businessId=${businesses[actor]}`,
        undefined,
        actor,
      );
      expect(inbox.status).toBe(200);
      expect(
        (await inbox.json()).data.some((row: { id: string }) => row.id === id),
      ).toBe(true);
    }
    expect(
      (
        await call(
          'GET',
          `/offers/mine?businessId=${businesses[0]}`,
          undefined,
          2,
        )
      ).status,
    ).toBe(403);
    const outsiderInbox = await call(
      'GET',
      `/offers/mine?businessId=${businesses[2]}`,
      undefined,
      2,
    );
    expect(outsiderInbox.status).toBe(200);
    expect(
      (await outsiderInbox.json()).data.some(
        (row: { id: string }) => row.id === id,
      ),
    ).toBe(false);
    const selfAccept = await call('POST', `/offers/${id}/respond`, {
      responseType: 'ACCEPT',
      businessId: businesses[0],
      expectedVersion: 1,
    });
    expect(selfAccept.status).toBe(403);
    expect((await selfAccept.json()).error.code).toBe('WRONG_OFFER_ACTOR');
    const outsiderAccept = await call(
      'POST',
      `/offers/${id}/respond`,
      {
        responseType: 'ACCEPT',
        businessId: businesses[1],
        expectedVersion: 1,
      },
      2,
    );
    expect(outsiderAccept.status).toBe(404);

    const read = async (actor = 0) => {
      const r = await call('GET', `/offers/${id}`, undefined, actor);
      expect(r.status, await r.clone().text()).toBe(200);
      return (await r.json()).data;
    };
    const first = await read(),
      seller = await read(1);
    expect(first.items.map((r: { lot_id: string }) => r.lot_id)).toEqual(
      seller.items.map((r: { lot_id: string }) => r.lot_id),
    );
    expect(first.versions[0].terms_snapshot.items).toEqual([
      { ...items[0], unitCode: 'KG', title: 'Grain', lineTotalMinor: '250' },
      { ...items[1], unitCode: 'LITRE', title: 'Oil', lineTotalMinor: '600' },
    ]);
    expect((await call('GET', `/offers/${id}`, undefined, 2)).status).toBe(404);
    const counter = await call(
      'POST',
      `/offers/${id}/respond`,
      {
        responseType: 'COUNTEROFFER',
        businessId: businesses[1],
        expectedVersion: 1,
        items: [items[0], { ...items[1], quantity: 4, unitPriceMinor: 225 }],
      },
      1,
    );
    expect(counter.status, await counter.clone().text()).toBe(200);
    const second = await read();
    expect(second.version).toBe(2);
    expect(second.items).toHaveLength(2);
    expect(second.total_minor).toBe('1150');
    expect(second.versions[0].terms_snapshot.totalMinor).toBe('850');
    expect(second.versions[1].terms_snapshot.items[1]).toMatchObject({
      unitCode: 'LITRE',
      quantity: 4,
      unitPriceMinor: 225,
      lineTotalMinor: '900',
    });
    for (const responseType of ['ACCEPT', 'REJECT', 'COUNTEROFFER']) {
      const stale = await call('POST', `/offers/${id}/respond`, {
        responseType,
        businessId: businesses[0],
        expectedVersion: 1,
        ...(responseType === 'COUNTEROFFER' ? { items } : {}),
      });
      expect(stale.status).toBe(409);
      expect((await stale.json()).error.code).toBe('OFFER_VERSION_CHANGED');
    }
    for (const invalid of [
      [items[0], items[0]],
      [items[1]],
      [items[0], { ...items[1], lotId: lots[2] }],
      [items[0], { ...items[1], quantity: 0.5 }],
      [items[0], { ...items[1], quantity: 30 }],
    ]) {
      const response = await call('POST', `/offers/${id}/respond`, {
        responseType: 'COUNTEROFFER',
        businessId: businesses[0],
        expectedVersion: 2,
        items: invalid,
      });
      expect([400, 409]).toContain(response.status);
      expect((await read()).version).toBe(2);
    }
    const withdrawn = await call(
      'POST',
      `/offers/${id}/withdraw`,
      { expectedVersion: 1 },
      1,
    );
    expect(withdrawn.status).toBe(409);
    const otherPartyWithdrawal = await call(
      'POST',
      `/offers/${id}/withdraw`,
      { expectedVersion: 2 },
      0,
    );
    expect(otherPartyWithdrawal.status).toBe(403);
    expect((await read()).status).toBe('COUNTERED');
    const outsiderWithdrawal = await call(
      'POST',
      `/offers/${id}/withdraw`,
      { expectedVersion: 2 },
      2,
    );
    expect(outsiderWithdrawal.status).toBe(404);
    const counterWithdrawal = await call(
      'POST',
      `/offers/${id}/withdraw`,
      { expectedVersion: 2 },
      1,
    );
    expect(
      installedSchema ? [200] : [200, 503],
      await counterWithdrawal.clone().text(),
    ).toContain(counterWithdrawal.status);
    if (counterWithdrawal.status === 503)
      expect((await counterWithdrawal.json()).error.code).toBe(
        'SCHEMA_MIGRATION_REQUIRED',
      );
    if (counterWithdrawal.status === 200) {
      expect((await counterWithdrawal.json()).data.status).toBe('WITHDRAWN');
      expect((await read()).status).toBe('WITHDRAWN');
      const repeated = await call(
        'POST',
        `/offers/${id}/withdraw`,
        { expectedVersion: 2 },
        1,
      );
      expect(repeated.status).toBe(409);
    }
    const sellerDraft = await call(
      'POST',
      '/offers',
      {
        lotId: lots[0],
        buyerBusinessId: businesses[0],
        proposedByBusinessId: businesses[1],
        validUntil: new Date(Date.now() + 86400000).toISOString(),
        items,
      },
      1,
    );
    expect(sellerDraft.status).toBe(201);
    const draftId = (await sellerDraft.json()).data.id;
    const validWithdrawal = await call(
      'POST',
      `/offers/${draftId}/withdraw`,
      { expectedVersion: 1 },
      1,
    );
    expect(validWithdrawal.status, await validWithdrawal.clone().text()).toBe(
      200,
    );
    expect((await validWithdrawal.json()).data.status).toBe('WITHDRAWN');
    const changed = await create();
    await adminPool.query(
      "update app.product_lots set unit_code='BOX' where id=$1",
      [lots[1]],
    );
    const changedUnit = await call(
      'POST',
      `/offers/${changed}/respond`,
      { responseType: 'ACCEPT', businessId: businesses[1], expectedVersion: 1 },
      1,
    );
    expect(changedUnit.status, await changedUnit.clone().text()).toBe(409);
    expect((await changedUnit.json()).error.code).toBe('OFFER_UNITS_CHANGED');
    await adminPool.query(
      "update app.product_lots set unit_code='LITRE' where id=$1",
      [lots[1]],
    );
    const rejected = await create();
    expect(
      (
        await call(
          'POST',
          `/offers/${rejected}/respond`,
          {
            responseType: 'REJECT',
            businessId: businesses[1],
            expectedVersion: 1,
          },
          1,
        )
      ).status,
    ).toBe(200);
    const expired = await create();
    await adminPool.query(
      "update app.offers set valid_until=now()-interval '1 hour' where id=$1",
      [expired],
    );
    expect(
      (
        await call(
          'POST',
          `/offers/${expired}/respond`,
          {
            responseType: 'ACCEPT',
            businessId: businesses[1],
            expectedVersion: 1,
          },
          1,
        )
      ).status,
    ).toBe(409);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await adminPool.query(
      'delete from app.idempotency_records where actor_user_id=any($1::text[])',
      [users],
    );
    await adminPool.query('delete from app.offers where buyer_business_id=$1', [
      businesses[0],
    ]);
    await adminPool.query(
      'delete from app.product_lots where id=any($1::uuid[])',
      [lots],
    );
    await adminPool.query(
      'delete from app.business_capabilities where business_id=any($1::uuid[])',
      [businesses],
    );
    await adminPool.query(
      'delete from app.business_memberships where business_id=any($1::uuid[])',
      [businesses],
    );
    await adminPool.query(
      'delete from app.businesses where id=any($1::uuid[])',
      [businesses],
    );
    await adminPool.query(
      'delete from better_auth."user" where id=any($1::text[])',
      [users],
    );
  }
}, 180000);

it('compiles the proposer-withdrawal migration and rolls back its entire catalog change', async () => {
  const sql = await readFile(
    new URL(
      '../../../infra/database/migrations/20261211017100_offer_proposer_withdrawal.sql',
      import.meta.url,
    ),
    'utf8',
  );
  const client = await adminPool.connect();
  const before = (
    await client.query(
      "select pg_get_functiondef('app.guard_offer_runtime_update()'::regprocedure) as source",
    )
  ).rows[0].source;
  try {
    await client.query('begin');
    await client.query(sql);
    const compiled = (
      await client.query(
        "select pg_get_functiondef('app.guard_offer_runtime_update()'::regprocedure) as source",
      )
    ).rows[0].source;
    expect(compiled).toContain('app.actor_member(old.proposed_by_business_id)');
  } finally {
    await client.query('rollback');
    const after = (
      await client.query(
        "select pg_get_functiondef('app.guard_offer_runtime_update()'::regprocedure) as source",
      )
    ).rows[0].source;
    client.release();
    expect(after).toBe(before);
  }
});
