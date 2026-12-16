import { randomInt, randomUUID } from 'node:crypto';
import { Expo } from 'expo-server-sdk';
import { afterAll, expect, it, vi } from 'vitest';
import { actorContext, adminPool, authPool, pool } from './db.js';
import { registerDriverPushDevice } from './push-device-registration.js';
import { closeRevokedPushDeliveries, processPushOne } from './push-worker.js';

const id = randomUUID();
const userId = randomUUID();
const businessId = randomUUID();
const driverId = randomUUID();
const tokenId = randomUUID();
const notificationId = randomUUID();
const deliveryId = randomUUID();
const exhaustedNotificationId = randomUUID();
const exhaustedDeliveryId = randomUUID();
const leaseNotificationId = randomUUID();
const leaseDeliveryId = randomUUID();
const reusedTokenId = randomUUID();

afterAll(async () => {
  vi.restoreAllMocks();
  await adminPool.query('delete from app.driver_push_deliveries where id=$1', [
    leaseDeliveryId,
  ]);
  await adminPool.query('delete from app.driver_push_deliveries where id=$1', [
    exhaustedDeliveryId,
  ]);
  await adminPool.query('delete from app.driver_push_deliveries where id=$1', [
    deliveryId,
  ]);
  await adminPool.query(
    'delete from app.driver_push_tokens where driver_id=$1',
    [driverId],
  );
  await adminPool.query('delete from app.notifications where id=$1', [
    exhaustedNotificationId,
  ]);
  await adminPool.query('delete from app.notifications where id=$1', [
    notificationId,
  ]);
  await adminPool.query('delete from app.notifications where id=$1', [
    leaseNotificationId,
  ]);
  await adminPool.query('delete from app.drivers where id=$1', [driverId]);
  await adminPool.query('delete from app.businesses where id=$1', [businessId]);
  await adminPool.query('delete from app.profiles where auth_user_id=$1', [
    userId,
  ]);
  await adminPool.query('delete from better_auth."user" where id=$1', [userId]);
  await Promise.all([pool.end(), authPool.end(), adminPool.end()]);
}, 20_000);

it('polls a fifth successful Expo ticket without using another send attempt', async () => {
  await adminPool.query(
    `insert into better_auth."user"(id,name,email) values ($1,'Push smoke',$2)`,
    [userId, `push-${id}@example.invalid`],
  );
  await adminPool.query(
    `insert into app.businesses(id,public_ref,name,kind,created_by)
     values ($1,$2,'Push smoke fleet','FLEET_OWNER',$3)`,
    [businessId, `PUSH-${id}`, userId],
  );
  await adminPool.query(
    `insert into app.drivers(id,public_ref,owner_business_id,auth_user_id,full_name,phone_e164)
     values ($1,$2,$3,$4,'Push smoke driver',$5)`,
    [
      driverId,
      `DRV-PUSH-${id}`,
      businessId,
      userId,
      `+919${randomInt(100000000, 999999999)}`,
    ],
  );
  await adminPool.query(
    `insert into app.notifications(id,auth_user_id,kind,payload)
     values ($1,$2,'ASSIGNMENT_CREATED','{}')`,
    [notificationId, userId],
  );
  await adminPool.query(
    `insert into app.driver_push_tokens(id,driver_id,device_id,expo_token)
     values ($1,$2,$3,$4)`,
    [
      tokenId,
      driverId,
      randomUUID(),
      `ExponentPushToken[${id.replaceAll('-', '')}]`,
    ],
  );
  await adminPool.query(
    `insert into app.driver_push_deliveries(id,notification_id,token_id,attempts,next_attempt_at)
     values ($1,$2,$3,4,now()-interval '1 minute')`,
    [deliveryId, notificationId, tokenId],
  );
  const send = vi
    .spyOn(Expo.prototype, 'sendPushNotificationsAsync')
    .mockResolvedValue([{ status: 'ok', id: `receipt-${id}` }]);
  const receipts = vi
    .spyOn(Expo.prototype, 'getPushNotificationReceiptsAsync')
    .mockResolvedValue({ [`receipt-${id}`]: { status: 'ok' } });

  expect(await processPushOne(deliveryId)).toBe(true);
  const waiting = await adminPool.query(
    'select status,attempts,receipt_checks,expo_receipt_id from app.driver_push_deliveries where id=$1',
    [deliveryId],
  );
  expect(waiting.rows[0]).toEqual({
    status: 'WAITING_RECEIPT',
    attempts: 5,
    receipt_checks: 0,
    expo_receipt_id: `receipt-${id}`,
  });

  await adminPool.query(
    "update app.driver_push_deliveries set next_attempt_at=now()-interval '1 minute' where id=$1",
    [deliveryId],
  );
  expect(await processPushOne(deliveryId)).toBe(true);
  const delivered = await adminPool.query(
    'select status,attempts,receipt_checks from app.driver_push_deliveries where id=$1',
    [deliveryId],
  );
  expect(delivered.rows[0]).toEqual({
    status: 'DELIVERED',
    attempts: 5,
    receipt_checks: 1,
  });
  expect(send).toHaveBeenCalledTimes(1);
  expect(receipts).toHaveBeenCalledTimes(1);

  await adminPool.query(
    `insert into app.notifications(id,auth_user_id,kind,payload)
     values ($1,$2,'ASSIGNMENT_CREATED','{}')`,
    [exhaustedNotificationId, userId],
  );
  await adminPool.query(
    `insert into app.driver_push_deliveries
       (id,notification_id,token_id,status,attempts,receipt_checks,expo_receipt_id,next_attempt_at)
     values ($1,$2,$3,'WAITING_RECEIPT',5,4,$4,now()-interval '1 minute')`,
    [exhaustedDeliveryId, exhaustedNotificationId, tokenId, `missing-${id}`],
  );
  receipts.mockResolvedValue({});
  expect(await processPushOne(exhaustedDeliveryId)).toBe(true);
  const exhausted = await adminPool.query(
    'select status,attempts,receipt_checks,safe_error_code from app.driver_push_deliveries where id=$1',
    [exhaustedDeliveryId],
  );
  expect(exhausted.rows[0]).toEqual({
    status: 'FAILED',
    attempts: 5,
    receipt_checks: 5,
    safe_error_code: 'RECEIPT_MISSING',
  });
  expect(send).toHaveBeenCalledTimes(1);
}, 20_000);

