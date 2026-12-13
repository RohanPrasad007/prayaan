import { randomUUID } from 'node:crypto';
import express from 'express';
import { afterAll, expect, it } from 'vitest';
import { actorContext, adminPool, authPool, pool } from './db.js';
import { errorHandler, type AuthedRequest } from './http.js';
import fleet from './routes/fleet.js';

afterAll(async () => {
  await Promise.all([pool.end(), authPool.end(), adminPool.end()]);
});

it('persists validated specialized body and fuel codes for a fleet vehicle', async () => {
  const user = randomUUID();
  const business = randomUUID();
  let vehicleId: string | undefined;
  const app = express();
  app.use(express.json());
  app.use((request, _response, next) => {
    actorContext.run(user, () => {
      (request as AuthedRequest).actor = {
        userId: user,
        sessionId: randomUUID(),
        sessionCreatedAt: new Date(),
      };
      next();
    });
  });
  app.use(fleet, errorHandler);
  const server = app.listen(0);
  try {
    await adminPool.query(
      'insert into better_auth."user" (id,name,email) values ($1,$2,$3)',
      [user, 'Vehicle code test', `${user}@example.test`],
    );
    await adminPool.query(
      `insert into app.businesses (id,public_ref,name,kind,created_by)
       values ($1,$2,'Vehicle code test','FLEET_OWNER',$3)`,
      [business, `FLEET-CODE-${business}`, user],
    );
    await adminPool.query(
      `insert into app.business_memberships (business_id,auth_user_id,role)
       values ($1,$2,'OWNER')`,
      [business, user],
    );
    await adminPool.query(
      `insert into app.business_capabilities (business_id,capability)
       values ($1,'FLEET_OPERATOR')`,
      [business],
    );
    const address = server.address();
    if (!address || typeof address === 'string')
      throw new Error('No test port');
    const root = `http://127.0.0.1:${address.port}`;
    const model = await adminPool.query(
      'select id from app.vehicle_models where catalog_row=65',
    );
    const created = await fetch(`${root}/vehicles`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        ownerBusinessId: business,
        vehicleModelId: model.rows[0].id,
        registrationNumber: 'RJ14AB1234',
        bodyType: 'Custom tanker',
        bodyTypeCode: 'TANKER',
        fuelType: 'PETROL',
        maxCargoLengthM: 6.5,
        payloadKg: 7000,
        volumeM3: 20,
        packageCapacity: 100,
      }),
    });
    expect(created.status, await created.clone().text()).toBe(201);
    const initial = (await created.json()).data;
    vehicleId = initial.id;
    expect(initial).toMatchObject({
      body_type: 'Custom tanker',
      body_type_code: 'TANKER',
      fuel_type: 'PETROL',
    });
    const changed = await fetch(`${root}/vehicles/${vehicleId}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ bodyTypeCode: 'TIPPER', fuelType: 'DIESEL' }),
    });
    expect(changed.status, await changed.clone().text()).toBe(200);
    expect((await changed.json()).data).toMatchObject({
      body_type_code: 'TIPPER',
      fuel_type: 'DIESEL',
    });
  } finally {
    if (vehicleId)
      await adminPool.query('delete from app.vehicles where id=$1', [
        vehicleId,
      ]);
    await adminPool.query(
      'delete from app.business_capabilities where business_id=$1',
      [business],
    );
    await adminPool.query(
      'delete from app.business_memberships where business_id=$1',
      [business],
    );
    await adminPool.query('delete from app.businesses where id=$1', [business]);
    await adminPool.query('delete from better_auth."user" where id=$1', [user]);
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
