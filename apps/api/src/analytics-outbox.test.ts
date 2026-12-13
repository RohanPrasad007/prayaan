import { randomUUID } from "node:crypto";
import { afterAll, expect, it } from "vitest";
import { adminPool, authPool, pool } from "./db.js";
import { processOne } from "./worker.js";

afterAll(async () => { await Promise.all([pool.end(), authPool.end(), adminPool.end()]); });

it("completes an analytics-only outbox milestone without creating an inbox notification", async () => {
  const aggregateId = randomUUID();
  const event = await adminPool.query<{ id: string }>(
    `insert into app.outbox_events (kind,aggregate_id,payload,created_at,available_at)
     values ('LISTING_PUBLISHED',$1,$2,'2000-01-01','2000-01-01') returning id`,
    [aggregateId, JSON.stringify({ businessId: randomUUID() })]);
  const eventId = event.rows[0]!.id;
  try {
    expect(await processOne()).toBe(true);
    const result = await adminPool.query<{ processed: boolean; attempts: number; notifications: number }>(
      `select processed_at is not null as processed,attempts,
         (select count(*)::int from app.notifications where kind='LISTING_PUBLISHED'
           and payload->>'aggregateId'=$2) as notifications
       from app.outbox_events where id=$1`, [eventId, aggregateId]);
    expect(result.rows[0]).toEqual({ processed: true, attempts: 1, notifications: 0 });
  } finally {
    await adminPool.query("delete from app.outbox_events where id=$1", [eventId]);
  }
});
