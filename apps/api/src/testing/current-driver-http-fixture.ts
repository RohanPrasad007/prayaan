import { randomInt, randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import * as db from '../db.js';
import { assertIsolatedHttpFixture } from './isolated-http-fixture.js';
const origin = 'http://localhost:43219';
type Identity = {
  id: string;
  email: string;
  cookie: string;
  scope: 'fleet' | 'driver' | 'vendor';
};
export async function withCurrentDriverFixture(
  options: {
    base: string;
    codeForEmail: (email: string) => string | undefined;
  },
  run: (f: {
    driver: string;
    email: string;
    code: string;
    fleet: Identity;
    request: ReturnType<typeof createRequester>;
    business: string;
    createFleet: (owner?: Identity) => Promise<string>;
    loginFleet: () => Promise<Identity>;
    loginDriver: (email?: string) => Promise<Identity>;
    loginVendor: () => Promise<Identity>;
    createDriver: (email?: string) => Promise<string>;
    createVehicle: () => Promise<string>;
  }) => Promise<void>,
) {
  await assertIsolatedHttpFixture(options.base);
  const { base } = options;
  const request = createRequester(base);
  const businesses: string[] = [];
  const users: Identity[] = [];
  const drivers: string[] = [];
  const driverEmails: string[] = [];
  const vehicles: string[] = [];
  const email = `activation-driver-${randomUUID()}@example.test`;
  let business: string | undefined, driver: string | undefined;
  const login = async (scope: Identity['scope'], address: string) => {
    const prefix = `/api/auth/${scope}`;
    const send = await request(`${prefix}/email-otp/send-verification-otp`, {
      email: address,
      type: 'sign-in',
    });
    expect(send.status, JSON.stringify(send.body)).toBe(200);
    const otp = options.codeForEmail(address);
    expect(otp).toMatch(/^\d{6}$/);
    const response = await fetch(`${base}${prefix}/sign-in/email-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: origin },
      body: JSON.stringify({ email: address, otp }),
    });
    const body = await response.json();
    expect(response.status, JSON.stringify(body)).toBe(200);
    const cookie = response.headers
      .getSetCookie()
      .map((line) => line.split(';')[0])
      .join('; ');
    expect(cookie).toContain(`vt-${scope}.session_token=`);
    const identity = {
      id: body.user.id as string,
      email: address,
      cookie,
      scope,
    };
    users.push(identity);
    return identity;
  };
  const createFleet = async (owner: Identity) => {
    const response = await request(
      '/api/v1/businesses',
      {
        name: 'Isolated Driver Fleet',
        kind: 'FLEET_OWNER',
        capabilities: ['FLEET_OPERATOR'],
      },
      owner,
    );
    expect(response.status, JSON.stringify(response.body)).toBe(201);
    const id = response.body.data.id as string;
    businesses.push(id);
    return id;
  };
  let primaryError: unknown;
  try {
    const fleet = await login(
      'fleet',
      `activation-owner-${randomUUID()}@example.test`,
    );
    business = await createFleet(fleet);
    const createDriver = async (
      address = `activation-driver-${randomUUID()}@example.test`,
    ) => {
      const createdDriver = await request(
        '/api/v1/drivers',
        {
          ownerBusinessId: business,
          fullName: 'Isolated activation Driver',
          email: address,
          phoneNumber: `+91${randomInt(7000000000, 9999999999)}`,
        },
        fleet,
      );
      expect(createdDriver.status, JSON.stringify(createdDriver.body)).toBe(
        201,
      );
      const id = createdDriver.body.data.id as string;
      drivers.push(id);
      driverEmails.push(address);
      return id;
    };
    const createVehicle = async () => {
      const created = await request(
        '/api/v1/vehicles',
        {
          ownerBusinessId: business,
          registrationNumber: `VT-${randomUUID().slice(0, 12)}`,
          bodyType: 'Closed container',
          bodyTypeCode: 'CLOSED_CONTAINER',
          payloadKg: 10000,
          volumeM3: 40,
          packageCapacity: 100,
          maxCargoLengthM: 6,
        },
        fleet,
      );
      expect(created.status, JSON.stringify(created.body)).toBe(201);
      const id = created.body.data.id as string;
      vehicles.push(id);
      return id;
    };
    driver = await createDriver(email);
    const issued = await request(
      `/api/v1/drivers/${driver}/activation-code`,
      {},
      fleet,
    );
    expect(issued.status, JSON.stringify(issued.body)).toBe(201);
    await run({
      driver,
      email,
      code: issued.body.data.code as string,
      fleet,
      request,
      business,
      createFleet: (owner = fleet) => createFleet(owner),
      loginFleet: () =>
        login('fleet', `driver-fleet-member-${randomUUID()}@example.test`),
      loginDriver: (address = email) => login('driver', address),
      loginVendor: () =>
        login('vendor', `driver-vendor-outsider-${randomUUID()}@example.test`),
      createDriver,
      createVehicle,
    });
  } catch (error) {
    primaryError = error;
    throw error;
  } finally {
    try {
      await db.adminTransaction(async (q) => {
        const ownedUsers = users.map((u) => u.id);
        const notices = (
          await q.query(
            'select id from app.notifications where auth_user_id=any($1::text[])',
            [ownedUsers],
          )
        ).rows.map((row) => row.id as string);
        await q.query(
          'delete from app.outbox_events where aggregate_id=any($1::uuid[])',
          [[...businesses, ...notices, ...drivers, ...vehicles]],
        );
        await q.query(
          'delete from app.fleet_notification_inbox where notification_id=any($1::uuid[])',
          [notices],
        );
        await q.query(
          'delete from app.notifications where auth_user_id=any($1::text[])',
          [ownedUsers],
        );
        for (const driver of drivers) {
          await q.query(
            'delete from app.manual_document_reviews where driver_asset_id in(select id from app.driver_kyc_assets where driver_id=$1)',
            [driver],
          );
          await q.query(
            'delete from app.driver_kyc_assets where driver_id=$1',
            [driver],
          );
          await q.query('delete from app.driver_sessions where driver_id=$1', [
            driver,
          ]);
          await q.query(
            'delete from app.driver_activation_codes where driver_id=$1',
            [driver],
          );
          await q.query('delete from app.drivers where id=$1', [driver]);
        }
        await q.query(
          'delete from app.manual_document_reviews where vehicle_document_id in(select id from app.vehicle_documents where vehicle_id=any($1::uuid[]))',
          [vehicles],
        );
        await q.query(
          'delete from app.vehicle_documents where vehicle_id=any($1::uuid[])',
          [vehicles],
        );
        await q.query('delete from app.vehicles where id=any($1::uuid[])', [
          vehicles,
        ]);
        await q.query(
          'delete from app.onboarding_emails where email=any($1::text[])',
          [driverEmails],
        );
        await q.query(
          'delete from app.business_capabilities where business_id=any($1::uuid[])',
          [businesses],
        );
        await q.query(
          'delete from app.business_memberships where business_id=any($1::uuid[])',
          [businesses],
        );
        await q.query('delete from app.businesses where id=any($1::uuid[])', [
          businesses,
        ]);
        const ids = users.map((u) => u.id);
        await q.query(
          'delete from app.idempotency_records where actor_user_id=any($1::text[])',
          [ids],
        );
        await q.query(
          'delete from app.profiles where auth_user_id=any($1::text[])',
          [ids],
        );
        await q.query(
          'delete from better_auth."user" where id=any($1::text[])',
          [ids],
        );
      });
    } catch (cleanupError) {
      if (primaryError !== undefined)
        throw new AggregateError(
          [primaryError, cleanupError],
          'Driver case failed and its owned fixture cleanup also failed',
        );
      throw cleanupError;
    }
  }
}

function createRequester(base: string) {
  return async function request(
    path: string,
    body: object | undefined,
    identity?: Identity,
    method = 'POST',
    key?: string,
  ) {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Origin: origin,
        ...(key ? { 'Idempotency-Key': key } : {}),
        ...(identity
          ? { Cookie: identity.cookie, 'X-VT-App': identity.scope }
          : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, body: await response.json() };
  };
}
