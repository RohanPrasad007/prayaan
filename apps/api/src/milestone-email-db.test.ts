import { createMailFixture } from './testing/commerce-fixture.js';
import { randomUUID } from 'node:crypto';
import { afterAll, expect, it } from 'vitest';
import { adminPool, authPool, pool } from './db.js';
import { enqueueMilestoneEmails } from './milestone-email.js';

afterAll(async () => {
  await Promise.all([pool.end(), authPool.end(), adminPool.end()]);
});

it('queues one email only for verified active buyer and affected seller memberships', async () => {
  const client = await adminPool.connect();
  try {
    await client.query('begin');
    const fixture = await createMailFixture(client);
    const candidate = await client.query<{
      id: string;
      seller_business_id: string;
      expected: number;
    }>(
      `select c.id,c.seller_business_id,(select count(*)::int from app.business_memberships m
        join better_auth."user" u on u.id=m.auth_user_id and u."emailVerified"=true
        join app.businesses b on b.id=m.business_id and b.status='ACTIVE'
        where m.status='ACTIVE' and m.business_id in (o.buyer_business_id,c.seller_business_id)
          and exists (select 1 from app.business_capabilities bc
            where bc.business_id=b.id and bc.status='ACTIVE'
              and bc.capability=case when b.id=o.buyer_business_id then 'BUYER' else 'SELLER' end)) as expected
       from app.consignments c join app.orders o on o.id=c.order_id
       where c.id=$1 and exists (select 1 from app.business_memberships m
         join better_auth."user" u on u.id=m.auth_user_id and u."emailVerified"=true
         where m.status='ACTIVE' and m.business_id in (o.buyer_business_id,c.seller_business_id))
       order by c.created_at desc limit 1`,
      [fixture.consignment],
    );
    expect(candidate.rows.length).toBe(1);
    const event = await client.query<{ id: string }>(
      `insert into app.outbox_events(kind,aggregate_id) values ('CONSIGNMENT_DELIVERED',$1) returning id`,
      [candidate.rows[0]!.id],
    );
    const item = {
      id: event.rows[0]!.id,
      kind: 'CONSIGNMENT_DELIVERED',
      aggregate_id: candidate.rows[0]!.id,
    };
    await enqueueMilestoneEmails(client, item);
    await enqueueMilestoneEmails(client, item);
    const rows = await client.query<{
      recipient_business_id: string;
      milestone: string;
    }>(
      'select recipient_business_id,milestone from app.milestone_email_deliveries where outbox_event_id=$1',
      [item.id],
    );
    expect(rows.rows).toHaveLength(candidate.rows[0]!.expected);
    expect(rows.rows.every((row) => row.milestone === 'DELIVERED')).toBe(true);
    await client.query(
      "update app.businesses set status='SUSPENDED' where id=$1",
      [candidate.rows[0]!.seller_business_id],
    );
    const suspendedEvent = await client.query<{ id: string }>(
      `insert into app.outbox_events(kind,aggregate_id) values ('CONSIGNMENT_DELIVERED',$1) returning id`,
      [candidate.rows[0]!.id],
    );
    await enqueueMilestoneEmails(client, {
      id: suspendedEvent.rows[0]!.id,
      kind: 'CONSIGNMENT_DELIVERED',
      aggregate_id: candidate.rows[0]!.id,
    });
    const suspendedRecipients = await client.query<{
      recipient_business_id: string;
    }>(
      'select recipient_business_id from app.milestone_email_deliveries where outbox_event_id=$1',
      [suspendedEvent.rows[0]!.id],
    );
    expect(
      suspendedRecipients.rows.some(
        (recipient) =>
          recipient.recipient_business_id ===
          candidate.rows[0]!.seller_business_id,
      ),
    ).toBe(false);
    const unrelated = {
      id: randomUUID(),
      kind: 'CONSIGNMENT_DELIVERED',
      aggregate_id: randomUUID(),
    };
    await client.query(
      'insert into app.outbox_events(id,kind,aggregate_id) values ($1,$2,$3)',
      [unrelated.id, unrelated.kind, unrelated.aggregate_id],
    );
    await enqueueMilestoneEmails(client, unrelated);
    const leak = await client.query(
      'select 1 from app.milestone_email_deliveries where outbox_event_id=$1',
      [unrelated.id],
    );
    expect(leak.rows).toHaveLength(0);
  } finally {
    await client.query('rollback');
    client.release();
  }
});