it('ignores stale Expo responses after a lease is reclaimed or the token is revoked', async () => {
  vi.restoreAllMocks();
  await adminPool.query(
    `insert into app.notifications(id,auth_user_id,kind,payload)
     values ($1,$2,'ASSIGNMENT_CREATED','{}')`,
    [leaseNotificationId, userId],
  );
  await adminPool.query(
    `insert into app.driver_push_deliveries(id,notification_id,token_id)
     values ($1,$2,$3)`,
    [leaseDeliveryId, leaseNotificationId, tokenId],
  );
  let releaseFirst: (() => void) | undefined;
  const send = vi
    .spyOn(Expo.prototype, 'sendPushNotificationsAsync')
    .mockImplementationOnce(async () => {
      await new Promise<void>((resolve) => {
        releaseFirst = resolve;
      });
      return [{ status: 'ok', id: `old-${id}` }];
    })
    .mockResolvedValueOnce([{ status: 'ok', id: `new-${id}` }]);
  const first = processPushOne(leaseDeliveryId);
  await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1));
  await adminPool.query(
    "update app.driver_push_deliveries set locked_at=now()-interval '6 minutes' where id=$1",
    [leaseDeliveryId],
  );
  expect(await processPushOne(leaseDeliveryId)).toBe(true);
  releaseFirst!();
  expect(await first).toBe(true);
  const newer = await adminPool.query<{
    status: string;
    expo_receipt_id: string | null;
  }>(
    'select status,expo_receipt_id from app.driver_push_deliveries where id=$1',
    [leaseDeliveryId],
  );
  expect(newer.rows[0]).toEqual({
    status: 'WAITING_RECEIPT',
    expo_receipt_id: `new-${id}`,
  });

  let releaseReceipt: (() => void) | undefined;
  const receipts = vi
    .spyOn(Expo.prototype, 'getPushNotificationReceiptsAsync')
    .mockImplementationOnce(async () => {
      await new Promise<void>((resolve) => {
        releaseReceipt = resolve;
      });
      return { [`new-${id}`]: { status: 'ok' } };
    });
  await adminPool.query(
    "update app.driver_push_deliveries set next_attempt_at=now()-interval '1 minute' where id=$1",
    [leaseDeliveryId],
  );
  const checking = processPushOne(leaseDeliveryId);
  await vi.waitFor(() => expect(receipts).toHaveBeenCalledTimes(1));
  await adminPool.query(
    'update app.driver_push_tokens set revoked_at=now() where id=$1',
    [tokenId],
  );
  expect(await closeRevokedPushDeliveries()).toBeGreaterThan(0);
  releaseReceipt!();
  expect(await checking).toBe(true);
  const revoked = await adminPool.query<{
    status: string;
    safe_error_code: string;
  }>(
    'select status,safe_error_code from app.driver_push_deliveries where id=$1',
    [leaseDeliveryId],
  );
  expect(revoked.rows[0]).toEqual({
    status: 'FAILED',
    safe_error_code: 'TOKEN_REVOKED',
  });
}, 30_000);

