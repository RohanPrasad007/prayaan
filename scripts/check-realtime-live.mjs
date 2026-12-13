// Temporarily grants three existing @example.test test sessions access to one
// synthetic offer, sends one test message, then removes all test rows.
import { resolve } from 'node:path';
import { createHmac, randomUUID } from 'node:crypto';
import dotenv from 'dotenv';
import pg from 'pg';
import { createClient } from '@supabase/supabase-js';

dotenv.config({ path: resolve('apps/api/.env'), quiet: true });
const {
  DATABASE_URL,
  SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY,
  BETTER_AUTH_SECRET,
} = process.env;
const apiOrigin =
  process.env.VT_REALTIME_SMOKE_API_ORIGIN ?? 'http://127.0.0.1:4000';
if (
  !DATABASE_URL ||
  !SUPABASE_URL ||
  !SUPABASE_SERVICE_ROLE_KEY ||
  !BETTER_AUTH_SECRET
) {
  throw new Error('VT API and Supabase credentials are required');
}
const projectRef = process.env.VT_SUPABASE_PROJECT_REF;
const databaseTarget = new URL(DATABASE_URL);
if (
  projectRef !== 'aqziacloliklfqxvtzjj' ||
  new URL(SUPABASE_URL).hostname !== `${projectRef}.supabase.co` ||
  !(
    databaseTarget.hostname.includes(projectRef) ||
    decodeURIComponent(databaseTarget.username).includes(projectRef)
  )
) {
  throw new Error('Realtime smoke may only target VT vt-staging');
}
// Match the API's existing pooler connection policy; use only the pinned VT target.
const db = new pg.Client({
  connectionString: DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});
const channels = [];
const memberships = [];
const message = `VT Realtime smoke ${randomUUID()}`;
let offerId;
let browser;
let browserBuyer;
let browserSeller;

function sessionCookie(token) {
  const signature = createHmac('sha256', BETTER_AUTH_SECRET)
    .update(token)
    .digest('base64');
  return `better-auth.session_token=${encodeURIComponent(`${token}.${signature}`)}`;
}

async function grant(offerId, sessionToken) {
  const response = await fetch(
    `${apiOrigin}/api/v1/realtime/token?topic=offer:${offerId}`,
    {
      headers: { Cookie: sessionCookie(sessionToken) },
    },
  );
  if (!response.ok)
    throw new Error(`Realtime token endpoint returned ${response.status}`);
  const { data } = await response.json();
  if (
    data.topic !== `offer:${offerId}` ||
    data.private !== true ||
    data.event !== 'changed' ||
    data.expiresInSeconds !== 300 ||
    !data.token ||
    !data.publishableKey ||
    data.supabaseUrl !== SUPABASE_URL
  ) {
    throw new Error('Realtime token grant has unexpected fields');
  }
  return data;
}

async function subscribe(data, onChange) {
  const client = createClient(data.supabaseUrl, data.publishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    accessToken: async () => data.token,
  });
  client.realtime.setAuth(data.token);
  const channel = client
    .channel(data.topic, { config: { private: true } })
    .on('broadcast', { event: 'changed' }, onChange);
  channels.push([client, channel]);
  return new Promise((resolveStatus, reject) => {
    const timeout = setTimeout(
      () => reject(new Error('Realtime channel timed out')),
      15_000,
    );
    channel.subscribe((status, error) => {
      if (
        status === 'SUBSCRIBED' ||
        status === 'CHANNEL_ERROR' ||
        status === 'TIMED_OUT'
      ) {
        clearTimeout(timeout);
        resolveStatus({ status, reason: error?.message ?? null });
      }
    });
  });
}

