import { once } from 'node:events';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import * as db from './db.js';
import { createApp } from './server.js';
import { assertIsolatedAdminFixture } from './isolated-admin-fixture.js';
import { withCurrentCommerceFixture } from './testing/current-commerce-http-fixture.js';

const codes = vi.hoisted(() => new Map<string, string>());
vi.mock('./email-otp-delivery.js', () => ({
  sendEmailOtp: vi.fn(async (email: string, code: string) => {
    codes.set(email, code);
  }),
}));
vi.mock('./road-routing.js', async (original) => ({
  ...(await original<typeof import('./road-routing.js')>()),
  roadRoute: vi.fn(async () => ({
    provider: 'OPENROUTESERVICE',
    profile: 'driving-car',
    distanceM: 25000,
    durationSeconds: 1800,
    observedAt: new Date().toISOString(),
    truckSafe: false,
  })),
}));
let server: Server;
let base: string;
beforeAll(async () => {
  assertIsolatedAdminFixture();
  server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(async () => {
  if (server)
    await new Promise<void>((resolve) => server.close(() => resolve()));
  await Promise.all([db.pool.end(), db.authPool.end(), db.adminPool.end()]);
});
const fixture = (run: Parameters<typeof withCurrentCommerceFixture>[1]) =>
  withCurrentCommerceFixture(
    { base, codeForEmail: (email) => codes.get(email) },
    run,
  );

it('preserves declared pack conversions, explicit clearing and unknown defaults with version and ownership guards', async () => {
  await fixture(async (f) => {
    const created = await f.api(
      'POST',
      '/lots',
      {
        sellerBusinessId: f.businesses[0],
        title: 'Controlled pack conversion',
        unitCode: 'KG',
        unitsPerPack: 25,
        askingPriceMinor: 10000,
        availableQty: 100,
        minimumOrderQty: 1,
        packingProfiles: [
          { profileId: f.profile, profileVersion: 1, isDefault: true },
        ],
        originLocation: { locationId: f.locations[0], version: 1 },
      },
      0,
    );
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const lot = created.body.data;
    expect(lot.units_per_pack).toBe('25.0000');
    const path = `/lots/${lot.id}/pack-size`;
    const cleared = await f.api(
      'PUT',
      path,
      { unitsPerPack: null, expectedVersion: Number(lot.version) },
      0,
    );
    expect(cleared.status, JSON.stringify(cleared.body)).toBe(200);
    expect(cleared.body.data.units_per_pack).toBeNull();
    const updated = await f.api(
      'PUT',
      path,
      {
        unitsPerPack: 12.5,
        expectedVersion: Number(cleared.body.data.version),
      },
      0,
    );
    expect(updated.status).toBe(200);
    expect(updated.body.data.units_per_pack).toBe('12.5000');
    const stale = await f.api(
      'PUT',
      path,
      { unitsPerPack: 10, expectedVersion: Number(lot.version) },
      0,
    );
    expect(stale).toMatchObject({
      status: 409,
      body: { error: { code: 'LOT_VERSION_CHANGED' } },
    });
    expect((await f.api('PUT', path, { unitsPerPack: 0 }, 0)).status).toBe(400);
    expect((await f.api('PUT', path, { unitsPerPack: 10 }, 2)).status).toBe(
      404,
    );
    const saved = await db.adminPool.query(
      'select units_per_pack::text from app.product_lots where id=$1',
      [lot.id],
    );
    expect(saved.rows[0].units_per_pack).toBe('12.5000');
    const unknown = await f.api('GET', `/lots/${f.lot}`);
    expect(unknown.status).toBe(200);
    expect(unknown.body.data.units_per_pack).toBeNull();
  });
});

it('books normalized contact snapshots, rejects address contact injection and audits only changed authorized updates', async () => {
  await fixture(async (f) => {
    const pickupPath = `/businesses/${f.businesses[0]}/operation-contacts/PICKUP`;
    expect(
      (
        await f.api(
          'PUT',
          pickupPath,
          { contactName: 'Seller Dispatch', contactPhone: '98765 43210' },
          0,
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await f.api(
          'PUT',
          `/businesses/${f.businesses[1]}/operation-contacts/DELIVERY`,
          { contactName: 'Buyer Receiver', contactPhone: '+919876543211' },
        )
      ).status,
    ).toBe(200);
    const invalid = await f.api(
      'PUT',
      pickupPath,
      { contactName: 'Invalid contact', contactPhone: 'not a phone' },
      0,
    );
    expect(invalid).toMatchObject({
      status: 400,
      body: { error: { code: 'VALIDATION_ERROR' } },
    });
    // Historical untrusted contact fields must not replace the business default.
    await db.adminPool.query(
      `update app.product_lots set origin_location=origin_location||' {"contactPhone":"+911111111111","contactName":"Stale listing field"}'::jsonb where id=$1`,
      [f.lot],
    );
    const rejected = await f.api('POST', '/orders', {
      ...f.body(),
      destination: {
        ...f.body().destination,
        contactPhone: 'Invalid location field',
      },
    });
    expect(rejected).toMatchObject({
      status: 400,
      body: { error: { code: 'INVALID_LOCATION_SELECTION' } },
    });
    const booked = await f.api('POST', '/orders', {
      ...f.body(),
      deliveryContact: {
        contactName: 'Site Receiver',
        contactPhone: '+919876543212',
      },
    });
    expect(booked.status, JSON.stringify(booked.body)).toBe(201);
    const order = booked.body.data.id as string;
    const read = () => f.api('GET', `/orders/${order}`);
    const detail = await read();
    expect(detail.status).toBe(200);
    const cargo = detail.body.data.consignments[0];
    expect(cargo.origin).toMatchObject({
      contactName: 'Seller Dispatch',
      contactPhone: '+919876543210',
      contactSource: 'BUSINESS_DEFAULT',
      contactPhoneVerification: 'UNVERIFIED',
    });
    expect(cargo.destination).toMatchObject({
      contactName: 'Site Receiver',
      contactPhone: '+919876543212',
      contactSource: 'BOOKING_OVERRIDE',
      contactPhoneVerification: 'UNVERIFIED',
    });
    const path = `/consignments/${cargo.id}/contacts/PICKUP`;
    const version = (
      await db.adminPool.query(
        'select version from app.consignments where id=$1',
        [cargo.id],
      )
    ).rows[0].version;
    const changed = await f.api(
      'PUT',
      path,
      {
        contactName: 'New Seller Dispatcher',
        contactPhone: '98765 43213',
        expectedVersion: Number(version),
      },
      0,
    );
    expect(changed.status, JSON.stringify(changed.body)).toBe(200);
    expect(changed.body.data.changed).toBe(true);
    const repeated = await f.api(
      'PUT',
      path,
      { contactName: 'New Seller Dispatcher', contactPhone: '+919876543213' },
      0,
    );
    expect(repeated.status).toBe(200);
    expect(repeated.body.data.changed).toBe(false);
    expect(
      (
        await f.api(
          'PUT',
          path,
          {
            contactName: 'Stale edit',
            contactPhone: null,
            expectedVersion: Number(version),
          },
          0,
        )
      ).status,
    ).toBe(409);
    expect(
      (
        await f.api(
          'PUT',
          path,
          { contactName: 'Intruder', contactPhone: '+919876543214' },
          2,
        )
      ).status,
    ).toBe(404);
    const audits = await db.adminPool.query(
      'select actor_user_id,previous_contact,current_contact from app.consignment_contact_changes where consignment_id=$1',
      [cargo.id],
    );
    expect(audits.rows).toHaveLength(1);
    expect(audits.rows[0]).toMatchObject({
      actor_user_id: f.users[0]!.id,
      previous_contact: { contactPhone: '+919876543210' },
      current_contact: { contactPhone: '+919876543213' },
    });
    expect(
      (
        await f.api(
          'PUT',
          pickupPath,
          { contactName: 'Future Dispatcher', contactPhone: '+919876543215' },
          0,
        )
      ).status,
    ).toBe(200);
    const after = await read();
    expect(after.body.data.consignments[0].origin.contactName).toBe(
      'New Seller Dispatcher',
    );
    expect(after.body.data.consignments[0].origin.contactPhone).toBe(
      '+919876543213',
    );
    for (const status of ['CANCELLED', 'DELIVERED']) {
      // Controlled historical states exercise read-only contact-history policy;
      // they are not a claim of actual trip execution or delivery acceptance.
      await db.adminPool.query(
        'update app.consignments set status=$2 where id=$1',
        [cargo.id, status],
      );
      expect(
        await f.api(
          'PUT',
          path,
          { contactName: 'Historical edit', contactPhone: null },
          0,
        ),
      ).toMatchObject({
        status: 409,
        body: { error: { code: 'CONTACT_HISTORY_LOCKED' } },
      });
    }
  });
});