it('allows a revoked Expo token to be rebound without permitting two active owners', async () => {
  const token = `ExponentPushToken[${id.replaceAll('-', '')}]`;
  await adminPool.query(
    `insert into app.driver_push_tokens(id,driver_id,device_id,expo_token)
     values($1,$2,$3,$4)`,
    [reusedTokenId, driverId, randomUUID(), token],
  );
  const active = await adminPool.query<{ count: number }>(
    'select count(*)::int as count from app.driver_push_tokens where expo_token=$1 and revoked_at is null',
    [token],
  );
  expect(active.rows[0]?.count).toBe(1);
  await expect(
    adminPool.query(
      `insert into app.driver_push_tokens(driver_id,device_id,expo_token)
     values($1,$2,$3)`,
      [driverId, randomUUID(), token],
    ),
  ).rejects.toMatchObject({ code: '23505' });
}, 20_000);

it('moves a token to the newest device ID for the same driver', async () => {
  const token = `ExponentPushToken[${id.replaceAll('-', '')}]`;
  const devices = [randomUUID(), randomUUID()];
  const registrations = await Promise.all(
    devices.map((deviceId) =>
      actorContext.run(userId, () =>
        registerDriverPushDevice(driverId, deviceId, token),
      ),
    ),
  );
  expect(registrations).toHaveLength(2);
  const bindings = await adminPool.query<{
    id: string;
    revoked_at: Date | null;
  }>('select id,revoked_at from app.driver_push_tokens where expo_token=$1', [
    token,
  ]);
  expect(bindings.rows.filter((row) => row.revoked_at === null)).toHaveLength(
    1,
  );
  expect(
    bindings.rows.find((row) => row.id === reusedTokenId)?.revoked_at,
  ).not.toBeNull();
}, 20_000);

it('localizes system pushes from the persisted recipient preference without changing original notification records', async () => {
  vi.restoreAllMocks();
  const localizedNotification = randomUUID(),
    localizedDelivery = randomUUID(),
    localizedToken = randomUUID();
  const title = 'ASSIGNMENT CREATED',
    message = 'System alert for event ASSIGNMENT_CREATED';
  await adminPool.query(
    "insert into app.profiles(auth_user_id,display_name,preferred_language) values($1,'Original driver','kn') on conflict(auth_user_id) do update set preferred_language='kn'",
    [userId],
  );
  await adminPool.query(
    'insert into app.driver_push_tokens(id,driver_id,device_id,expo_token) values($1,$2,$3,$4)',
    [
      localizedToken,
      driverId,
      randomUUID(),
      `ExponentPushToken[${localizedToken.replaceAll('-', '')}]`,
    ],
  );
  await adminPool.query(
    "insert into app.notifications(id,auth_user_id,kind,payload) values($1,$2,'ASSIGNMENT_CREATED',$3::jsonb)",
    [localizedNotification, userId, JSON.stringify({ title, message })],
  );
  await adminPool.query(
    'insert into app.driver_push_deliveries(id,notification_id,token_id) values($1,$2,$3)',
    [localizedDelivery, localizedNotification, localizedToken],
  );
  const send = vi
    .spyOn(Expo.prototype, 'sendPushNotificationsAsync')
    .mockResolvedValue([{ status: 'ok', id: `localized-${id}` }]);
  try {
    expect(await processPushOne(localizedDelivery)).toBe(true);
    const payload = send.mock.calls[0]?.[0]?.[0];
    expect(payload?.title).not.toEqual(title);
    expect(payload?.body).not.toEqual(message);
    expect(payload?.title).toMatch(/[\u0C80-\u0CFF]/);
    const source = await adminPool.query(
      'select payload from app.notifications where id=$1',
      [localizedNotification],
    );
    expect(source.rows[0].payload).toEqual({ title, message });
    const preference = await adminPool.query(
      'select display_name,preferred_language from app.profiles where auth_user_id=$1',
      [userId],
    );
    expect(preference.rows[0]).toEqual({
      display_name: 'Original driver',
      preferred_language: 'kn',
    });
  } finally {
    await adminPool.query(
      'delete from app.driver_push_deliveries where id=$1',
      [localizedDelivery],
    );
    await adminPool.query('delete from app.notifications where id=$1', [
      localizedNotification,
    ]);
    await adminPool.query('delete from app.driver_push_tokens where id=$1', [
      localizedToken,
    ]);
  }
});
