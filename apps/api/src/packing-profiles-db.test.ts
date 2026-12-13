import { randomUUID } from 'node:crypto';
import express from 'express';
import { afterAll, expect, it } from 'vitest';
import { actorContext, adminPool, authPool, pool } from './db.js';
import { errorHandler, type AuthedRequest } from './http.js';
import packingProfiles from './routes/packing-profiles.js';

afterAll(async () => {
  await Promise.all([pool.end(), authPool.end(), adminPool.end()]);
});

it('versions seller packing declarations and isolates another business', async () => {
  const users = [randomUUID(), randomUUID()];
  const businesses = [randomUUID(), randomUUID()];
  let profileId: string | undefined;
  const app = express();
  app.use(express.json());
  app.use((request, _response, next) => {
    const actorIndex = Number(request.header('x-test-actor') ?? 0);
    actorContext.run(users[actorIndex]!, () => {
      (request as AuthedRequest).actor = {
        userId: users[actorIndex]!,
        sessionId: randomUUID(),
        sessionCreatedAt: new Date(),
      };
      next();
    });
  });
  app.use(packingProfiles, errorHandler);
  const server = app.listen(0);
  try {
    for (const [index, user] of users.entries()) {
      await adminPool.query(
        'insert into better_auth."user" (id,name,email) values ($1,$2,$3)',
        [user, `Packing test ${index}`, `${user}@example.test`],
      );
      await adminPool.query(
        `insert into app.businesses (id,public_ref,name,kind,created_by)
         values ($1,$2,$3,'VENDOR',$4)`,
        [
          businesses[index],
          `PACK-${businesses[index]}`,
          `Packing business ${index}`,
          user,
        ],
      );
      await adminPool.query(
        "insert into app.business_memberships (business_id,auth_user_id,role) values ($1,$2,'OWNER')",
        [businesses[index], user],
      );
      await adminPool.query(
        "insert into app.business_capabilities (business_id,capability) values ($1,'SELLER')",
        [businesses[index]],
      );
    }
    const address = server.address();
    if (!address || typeof address === 'string')
      throw new Error('No test port');
    const root = `http://127.0.0.1:${address.port}`;
    const send = (method: string, path: string, actor: number, body?: object) =>
      fetch(root + path, {
        method,
        headers: {
          'x-test-actor': String(actor),
          'content-type': 'application/json',
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
    const declaration = {
      packageType: 'carton',
      unitsPerPack: '1',
      lengthMm: 1000,
      widthMm: 600,
      heightMm: 400,
      grossWeightGrams: 12000,
      stackable: true,
    };
    const invalidStack = await send('POST', '/packing/profiles', 0, {
      sellerBusinessId: businesses[0], saleUnitCode: 'KG', name: 'Invalid stack',
      declaration: { ...declaration, maxStackHeightMm: 300 },
    });
    expect(invalidStack.status).toBe(400);
    const created = await send('POST', '/packing/profiles', 0, {
      sellerBusinessId: businesses[0],
      saleUnitCode: 'KG',
      name: 'Standard carton',
      declaration,
    });
    expect(created.status, await created.clone().text()).toBe(201);
    const first = (await created.json()).data;
    profileId = first.id;
    expect(first.current_version).toBe(1);

    const outsider = await send(
      'GET',
      `/packing/profiles?businessId=${businesses[0]}`,
      1,
    );
    expect(outsider.status).toBe(403);
    const hidden = await actorContext.run(users[1]!, () =>
      pool.query('select id from app.seller_packing_profiles where id=$1', [
        profileId,
      ]),
    );
    expect(hidden.rows).toEqual([]);

    const stale = await send('PUT', `/packing/profiles/${profileId}`, 0, {
      expectedVersion: 2,
      declaration,
    });
    expect(stale.status).toBe(409);
    const updated = await send('PUT', `/packing/profiles/${profileId}`, 0, {
      expectedVersion: 1,
      declaration: { ...declaration, grossWeightGrams: 13000 },
    });
    expect(updated.status, await updated.clone().text()).toBe(200);
    expect((await updated.json()).data.current_version).toBe(2);
    const versions = await adminPool.query(
      'select version,gross_weight_grams from app.seller_packing_profile_versions where profile_id=$1 order by version',
      [profileId],
    );
    expect(versions.rows).toMatchObject([
      { version: 1, gross_weight_grams: 12000 },
      { version: 2, gross_weight_grams: 13000 },
    ]);
    await expect(
      actorContext.run(users[0]!, () =>
        pool.query(
          'update app.seller_packing_profiles set seller_business_id=$2 where id=$1',
          [profileId, businesses[1]],
        ),
      ),
    ).rejects.toMatchObject({ code: '42501' });

    expect(
      (await send('DELETE', `/packing/profiles/${profileId}`, 0)).status,
    ).toBe(204);
    const listed = await send(
      'GET',
      `/packing/profiles?businessId=${businesses[0]}`,
      0,
    );
    expect((await listed.json()).data).toEqual([]);
  } finally {
    if (profileId) {
      const cleanup = await adminPool.connect();
      try {
        await cleanup.query('begin');
        await cleanup.query(
          'delete from app.seller_packing_profile_versions where profile_id=$1',
          [profileId],
        );
        await cleanup.query(
          'delete from app.seller_packing_profiles where id=$1',
          [profileId],
        );
        await cleanup.query('commit');
      } catch (error) {
        await cleanup.query('rollback');
        throw error;
      } finally {
        cleanup.release();
      }
    }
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
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