try {
  await db.connect();
  const fixture = await db.query(`
    select o.id as offer_id,o.buyer_business_id,o.seller_business_id
    from app.offers o join app.business_memberships m
      on m.business_id=o.buyer_business_id and m.status='ACTIVE'
    join better_auth."user" u on u.id=m.auth_user_id and u.email like '%@example.test'
    where (o.status='ACCEPTED' or (o.status in ('OPEN','COUNTERED')
      and o.valid_until>now()+interval '10 minutes'))
    order by o.created_at desc limit 1`);
  const row = fixture.rows[0];
  if (!row) throw new Error('No active synthetic offer fixture');
  offerId = row.offer_id;
  const sessions = await db.query(`select distinct on (u.id) u.id,s.token
    from better_auth."user" u join better_auth."session" s on s."userId"=u.id
    where u.email like '%@example.test' and s."expiresAt">now()
      and not exists (select 1 from app.business_memberships m where m.auth_user_id=u.id
        and m.status='ACTIVE')
    order by u.id,s."expiresAt" desc limit 3`);
  if (sessions.rows.length !== 3)
    throw new Error('Three isolated synthetic sessions are required');
  for (const [businessId, user] of [
    [row.buyer_business_id, sessions.rows[0]],
    [row.seller_business_id, sessions.rows[1]],
  ]) {
    const inserted = await db.query(
      `insert into app.business_memberships
      (business_id,auth_user_id,role) values ($1,$2,'MEMBER') returning id`,
      [businessId, user.id],
    );
    memberships.push(inserted.rows[0].id);
  }
  const [buyerSession, sellerSession, outsiderSession] = sessions.rows;
  const [buyer, seller, outsiderStatus] = await Promise.all([
    grant(offerId, buyerSession.token),
    grant(offerId, sellerSession.token),
    grant(offerId, outsiderSession.token).then(
      () => 'unexpected_200',
      (error) => error.message,
    ),
  ]);
  if (outsiderStatus !== 'Realtime token endpoint returned 404') {
    throw new Error(`Outsider token was not denied: ${outsiderStatus}`);
  }
  console.info('API token endpoint: 200 for participants, 404 for outsider');
  let buyerReceived = false;
  let sellerReceived = false;
  const [buyerStatus, sellerStatus] = await Promise.all([
    subscribe(buyer, () => {
      buyerReceived = true;
    }),
    subscribe(seller, () => {
      sellerReceived = true;
    }),
  ]);
  if (
    buyerStatus.status !== 'SUBSCRIBED' ||
    sellerStatus.status !== 'SUBSCRIBED'
  ) {
    throw new Error(
      `Private channel statuses: buyer=${JSON.stringify(buyerStatus)}, seller=${JSON.stringify(sellerStatus)}`,
    );
  }
  console.info(
    `Private channels: buyer=${buyerStatus.status}, seller=${sellerStatus.status}`,
  );
  if (process.argv.includes('--browser')) {
    const { chromium } = await import('@playwright/test');
    browser = await chromium.launch({ headless: true });
    for (const [side, token] of [
      ['buyer', buyerSession.token],
      ['seller', sellerSession.token],
    ]) {
      const context = await browser.newContext();
      await context.addCookies([
        {
          name: 'better-auth.session_token',
          value: sessionCookie(token).split('=').slice(1).join('='),
          domain: 'localhost',
          path: '/',
          httpOnly: true,
          sameSite: 'Lax',
          secure: false,
        },
      ]);
      const page = await context.newPage();
      const observed = {
        tokenStatuses: [],
        offerReads: [],
        authResponses: [],
        sockets: 0,
        changedFrames: 0,
        frameEvents: [],
      };
      page.on('response', (response) => {
        if (
          response.url().includes('/api/auth/') ||
          response.url().includes('/api/v1/me')
        ) {
          observed.authResponses.push([
            new URL(response.url()).origin,
            new URL(response.url()).pathname,
            response.status(),
          ]);
        }
        if (response.url().includes('/api/v1/realtime/token'))
          observed.tokenStatuses.push(response.status());
        if (
          response.request().method() === 'GET' &&
          response.url().includes(`/api/v1/offers/${offerId}`)
        ) {
          observed.offerReads.push(Date.now());
        }
      });
      page.on('websocket', (socket) => {
        if (!socket.url().includes('/realtime/v1/websocket')) return;
        observed.sockets += 1;
        socket.on('framereceived', (frame) => {
          try {
            const frameData = JSON.parse(String(frame.payload));
            const event = Array.isArray(frameData)
              ? frameData[3]
              : frameData.event;
            const eventName = Array.isArray(frameData)
              ? frameData[4]?.event
              : frameData.payload?.event;
            observed.frameEvents.push([
              event,
              eventName,
              Array.isArray(frameData)
                ? frameData[4]?.status
                : frameData.payload?.status,
            ]);
            if (event === 'broadcast' && eventName === 'changed')
              observed.changedFrames += 1;
          } catch {
            /* Ignore protocol frames that are not JSON. */
          }
        });
      });
      await page.goto('http://localhost:3000/negotiations');
      if (side === 'buyer') browserBuyer = { page, observed };
      else browserSeller = { page, observed };
    }
    for (const [side, entry] of [
      ['buyer', browserBuyer],
      ['seller', browserSeller],
    ]) {
      const deadline = Date.now() + 15_000;
      while (
        !entry.observed.tokenStatuses.includes(200) &&
        Date.now() < deadline
      ) {
        await new Promise((resolveWait) => setTimeout(resolveWait, 200));
      }
      if (!entry.observed.tokenStatuses.includes(200)) {
        throw new Error(
          `${side} browser did not request a Realtime token: ${JSON.stringify(entry.observed)}; page=${(await entry.page.locator('body').innerText()).slice(0, 180)}`,
        );
      }
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 15_000));
    for (const [side, entry] of [
      ['buyer', browserBuyer],
      ['seller', browserSeller],
    ]) {
      if (
        entry.observed.sockets < 1 ||
        entry.observed.offerReads.length > 3 ||
        !entry.observed.frameEvents.some(
          (event) => event[0] === 'phx_reply' && event[2] === 'ok',
        )
      ) {
        throw new Error(
          `${side} browser socket/polling check failed: ${JSON.stringify(entry.observed)}`,
        );
      }
    }
    console.info(
      'Browser: two Trade Chat tabs obtained 200 token + WebSocket; no 3.5s polling over 15s',
    );
  }
  const sentAt = Date.now();
  const sent = await fetch(`${apiOrigin}/api/v1/offers/${offerId}/messages`, {
    method: 'POST',
    headers: {
      Cookie: sessionCookie(sellerSession.token),
      'Content-Type': 'application/json',
      'Idempotency-Key': randomUUID(),
    },
    body: JSON.stringify({ businessId: row.seller_business_id, message }),
  });
  if (sent.status !== 201)
    throw new Error(`Message POST returned ${sent.status}`);
  const deadline = Date.now() + 10_000;
  while ((!buyerReceived || !sellerReceived) && Date.now() < deadline) {
    await new Promise((resolveWait) => setTimeout(resolveWait, 100));
  }
  if (!buyerReceived || !sellerReceived)
    throw new Error('Both parties did not receive changed frame');
  const read = await fetch(`${apiOrigin}/api/v1/offers/${offerId}`, {
    headers: { Cookie: sessionCookie(buyerSession.token) },
  });
  if (
    !read.ok ||
    !(await read.json()).data.messages.some((item) => item.message === message)
  ) {
    throw new Error('Buyer API read did not contain the new message');
  }
  if (browserBuyer) {
    await browserBuyer.page
      .getByText(message)
      .first()
      .waitFor({ timeout: 10_000 });
    if (
      !browserBuyer.observed.offerReads.some(
        (at) => at >= sentAt && at - sentAt < 5_000,
      )
    ) {
      throw new Error(
        'Buyer browser did not refetch the offer promptly after the message',
      );
    }
    console.info(
      'Buyer browser: message rendered after a prompt offer refetch',
    );
  }
  console.info(
    'Message POST: 201; changed frame reached both accounts; buyer API read includes message',
  );
} finally {
  if (browser) await browser.close();
  await Promise.all(
    channels.map(async ([client, channel]) => {
      await client.removeChannel(channel);
      client.realtime.disconnect();
    }),
  );
  if (offerId) {
    const created = await db.query(
      'select id from app.offer_messages where offer_id=$1 and message=$2',
      [offerId, message],
    );
    for (const item of created.rows) {
      await db.query(
        `delete from app.notifications where kind='OFFER_MESSAGE_SENT'
        and payload->>'messageId'=$1`,
        [item.id],
      );
      await db.query(
        `delete from app.outbox_events where kind='OFFER_MESSAGE_SENT'
        and payload->>'messageId'=$1`,
        [item.id],
      );
      await db.query('delete from app.offer_messages where id=$1', [item.id]);
    }
  }
  if (memberships.length)
    await db.query(
      'delete from app.business_memberships where id=any($1::uuid[])',
      [memberships],
    );
  await db.end();
}
