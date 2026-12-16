import { randomUUID } from 'node:crypto';
import express from 'express';
import { afterAll, expect, it } from 'vitest';
import { actorContext, adminPool, authPool, pool } from './db.js';
import { errorHandler, type AuthedRequest } from './http.js';
import businesses from './routes/businesses.js';

afterAll(async () => {
  await Promise.all([pool.end(), authPool.end(), adminPool.end()]);
});

it('persists only the active actor email preference and retains profile RLS and constrained language values', async () => {
  const users = [randomUUID(), randomUUID()];
  const app = express();
  app.use(express.json());
  app.use((request, _response, next) => {
    const userId = users[request.header('x-test-actor') === '1' ? 1 : 0]!;
    actorContext.run(userId, () => {
      (request as AuthedRequest).actor = {
        userId,
        sessionId: randomUUID(),
        sessionCreatedAt: new Date(),
        appScope: 'vendor',
      };
      next();
    });
  });
  app.use(businesses, errorHandler);
  const server = app.listen(0);
  const address = server.address();
  if (!address || typeof address === 'string')
    throw Error('Test listener unavailable');
  const url = `http://127.0.0.1:${address.port}`;
  const patch = (body: unknown, actor = '0') =>
    fetch(`${url}/me/language`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-test-actor': actor },
      body: JSON.stringify(body),
    });
  try {
    for (const user of users) {
      await adminPool.query(
        'insert into better_auth."user" (id,name,email) values ($1,$2,$3)',
        [user, 'Locale fixture', `${user}@example.test`],
      );
      await adminPool.query(
        'insert into app.profiles(auth_user_id,display_name) values($1,$2) on conflict do nothing',
        [user, 'Original profile'],
      );
    }
    expect((await patch({ language: 'kn' })).status).toBe(200);
    expect((await patch({ language: 'hi', userId: users[1] })).status).toBe(
      400,
    );
    expect((await patch({ language: 'de' })).status).toBe(400);
    const own = await fetch(`${url}/me`);
    expect((await own.json()).data.profile).toMatchObject({
      preferred_language: 'kn',
      display_name: 'Original profile',
    });
    const other = await fetch(`${url}/me`, {
      headers: { 'x-test-actor': '1' },
    });
    expect((await other.json()).data.profile.preferred_language).toBe('en');
    const hidden = await actorContext.run(users[0]!, () =>
      pool.query(
        'update app.profiles set preferred_language=$2 where auth_user_id=$1',
        [users[1], 'hi'],
      ),
    );
    expect(hidden.rowCount).toBe(0);
    await expect(
      actorContext.run(users[0]!, () =>
        pool.query(
          'update app.profiles set preferred_language=$2 where auth_user_id=$1',
          [users[0], 'unknown'],
        ),
      ),
    ).rejects.toMatchObject({ code: '23514' });
    await adminPool.query(
      "update app.profiles set status='RESTRICTED' where auth_user_id=$1",
      [users[0]],
    );
    expect((await patch({ language: 'hi' })).status).toBe(404);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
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
