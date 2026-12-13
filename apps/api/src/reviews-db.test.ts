import { randomUUID } from 'node:crypto';
import express from 'express';
import { afterAll, expect, it } from 'vitest';
import { actorContext, adminPool, authPool, pool } from './db.js';
import { errorHandler, type AuthedRequest } from './http.js';
import reviews from './routes/reviews.js';
import {
  assertIsolatedAdminFixture,
  isolatedFixtureRoster,
} from './isolated-admin-fixture.js';

assertIsolatedAdminFixture();

afterAll(async () => {
  await Promise.all([pool.end(), authPool.end(), adminPool.end()]);
});

it('accepts one completed-party review, records edits, and isolates revisions', async () => {
  const users = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
  const moderatorEmail = `${users[3]}@example.test`;
  const businesses = [randomUUID(), randomUUID()];
  const fleetId = randomUUID(),
    fleetTripId = randomUUID();
  const orderId = randomUUID();
  const lotId = randomUUID();
  const deliveredId = randomUUID();
  const pendingId = randomUUID();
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
  app.use(reviews, errorHandler);
  const server = app.listen(0);
  try {
    for (const [index, user] of users.entries()) {
      await adminPool.query(
        'insert into better_auth."user" (id,name,email,"emailVerified") values ($1,$2,$3,$4)',
        [user, `Review test ${index}`, `${user}@example.test`, index === 3],
      );
    }
    await isolatedFixtureRoster(adminPool, [moderatorEmail], ['ADMIN']);
    for (const [index, business] of businesses.entries()) {
      await adminPool.query(
        `insert into app.businesses (id,public_ref,name,kind,created_by)
         values ($1,$2,$3,'VENDOR',$4)`,
        [
          business,
          `REVIEW-${business}`,
          `Review business ${index}`,
          users[index],
        ],
      );
      await adminPool.query(
        `insert into app.business_memberships (business_id,auth_user_id,role)
         values ($1,$2,'OWNER')`,
        [business, users[index]],
      );
    }
    await adminPool.query(
      `insert into app.orders (id,public_ref,buyer_business_id,goods_subtotal_minor,total_minor,advance_due_minor,status)
       values ($1,$2,$3,100,100,20,'DELIVERED')`,
      [orderId, `REVIEW-ORDER-${orderId}`, businesses[0]],
    );
    // Seller-side order visibility comes through actual order_items under RLS.
    await adminPool.query(
      "insert into app.product_lots(id,public_ref,seller_business_id,title,unit_code,asking_price_minor,available_qty,minimum_order_qty) values($1,$2,$3,'Controlled review cargo','KG',100,1,1)",
      [lotId, `REVIEW-LOT-${lotId}`, businesses[1]],
    );
    await adminPool.query(
      "insert into app.order_items(order_id,seller_business_id,lot_id,title_snapshot,unit_code,quantity,unit_price_minor,line_total_minor) values($1,$2,$3,'Controlled review cargo','KG',1,100,100)",
      [orderId, businesses[1], lotId],
    );
    for (const [id, status] of [
      [deliveredId, 'DELIVERED'],
      [pendingId, 'PENDING'],
    ]) {
      await adminPool.query(
        `insert into app.consignments (id,public_ref,order_id,seller_business_id,status)
         values ($1,$2,$3,$4,$5)`,
        [id, `REVIEW-CONS-${id}`, orderId, businesses[1], status],
      );
    }
    const address = server.address();
    if (!address || typeof address === 'string')
      throw new Error('No test port');
    const base = `http://127.0.0.1:${address.port}`;
    const payload = {
      consignmentId: deliveredId,
      reviewerBusinessId: businesses[0],
      subjectBusinessId: businesses[1],
      overall: 5,
      communication: 4,
      timeliness: 3,
      comment: 'Delivered as agreed',
    };
    const post = (body: object, actor = 0) =>
      fetch(`${base}/reviews`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-test-actor': String(actor),
        },
        body: JSON.stringify(body),
      });
    const eligible = await fetch(
      `${base}/consignments/${deliveredId}/review-eligibility?reviewerBusinessId=${businesses[0]}`,
    );
    expect(eligible.status).toBe(200);
    expect((await eligible.json()).data.targets).toEqual([
      {
        businessId: businesses[1],
        businessName: 'Review business 1',
        alreadyReviewed: false,
        existingReview: null,
        canEdit: false,
      },
    ]);
    expect(
      (
        await fetch(
          `${base}/consignments/${pendingId}/review-eligibility?reviewerBusinessId=${businesses[0]}`,
        )
      ).status,
    ).toBe(409);
    await adminPool.query(
      "insert into app.businesses (id,public_ref,name,kind,created_by) values ($1,$2,'Review test Fleet','FLEET_OWNER',$3)",
      [fleetId, `REVIEW-FLEET-${fleetId}`, users[2]],
    );
    await adminPool.query(
      "insert into app.business_memberships (business_id,auth_user_id,role) values ($1,$2,'OWNER')",
      [fleetId, users[2]],
    );
    await adminPool.query(
      "insert into app.trips (id,public_ref,owner_business_id,status,planned_start_at,planned_end_at) values ($1,$2,$3,'DELIVERED',now(),now()+interval '1 day')",
      [fleetTripId, `REVIEW-TRIP-${fleetTripId}`, fleetId],
    );
    await adminPool.query(
      'insert into app.trip_consignments (trip_id,consignment_id) values ($1,$2)',
      [fleetTripId, deliveredId],
    );
    await adminPool.query(
      'insert into app.freight_quote_invitations (consignment_id,buyer_business_id,fleet_business_id,created_by_auth_user_id) values ($1,$2,$3,$4)',
      [deliveredId, businesses[0], fleetId, users[0]],
    );
    const fleetEligibility = await fetch(
      `${base}/consignments/${deliveredId}/review-eligibility?reviewerBusinessId=${fleetId}`,
      { headers: { 'x-test-actor': '2' } },
    );
    expect(fleetEligibility.status, await fleetEligibility.clone().text()).toBe(
      200,
    );
    expect(
      (await fleetEligibility.json()).data.targets
        .map((t: { businessId: string }) => t.businessId)
        .sort(),
    ).toEqual([...businesses].sort());
    const fleetReview = await post(
      {
        ...payload,
        reviewerBusinessId: fleetId,
        subjectBusinessId: businesses[0],
      },
      2,
    );
    expect(fleetReview.status, await fleetReview.clone().text()).toBe(201);

    expect(
      (
        await fetch(
          `${base}/consignments/${deliveredId}/review-eligibility?reviewerBusinessId=${businesses[0]}`,
          { headers: { 'x-test-actor': '2' } },
        )
      ).status,
    ).toBe(403);
    expect((await post({ ...payload, consignmentId: pendingId })).status).toBe(
      409,
    );
    await adminPool.query(
      "update app.consignments set status='CANCELLED' where id=$1",
      [pendingId],
    );
    expect((await post({ ...payload, consignmentId: pendingId })).status).toBe(
      409,
    );
    expect(
      (await post({ ...payload, subjectBusinessId: businesses[0] })).status,
    ).toBe(400);
    expect((await post(payload, 2)).status).toBe(403);
    await expect(
      actorContext.run(users[2]!, () =>
        pool.query(
          `insert into app.business_reviews
        (consignment_id,reviewer_business_id,subject_business_id,overall,communication,timeliness,created_by)
       values ($1,$2,$3,5,5,5,$4)`,
          [deliveredId, businesses[0], businesses[1], users[2]],
        ),
      ),
    ).rejects.toThrow();
    const attempts = await Promise.all(
      Array.from({ length: 4 }, () => post(payload)),
    );
    expect(attempts.map((item) => item.status).sort()).toEqual([
      200, 200, 200, 201,
    ]);
    const created = attempts.find((item) => item.status === 201)!;
    const first = (await created.json()).data;
    const ownEligibility = await fetch(
      `${base}/consignments/${deliveredId}/review-eligibility?reviewerBusinessId=${businesses[0]}`,
      { headers: { 'x-test-actor': '0' } },
    );
    expect(ownEligibility.status).toBe(200);
    expect(
      (await ownEligibility.json()).data.targets.find(
        (t: { businessId: string }) => t.businessId === businesses[1],
      ),
    ).toMatchObject({
      alreadyReviewed: true,
      canEdit: true,
      existingReview: {
        id: first.id,
        version: 1,
        status: 'PUBLISHED',
        reviewerBusinessId: businesses[0],
        overall: 5,
      },
    });
    expect(first).toMatchObject({
      overall: 5,
      version: 1,
      status: 'PUBLISHED',
    });
    const repeated = await post(payload);
    expect(repeated.status).toBe(200);
    expect((await repeated.json()).replayed).toBe(true);
    expect((await post({ ...payload, overall: 2 })).status).toBe(409);

    const edit = (actor: number, expectedVersion: number) =>
      fetch(`${base}/reviews/${first.id}`, {
        method: 'PATCH',
        headers: {
          'content-type': 'application/json',
          'x-test-actor': String(actor),
        },
        body: JSON.stringify({
          overall: 4,
          communication: 4,
          timeliness: 3,
          comment: 'Updated after follow-up',
          expectedVersion,
        }),
      });
    expect((await edit(2, 1)).status).toBe(403);
    const edited = await edit(0, 1);
    expect(edited.status, await edited.clone().text()).toBe(200);
    expect((await edited.json()).data).toMatchObject({
      overall: 4,
      version: 2,
    });
    expect((await edit(0, 1)).status).toBe(409);
    const profile = await fetch(`${base}/businesses/${businesses[1]}/reviews`);
    expect(profile.status).toBe(200);
    expect((await profile.json()).metrics).toMatchObject({
      sampleCount: 1,
      overallMean: '4.00',
      status: 'LIMITED_SAMPLE',
    });
    expect(
      (
        await fetch(`${base}/reviews/${first.id}/revisions`, {
          headers: { 'x-test-actor': '2' },
        })
      ).status,
    ).toBe(403);
    const history = await fetch(`${base}/reviews/${first.id}/revisions`, {
      headers: { 'x-test-actor': '1' },
    });
    expect(history.status).toBe(200);
    expect((await history.json()).data).toHaveLength(2);
    const moderate = (
      actor: number,
      status: 'PUBLISHED' | 'HIDDEN',
      expectedVersion: number,
    ) =>
      fetch(`${base}/reviews/${first.id}/moderation`, {
        method: 'PATCH',
        headers: {
          'content-type': 'application/json',
          'x-test-actor': String(actor),
        },
        body: JSON.stringify({
          status,
          reason: 'Test reason',
          expectedVersion,
        }),
      });
    expect((await moderate(0, 'HIDDEN', 2)).status).toBe(403);
    const hidden = await moderate(3, 'HIDDEN', 2);
    expect(hidden.status, await hidden.clone().text()).toBe(200);
    expect((await hidden.json()).data).toMatchObject({
      status: 'HIDDEN',
      version: 3,
    });
    expect((await moderate(3, 'PUBLISHED', 2)).status).toBe(409);
    expect((await edit(0, 3)).status).toBe(409);
    const moderatedHistory = await fetch(
      `${base}/reviews/${first.id}/revisions`,
      { headers: { 'x-test-actor': '3' } },
    );
    expect(moderatedHistory.status).toBe(200);
    expect((await moderatedHistory.json()).data).toMatchObject([
      { version: 1, status: 'PUBLISHED' },
      { version: 2, status: 'PUBLISHED' },
      {
        version: 3,
        status: 'HIDDEN',
        changed_by: users[3],
        change_reason: 'Test reason',
      },
    ]);
    const hiddenProfile = await fetch(
      `${base}/businesses/${businesses[1]}/reviews`,
    );
    const hiddenOwn = await fetch(
      `${base}/consignments/${deliveredId}/review-eligibility?reviewerBusinessId=${businesses[0]}`,
      { headers: { 'x-test-actor': '0' } },
    );
    expect(hiddenOwn.status).toBe(200);
    expect(
      (await hiddenOwn.json()).data.targets.find(
        (t: { businessId: string }) => t.businessId === businesses[1],
      ),
    ).toMatchObject({
      alreadyReviewed: true,
      canEdit: false,
      existingReview: { id: first.id, version: 3, status: 'HIDDEN' },
    });
    const otherOwner = await fetch(
      `${base}/consignments/${deliveredId}/review-eligibility?reviewerBusinessId=${businesses[1]}`,
      { headers: { 'x-test-actor': '1' } },
    );
    expect(otherOwner.status).toBe(200);
    expect(
      (await otherOwner.json()).data.targets.find(
        (t: { businessId: string }) => t.businessId === businesses[0],
      ),
    ).toMatchObject({ existingReview: null, canEdit: false });
    expect((await hiddenProfile.json()).metrics).toMatchObject({
      sampleCount: 0,
      overallMean: null,
      status: 'NO_RATINGS',
    });
    const republished = await moderate(3, 'PUBLISHED', 3);
    expect(republished.status, await republished.clone().text()).toBe(200);
    expect((await republished.json()).data).toMatchObject({
      status: 'PUBLISHED',
      version: 4,
    });
    await adminPool.query(
      "update app.business_reviews set created_at=now()-interval '15 days' where id=$1",
      [first.id],
    );
    const expiredEdit = await fetch(
      `${base}/consignments/${deliveredId}/review-eligibility?reviewerBusinessId=${businesses[0]}`,
      { headers: { 'x-test-actor': '0' } },
    );
    expect(expiredEdit.status).toBe(200);
    expect(
      (await expiredEdit.json()).data.targets.find(
        (t: { businessId: string }) => t.businessId === businesses[1],
      ),
    ).toMatchObject({
      canEdit: false,
      existingReview: { id: first.id, version: 4, status: 'PUBLISHED' },
    });
    expect((await edit(0, 4)).status).toBe(409);
    const publishedProfile = await fetch(
      `${base}/businesses/${businesses[1]}/reviews`,
    );
    expect((await publishedProfile.json()).metrics).toMatchObject({
      sampleCount: 1,
      overallMean: '4.00',
      status: 'LIMITED_SAMPLE',
    });
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await adminPool.query(
      'delete from app.business_review_revisions where review_id in (select id from app.business_reviews where consignment_id=$1)',
      [deliveredId],
    );
    await adminPool.query(
      'delete from app.business_reviews where consignment_id=$1',
      [deliveredId],
    );
    await adminPool.query(
      'delete from app.freight_quote_invitations where consignment_id=$1',
      [deliveredId],
    );
    await adminPool.query(
      'delete from app.trip_consignments where trip_id=$1',
      [fleetTripId],
    );
    await adminPool.query('delete from app.trips where id=$1', [fleetTripId]);
    await adminPool.query(
      'delete from app.consignments where id = any($1::uuid[])',
      [[deliveredId, pendingId]],
    );
    await adminPool.query('delete from app.order_items where order_id=$1', [
      orderId,
    ]);
    await adminPool.query('delete from app.orders where id=$1', [orderId]);
    await adminPool.query('delete from app.product_lots where id=$1', [lotId]);
    await adminPool.query(
      'delete from app.business_memberships where business_id = any($1::uuid[])',
      [[...businesses, fleetId]],
    );
    await adminPool.query(
      'delete from app.businesses where id = any($1::uuid[])',
      [[...businesses, fleetId]],
    );
    await adminPool.query(
      'delete from app.platform_admin_roster where email=$1',
      [moderatorEmail],
    );
    await adminPool.query(
      'delete from better_auth."user" where id = any($1::text[])',
      [users],
    );
  }
});
