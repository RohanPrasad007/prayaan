import { randomUUID } from 'node:crypto';
import express from 'express';
import { afterAll, expect, it } from 'vitest';
import { actorContext, adminPool, authPool, pool, transaction } from './db.js';
import { bookingLocationSnapshot } from './operational-location-snapshot.js';
import { errorHandler, type AuthedRequest } from './http.js';
import businessLocations from './routes/business-locations.js';

afterAll(async () => { await Promise.all([pool.end(), authPool.end(), adminPool.end()]); });

it('versions owner-confirmed operational pins without inventing legacy coordinates', async () => {
  const users = [randomUUID(), randomUUID()], business = randomUUID();
  const app = express();
  app.use(express.json());
  app.use((request, _response, next) => {
    const index = Number(request.header('x-test-actor') ?? 0);
    actorContext.run(users[index]!, () => {
      (request as AuthedRequest).actor = { userId: users[index]!, sessionId: randomUUID(), sessionCreatedAt: new Date() };
      next();
    });
  });
  app.use(businessLocations, errorHandler);
  const server = app.listen(0);
  let locationId: string | undefined;
  try {
    for (const [index, user] of users.entries()) await adminPool.query(
      'insert into better_auth."user" (id,name,email) values ($1,$2,$3)',
      [user, `Location test ${index}`, `${user}@example.test`]);
    await adminPool.query(
      `insert into app.businesses (id,public_ref,name,kind,created_by)
       values ($1,$2,'Location test','VENDOR',$3)`, [business, `LOC-${business}`, users[0]]);
    await adminPool.query("insert into app.business_memberships (business_id,auth_user_id,role) values ($1,$2,'OWNER')",
      [business, users[0]]);
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('No test port');
    const base = `http://127.0.0.1:${address.port}/businesses/${business}/locations`;
    const send = (url: string, method: string, body: object, actor = 0) => fetch(url, {
      method, headers: { 'content-type': 'application/json', 'x-test-actor': String(actor) },
      body: JSON.stringify(body),
    });
    const draftInput = { kind: 'PICKUP_GATE', label: 'आम warehouse', city: 'Mumbai',
      addressLine: 'Near APMC gate', pinCode: '400001' };
    expect((await send(base, 'POST', { ...draftInput, latitude: 19.1 })).status).toBe(400);
    expect((await send(base, 'POST', { ...draftInput, latitude: 72.8, longitude: 19.1 })).status).toBe(400);
    expect((await send(base, 'POST', draftInput, 1)).status).toBe(403);
    const created = await send(base, 'POST', draftInput);
    expect(created.status, await created.clone().text()).toBe(201);
    const draft = (await created.json()).data;
    locationId = draft.id;
    expect(draft.location).toMatchObject({ version: 1, source: 'MANUAL_TEXT', precision: 'UNKNOWN',
      confirmation_status: 'UNCONFIRMED', latitude: null });
    expect((await send(`${base}/${locationId}/confirm`, 'POST', { expectedVersion: 1, pinConfirmed: true })).status).toBe(409);
    const revised = await send(`${base}/${locationId}`, 'PATCH', {
      expectedVersion: 1, label: draftInput.label, city: 'Mumbai', addressLine: 'Near APMC gate',
      pinCode: '400001', latitude: 19.075983, longitude: 72.877655,
    });
    expect(revised.status, await revised.clone().text()).toBe(200);
    expect((await revised.json()).data).toMatchObject({ version: 2, source: 'MANUAL_PIN',
      confirmation_status: 'UNCONFIRMED' });
    expect((await send(`${base}/${locationId}/confirm`, 'POST', { expectedVersion: 1, pinConfirmed: true })).status).toBe(409);
    const confirmed = await send(`${base}/${locationId}/confirm`, 'POST', { expectedVersion: 2, pinConfirmed: true });
    expect(confirmed.status, await confirmed.clone().text()).toBe(200);
    expect((await confirmed.json()).data).toMatchObject({ version: 3, confirmation_status: 'USER_CONFIRMED',
      source: 'MANUAL_PIN', latitude: '19.075983', longitude: '72.877655' });
    const selected = { locationId, version: 3 };
    await expect(actorContext.run(users[0]!, () => transaction((client) =>
      bookingLocationSnapshot(client, business, 'PICKUP_GATE',
        { city: 'Mumbai', sourceLocationId: locationId }))))
      .rejects.toThrow(/provenance is set by the server/);
    const snapshot = await actorContext.run(users[0]!, () => transaction((client) =>
      bookingLocationSnapshot(client, business, 'PICKUP_GATE', selected)));
    expect(snapshot).toMatchObject({ city: 'Mumbai', pincode: '400001', latitude: 19.075983,
      sourceLocationId: locationId, sourceLocationVersion: 3, confirmationStatus: 'USER_CONFIRMED' });
    await expect(actorContext.run(users[0]!, () => transaction((client) =>
      bookingLocationSnapshot(client, business, 'DELIVERY_GATE', selected))))
      .rejects.toThrow(/not found/);
    await expect(actorContext.run(users[1]!, () => transaction((client) =>
      bookingLocationSnapshot(client, business, 'PICKUP_GATE', selected))))
      .rejects.toThrow(/not found/);
    const edited = await send(`${base}/${locationId}`, 'PATCH', {
      expectedVersion: 3, label: draftInput.label, city: 'Mumbai', addressLine: 'New gate',
      latitude: 19.075983, longitude: 72.877655,
    });
    expect(edited.status).toBe(200);
    expect((await edited.json()).data).toMatchObject({ version: 4, confirmation_status: 'UNCONFIRMED' });
    await expect(actorContext.run(users[0]!, () => transaction((client) =>
      bookingLocationSnapshot(client, business, 'PICKUP_GATE', selected))))
      .rejects.toThrow(/Reload the saved location/);
    await expect(actorContext.run(users[0]!, () => transaction((client) =>
      bookingLocationSnapshot(client, business, 'PICKUP_GATE', { locationId, version: 4 }))))
      .rejects.toThrow(/Confirm the operational pin/);
    expect(snapshot).toMatchObject({ sourceLocationVersion: 3, address: 'Near APMC gate' });
    const versions = await fetch(`${base}/${locationId}/versions`);
    expect(versions.status).toBe(200);
    const history = (await versions.json()).data;
    expect(history.map((row: { version: number }) => row.version)).toEqual([4, 3, 2, 1]);
    expect(history[1]).toMatchObject({ confirmation_status: 'USER_CONFIRMED', address_line: 'Near APMC gate' });
    expect((await fetch(base, { headers: { 'x-test-actor': '1' } })).status).toBe(403);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (locationId) {
      await adminPool.query('delete from app.business_location_versions where location_id=$1', [locationId]);
      await adminPool.query('delete from app.business_locations where id=$1', [locationId]);
    }
    await adminPool.query('delete from app.business_memberships where business_id=$1', [business]);
    await adminPool.query('delete from app.businesses where id=$1', [business]);
    await adminPool.query('delete from better_auth."user" where id = any($1::text[])', [users]);
  }
}, 30_000);
