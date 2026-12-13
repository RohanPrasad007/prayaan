import {
  createMailFixture,
  cleanupMailFixture,
} from './testing/commerce-fixture.js';
import { afterAll, expect, it } from 'vitest';
import { adminTransaction, adminPool, authPool, pool } from './db.js';
import { processMilestoneEmailOne } from './milestone-email.js';
import { recordMilestoneBounce } from './record-milestone-bounce.js';

afterAll(async () => {
  await Promise.all([pool.end(), authPool.end(), adminPool.end()]);
}, 30_000);

it('retries a failed SMTP attempt and records acceptance once a later attempt succeeds', async () => {
  const fixture = await adminTransaction(createMailFixture);
  const candidate = await adminPool.query<{
    consignment_id: string;
    user_id: string;
    business_id: string;
  }>(
    `select c.id as consignment_id,m.auth_user_id as user_id,m.business_id
     from app.consignments c join app.orders o on o.id=c.order_id
     join app.business_memberships m on m.business_id in (o.buyer_business_id,c.seller_business_id)
       and m.status='ACTIVE'
     join better_auth."user" u on u.id=m.auth_user_id and u."emailVerified"=true
     where c.id=$1 order by c.created_at desc limit 1`,
    [fixture.consignment],
  );
  expect(candidate.rows.length).toBe(1);
  const row = candidate.rows[0]!;
  const event = await adminPool.query<{ id: string }>(
    `insert into app.outbox_events(kind,aggregate_id) values ('CONSIGNMENT_DELIVERED',$1) returning id`,
    [row.consignment_id],
  );
  const eventId = event.rows[0]!.id;
  let deliveryId: string | null = null;
  let suppressedEventId: string | null = null;
  let suppressedDeliveryId: string | null = null;
  try {
    const delivery = await adminPool.query<{ id: string }>(
      `insert into app.milestone_email_deliveries
       (outbox_event_id,consignment_id,recipient_user_id,recipient_business_id,milestone,available_at)
       values ($1,$2,$3,$4,'DELIVERED','2000-01-01') returning id::text`,
      [eventId, row.consignment_id, row.user_id, row.business_id],
    );
    deliveryId = delivery.rows[0]!.id;
    expect(
      await processMilestoneEmailOne({
        deliveryId,
        send: async () => {
          throw new Error('TEST_SMTP_FAILURE');
        },
      }),
    ).toBe(true);
    const failed = await adminPool.query<{
      attempts: number;
      accepted: boolean;
      dead: boolean;
    }>(
      `select attempts,accepted_at is not null as accepted,dead_lettered_at is not null as dead
       from app.milestone_email_deliveries where id=$1`,
      [deliveryId],
    );
    expect(failed.rows[0]).toEqual({
      attempts: 1,
      accepted: false,
      dead: false,
    });
    await adminPool.query(
      'update app.milestone_email_deliveries set available_at=now() where id=$1',
      [deliveryId],
    );
    let sentTo = '';
    expect(
      await processMilestoneEmailOne({
        deliveryId,
        send: async (mail) => {
          sentTo = mail.email;
          return { messageId: '<vt-milestone-test@example.test>' };
        },
      }),
    ).toBe(true);
    expect(sentTo).toMatch(/@/);
    const accepted = await adminPool.query<{
      attempts: number;
      accepted: boolean;
    }>(
      `select attempts,accepted_at is not null as accepted
       from app.milestone_email_deliveries where id=$1`,
      [deliveryId],
    );
    expect(accepted.rows[0]).toEqual({ attempts: 2, accepted: true });
    expect(
      await recordMilestoneBounce({
        messageId: '<vt-milestone-test@example.test>',
        smtpCode: '5.1.2',
        evidenceRef: 'test-dsn-1',
      }),
    ).toBe('recorded');
    expect(
      await recordMilestoneBounce({
        messageId: '<vt-milestone-test@example.test>',
        smtpCode: '5.1.2',
        evidenceRef: 'test-dsn-1',
      }),
    ).toBe('already-recorded');
    const bounced = await adminPool.query<{
      bounce_code: string;
      sent_to_email: string;
    }>(
      'select bounce_code,sent_to_email from app.milestone_email_deliveries where id=$1',
      [deliveryId],
    );
    expect(bounced.rows[0]).toEqual({
      bounce_code: '5.1.2',
      sent_to_email: sentTo.toLowerCase(),
    });
    const suppressedEvent = await adminPool.query<{ id: string }>(
      `insert into app.outbox_events(kind,aggregate_id) values ('E_POD_AVAILABLE',$1) returning id`,
      [row.consignment_id],
    );
    suppressedEventId = suppressedEvent.rows[0]!.id;
    const suppressedDelivery = await adminPool.query<{ id: string }>(
      `insert into app.milestone_email_deliveries
       (outbox_event_id,consignment_id,recipient_user_id,recipient_business_id,milestone,available_at)
       values ($1,$2,$3,$4,'E_POD_AVAILABLE','2000-01-01') returning id::text`,
      [suppressedEventId, row.consignment_id, row.user_id, row.business_id],
    );
    suppressedDeliveryId = suppressedDelivery.rows[0]!.id;
    expect(
      await processMilestoneEmailOne({
        deliveryId: suppressedDeliveryId,
        send: async () => {
          throw new Error('BOUNCED_ADDRESS_SHOULD_NOT_SEND');
        },
      }),
    ).toBe(true);
    const suppressed = await adminPool.query<{ last_error: string }>(
      `select last_error from app.milestone_email_deliveries where id=$1 and dead_lettered_at is not null`,
      [suppressedDeliveryId],
    );
    expect(suppressed.rows[0]?.last_error).toBe('RECIPIENT_ADDRESS_BOUNCED');
    expect(
      await processMilestoneEmailOne({
        deliveryId,
        send: async () => {
          throw new Error('SHOULD_NOT_RESEND');
        },
      }),
    ).toBe(false);
  } finally {
    if (suppressedDeliveryId)
      await adminPool.query(
        'delete from app.milestone_email_deliveries where id=$1',
        [suppressedDeliveryId],
      );
    if (suppressedEventId)
      await adminPool.query('delete from app.outbox_events where id=$1', [
        suppressedEventId,
      ]);
    if (deliveryId)
      await adminPool.query(
        'delete from app.milestone_email_deliveries where id=$1',
        [deliveryId],
      );
    await adminPool.query('delete from app.outbox_events where id=$1', [
      eventId,
    ]);
    await adminTransaction((q) => cleanupMailFixture(q, fixture));
  }
}, 30_000);
