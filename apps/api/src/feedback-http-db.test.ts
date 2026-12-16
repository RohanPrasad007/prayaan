import { randomUUID, randomInt } from 'node:crypto';
import { once } from 'node:events';
import express from 'express';
import { afterAll, expect, it } from 'vitest';
import { actorContext, adminPool, authPool, pool } from './db.js';
import { errorHandler, type AuthedRequest } from './http.js';
import { feedbackRouter } from './routes/feedback.js';
import platform from './routes/platform.js';
import { isolatedFixtureRoster } from './isolated-admin-fixture.js';
import { feedbackDetail, feedbackPage } from './routes/feedback-schema.js';

afterAll(async () => {
  await Promise.all([pool.end(), authPool.end(), adminPool.end()]);
});
it('routes all three apps to Admin with scoped history, private notes, public replies, explicit status, safe retries and reopening', async () => {
  const users = Array.from({ length: 5 }, () => randomUUID()),
    businesses = Array.from({ length: 3 }, () => randomUUID()),
    driver = randomUUID();
  const sources = ['vendor', 'fleet', 'driver', 'vendor', 'vendor'] as const;
  const app = express();
  app.use(express.json());
  app.use((request, _response, next) => {
    const actor = Number(request.header('x-test-actor') ?? 0);
    actorContext.run(users[actor]!, () => {
      (request as AuthedRequest).actor = {
        userId: users[actor]!,
        sessionId: users[actor]!,
        sessionCreatedAt: new Date(),
        appScope: sources[actor],
      };
      next();
    });
  });
  app.use(feedbackRouter, platform, errorHandler);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw Error('No test port');
  const call = async (path: string, actor = 0, body?: object) => {
    const response = await fetch(`http://127.0.0.1:${address.port}${path}`, {
      method: body ? 'POST' : 'GET',
      headers: {
        'content-type': 'application/json',
        'x-test-actor': String(actor),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(15000),
    });
    return {
      status: response.status,
      cacheControl: response.headers.get('cache-control'),
      ...(await response.json()),
    };
  };
  try {
    for (const user of users) {
      await adminPool.query(
        'insert into better_auth."user"(id,name,email,"emailVerified") values($1,$2,$3,true)',
        [user, 'Feedback test', `${user}@example.test`],
      );
      await adminPool.query(
        'insert into app.profiles(auth_user_id,display_name) values($1,$2)',
        [user, 'Feedback reporter'],
      );
    }
    await isolatedFixtureRoster(
      adminPool,
      [`${users[4]}@example.test`],
      ['ADMIN'],
    );
    for (const [index, business] of businesses.entries()) {
      await adminPool.query(
        'insert into app.businesses(id,public_ref,name,kind,created_by) values($1,$2,$3,$4,$5)',
        [
          business,
          business,
          'Feedback fixture',
          index === 1 ? 'FLEET_OWNER' : 'VENDOR',
          users[index === 1 ? 1 : 0],
        ],
      );
      await adminPool.query(
        "insert into app.business_memberships(business_id,auth_user_id,role) values($1,$2,'OWNER')",
        [business, users[index === 1 ? 1 : 0]],
      );
    }
    await adminPool.query(
      "insert into app.drivers(id,public_ref,owner_business_id,auth_user_id,full_name,phone_e164,status) values($1::uuid,$1::text,$2,$3,'Feedback Driver',$4,'ACTIVE')",
      [
        driver,
        businesses[1],
        users[2],
        `+919${randomInt(100000000, 999999999)}`,
      ],
    );
    await adminPool.query(
      'insert into app.driver_sessions(driver_id,auth_session_id) values($1,$2)',
      [driver, users[2]],
    );
    const created: { id: string }[] = [];
    for (let i = 0; i < 3; i++) {
      const input = {
        clientRequestId: randomUUID(),
        ...(i < 2 ? { businessId: businesses[i] } : {}),
        category: 'BUG',
        subject: 'Saved gate missing',
        description: 'I cannot select my saved delivery gate.',
        contextPath: '/checkout',
      };
      const first = await call('/feedback', i, input);
      expect(first.status).toBe(201);
      expect(first.cacheControl).toBe('private, no-store');
      expect(first.data.record.reporter_name).toBe('Feedback reporter');
      expect(first.data.record.business_name).toBe(
        i < 2 ? 'Feedback fixture' : null,
      );
      expect(feedbackDetail.safeParse(first.data).success).toBe(true);
      created.push(first.data.record);
      const replay = await call('/feedback', i, input);
      expect(replay.data.record.id).toBe(first.data.record.id);
      expect(
        (await call('/feedback', i, { ...input, subject: 'Different content' }))
          .status,
      ).toBe(409);
      expect(
        (
          await call(
            `/feedback?${i < 2 ? `businessId=${businesses[i]}` : ''}`,
            i,
          )
        ).data.items,
      ).toHaveLength(1);
    }
    const id = created[0]!.id;
    expect(
      (await call(`/feedback?businessId=${businesses[2]}`)).data.items,
    ).toHaveLength(0);
    expect((await call(`/feedback/${id}`, 3)).status).toBe(404);
    expect((await call('/platform/feedback', 0)).status).toBe(403);
    expect(
      (
        await call('/feedback', 3, {
          clientRequestId: randomUUID(),
          businessId: businesses[0],
          category: 'BUG',
          subject: 'Blocked write',
          description: 'An outsider must not submit.',
        })
      ).status,
    ).toBe(403);
    const inbox = await call('/platform/feedback', 4);
    expect(inbox.status).toBe(200);
    expect(
      (await call(`/platform/feedback?businessId=${businesses[0]}`, 4)).data
        .items,
    ).toHaveLength(1);
    expect(
      (
        await call(
          `/platform/feedback?since=${encodeURIComponent(new Date(Date.now() + 86400000).toISOString())}`,
          4,
        )
      ).data.items,
    ).toHaveLength(0);
    expect(feedbackPage.safeParse(inbox.data).success).toBe(true);
    expect(
      inbox.data.items.filter((f: { id: string }) =>
        created.some((c) => c.id === f.id),
      ),
    ).toHaveLength(3);
    expect(
      (
        await call(
          '/platform/feedback?source=driver&category=BUG&status=NEW&limit=1',
          4,
        )
      ).data.items,
    ).toHaveLength(1);
    const assignees = await call('/platform/assignees', 4);
    expect(
      assignees.data.some((s: { user_id: string }) => s.user_id === users[4]),
    ).toBe(true);
    const note = {
      clientRequestId: randomUUID(),
      expectedVersion: 1,
      body: 'Private investigation details',
      internal: true,
      status: 'IN_PROGRESS',
      assignedTo: users[4],
    };
    const noted = await call(`/platform/feedback/${id}/actions`, 4, note);
    expect(noted.status).toBe(200);
    expect(noted.data.record.assigned_to).toBe(users[4]);
    const noteReplay = await call(`/platform/feedback/${id}/actions`, 4, note);
    expect(noteReplay.data.record.version).toBe(2);
    expect(noteReplay.data.events).toHaveLength(1);
    expect(
      (
        await call(`/platform/feedback/${id}/actions`, 4, {
          ...note,
          body: 'Changed note',
        })
      ).status,
    ).toBe(409);
    expect((await call(`/feedback/${id}`)).data.events).toHaveLength(0);
    const reply = await call(`/platform/feedback/${id}/actions`, 4, {
      clientRequestId: randomUUID(),
      expectedVersion: 2,
      body: 'Please refresh your saved gates.',
      status: 'AWAITING_RESPONSE',
    });
    expect(reply.data.record.version).toBe(3);
    const userView = await call(`/feedback/${id}`);
    expect(userView.data.events).toHaveLength(1);
    expect(userView.data.events[0].body).toContain('Please refresh');
    expect(JSON.stringify(userView)).not.toContain('Private investigation');
    expect(
      (
        await call(`/feedback/${id}/actions`, 0, {
          clientRequestId: randomUUID(),
          expectedVersion: 3,
          body: 'Private note attempt',
          internal: true,
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await call(`/feedback/${id}/actions`, 0, {
          clientRequestId: randomUUID(),
          expectedVersion: 1,
          body: 'Outdated reply',
        })
      ).status,
    ).toBe(409);
    const resolved = await call(`/platform/feedback/${id}/actions`, 4, {
      clientRequestId: randomUUID(),
      expectedVersion: 3,
      status: 'RESOLVED',
    });
    expect(resolved.data.record.status).toBe('RESOLVED');
    const userReply = {
      clientRequestId: randomUUID(),
      expectedVersion: 4,
      body: 'The gate is still missing after refreshing.',
    };
    const reopened = await call(`/feedback/${id}/actions`, 0, userReply);
    expect(reopened.status).toBe(200);
    expect(reopened.data.record.status).toBe('IN_PROGRESS');
    expect(reopened.data.record.version).toBe(5);
    expect(
      reopened.data.events.some((e: { internal: boolean }) => e.internal),
    ).toBe(false);
    expect(
      (await call(`/feedback/${id}/actions`, 0, userReply)).data.record.version,
    ).toBe(5);
    const raw = await actorContext.run(users[3]!, () =>
      pool.query('select id from app.feedback where id=$1', [id]),
    );
    expect(raw.rowCount).toBe(0);
    const privateRaw = await actorContext.run(users[0]!, () =>
      pool.query(
        'select body from app.feedback_events where feedback_id=$1 and internal',
        [id],
      ),
    );
    expect(privateRaw.rowCount).toBe(0);
    const forgedWrite = actorContext.run(users[0]!, () =>
      pool.query(
        "insert into app.feedback(auth_user_id,reporter_name,business_id,source,client_request_id,request_hash,category,subject,description) values($1,'Forged',$2,'fleet',$3,'hash','BUG','Forged business','Must not create feedback for another business')",
        [users[0], businesses[1], randomUUID()],
      ),
    );
    await expect(forgedWrite).rejects.toMatchObject({ code: '42501' });
    const audit = await adminPool.query(
      "select 1 from app.platform_audit where target_kind='FEEDBACK' and target_id=$1 and action='FEEDBACK_UPDATE'",
      [id],
    );
    expect(audit.rowCount).toBe(3);
    await adminPool.query(
      "insert into app.business_memberships(business_id,auth_user_id,role) values($1,$2,'MEMBER')",
      [businesses[0], users[4]],
    );
    const adminOwnedInput = {
      clientRequestId: randomUUID(),
      businessId: businesses[0],
      category: 'GENERAL',
      subject: 'My own feedback',
      description: 'An Admin can also be a business user.',
    };
    const adminOwned = await call('/feedback', 4, adminOwnedInput);
    const adminOwnedId = adminOwned.data.record.id;
    expect(
      (
        await call(`/platform/feedback/${adminOwnedId}/actions`, 4, {
          clientRequestId: randomUUID(),
          expectedVersion: 1,
          internal: true,
          body: 'Private note on my own report',
        })
      ).status,
    ).toBe(200);
    expect(
      (await call(`/platform/feedback/${adminOwnedId}`, 4)).data.events,
    ).toHaveLength(1);
    expect(
      (await call(`/feedback/${adminOwnedId}`, 4)).data.events,
    ).toHaveLength(0);
    const adminOwnedReplay = await call('/feedback', 4, adminOwnedInput);
    expect(adminOwnedReplay.status).toBe(201);
    expect(adminOwnedReplay.data.record.id).toBe(adminOwnedId);
    expect(adminOwnedReplay.data.events).toHaveLength(0);
    await adminPool.query(
      "insert into app.business_memberships(business_id,auth_user_id,role) values($1,$2,'MEMBER')",
      [businesses[0], users[3]],
    );
    expect(
      (await call(`/feedback?businessId=${businesses[0]}`, 3)).data.items,
    ).toHaveLength(0);
    expect((await call(`/feedback/${id}`, 3)).status).toBe(404);
    const concurrentInput = {
      clientRequestId: randomUUID(),
      businessId: businesses[0],
      category: 'SUGGESTION',
      subject: 'Improve gate selection',
      description: 'Please make saved gates easier to choose.',
    };
    const concurrent = await Promise.all([
      call('/feedback', 0, concurrentInput),
      call('/feedback', 0, concurrentInput),
    ]);
    expect(concurrent.every((r) => r.status === 201)).toBe(true);
    expect(concurrent[0].data.record.id).toBe(concurrent[1].data.record.id);
    const paged = await call(`/feedback?businessId=${businesses[0]}&limit=1`);
    expect(paged.data.items).toHaveLength(1);
    expect(paged.data.nextOffset).toBe(1);
    const nextPage = await call(
      `/feedback?businessId=${businesses[0]}&limit=1&offset=1`,
    );
    expect(nextPage.data.items[0].id).not.toBe(paged.data.items[0].id);
    for (let i = 0; i < 8; i++)
      expect(
        (
          await call('/feedback', 0, {
            ...concurrentInput,
            clientRequestId: randomUUID(),
          })
        ).status,
      ).toBe(201);
    expect(
      (
        await call('/feedback', 0, {
          ...concurrentInput,
          clientRequestId: randomUUID(),
        })
      ).status,
    ).toBe(429);
    expect((await call('/feedback', 0, concurrentInput)).status).toBe(201);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await adminPool.query(
      'delete from app.feedback_events where feedback_id in(select id from app.feedback where auth_user_id=any($1::text[]))',
      [users],
    );
    await adminPool.query(
      'delete from app.feedback where auth_user_id=any($1::text[])',
      [users],
    );
    await adminPool.query(
      'delete from app.platform_audit where actor_user_id=any($1::text[])',
      [users],
    );
    await adminPool.query(
      'delete from app.driver_sessions where driver_id=$1',
      [driver],
    );
    await adminPool.query('delete from app.drivers where id=$1', [driver]);
    await adminPool.query(
      'delete from app.business_memberships where business_id=any($1::uuid[])',
      [businesses],
    );
    await adminPool.query(
      'delete from app.businesses where id=any($1::uuid[])',
      [businesses],
    );
    await adminPool.query(
      'delete from app.profiles where auth_user_id=any($1::text[])',
      [users],
    );
    await adminPool.query(
      'delete from better_auth."user" where id=any($1::text[])',
      [users],
    );
  }
});
