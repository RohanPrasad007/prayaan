import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { Server } from 'node:http';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { chromium, expect as pwExpect, type Browser } from '@playwright/test';

const sentCodes = vi.hoisted(() => new Map<string, string>());
vi.mock('./email-otp-delivery.js', () => ({
  sendEmailOtp: vi.fn(async (email: string, code: string) => {
    sentCodes.set(email, code);
  }),
}));

let server: Server;
let browser: Browser;
let adminPool: (typeof import('./db.js'))['adminPool'];

beforeAll(async () => {
  if (process.env.VT_DB_BROWSER_JOURNEY !== 'true') return;
  const target = new URL(process.env.DATABASE_URL || '');
  const runtime = new URL(process.env.RUNTIME_DATABASE_URL || '');
  if (
    target.hostname !== '127.0.0.1' ||
    target.pathname !== '/prayaan_test' ||
    runtime.hostname !== target.hostname ||
    runtime.pathname !== target.pathname
  ) {
    throw new Error(
      'Checkout browser journey requires the disposable loopback prayaan_test database',
    );
  }
  const { createApp } = await import('./server.js');
  ({ adminPool } = await import('./db.js'));
  await adminPool.query('truncate better_auth."rateLimit"');
  server = createApp().listen(4100, '127.0.0.1');
  await once(server, 'listening');
  browser = await chromium.launch({ headless: true });
}, 60_000);

afterAll(async () => {
  if (browser) await browser.close();
  if (server)
    await new Promise<void>((resolve) => server.close(() => resolve()));
  if (adminPool) await adminPool.end();
}, 30_000);

it.skipIf(process.env.VT_DB_BROWSER_JOURNEY !== 'true')(
  'records a demo advance for an order from a signed-in browser cart',
  async () => {
    const api = 'http://127.0.0.1:4100';
    const vendor = 'http://127.0.0.1:3200';
    const email = `vt-checkout-${randomUUID()}@example.test`;
    const send = await fetch(
      `${api}/api/auth/email-otp/send-verification-otp`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: vendor },
        body: JSON.stringify({ email, type: 'sign-in' }),
      },
    );
    expect(send.status, await send.text()).toBe(200);
    const otp = sentCodes.get(email);
    expect(otp).toMatch(/^\d{6}$/);
    const signIn = await fetch(`${api}/api/auth/sign-in/email-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: vendor },
      body: JSON.stringify({ email, otp }),
    });
    expect(signIn.status, await signIn.clone().text()).toBe(200);
    const cookies = signIn.headers
      .getSetCookie()
      .map((value) => value.split(';')[0]!);
    const cookie = cookies.join('; ');
    const me = await fetch(`${api}/api/v1/me`, { headers: { Cookie: cookie } });
    expect(me.status, await me.clone().text()).toBe(200);
    const actorId = (await me.json()).data.userId as string;
    const buyerId = randomUUID();
    const sellerId = randomUUID();
    const lotId = randomUUID();
    for (const [id, name, capability] of [
      [buyerId, 'Probe buyer', 'BUYER'],
      [sellerId, 'Probe seller', 'SELLER'],
    ]) {
      await adminPool.query(
        "insert into app.businesses (id,public_ref,name,kind,created_by) values ($1,$2,$3,'VENDOR',$4)",
        [id, `BUS-${id}`, name, actorId],
      );
      await adminPool.query(
        "insert into app.business_memberships (business_id,auth_user_id,role) values ($1,$2,'OWNER')",
        [id, actorId],
      );
      await adminPool.query(
        'insert into app.business_capabilities (business_id,capability) values ($1,$2)',
        [id, capability],
      );
    }
    await adminPool.query(
      `insert into app.product_lots
     (id,public_ref,seller_business_id,title,unit_code,asking_price_minor,available_qty,minimum_order_qty,status,origin_location)
     values ($1,$2,$3,'Probe Wheat','KG',12500,100,10,'PUBLISHED',$4)`,
      [
        lotId,
        `LOT-${lotId}`,
        sellerId,
        JSON.stringify({
          locationName: 'Probe warehouse',
          city: 'Mumbai',
          address: 'Test lane 1',
        }),
      ],
    );
    const cart = await fetch(`${api}/api/v1/cart/items/${lotId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        Origin: vendor,
      },
      body: JSON.stringify({ buyerBusinessId: buyerId, quantity: 12 }),
    });
    expect(cart.status, await cart.clone().text()).toBe(200);

    await adminPool.query(
      'update app.product_lots set available_qty=10 where id=$1',
      [lotId],
    );

    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
    });
    await context.addCookies(
      cookies.map((entry) => {
        const equals = entry.indexOf('=');
        return {
          name: entry.slice(0, equals),
          value: entry.slice(equals + 1),
          url: api,
        };
      }),
    );
    const page = await context.newPage();
    await page.goto(`${vendor}/cart`);
    const adjust = page.getByRole('button', { name: 'Adjust to 10 KG' });
    await pwExpect(adjust).toBeVisible();
    await adjust.click();
    await pwExpect(adjust).toHaveCount(0);
    await page.goto(`${vendor}/checkout`);
    await pwExpect(page.getByText('Wholesale Goods Subtotal:')).toBeVisible({
      timeout: 20_000,
    });
    await pwExpect(page.getByText('₹1,250').first()).toBeVisible();
    const startPayment = page.getByRole('button', {
      name: /Simulate 20% Advance Payment/,
    });
    await pwExpect(startPayment).toBeDisabled();
    await page.getByLabel('Delivery address').fill('42 Test Warehouse Road');
    await page.getByLabel('Delivery city').fill('Pune');
    await startPayment.click();
    await pwExpect(page.getByRole('dialog')).toContainText(
      'Order Advance Settlement (Demo)',
    );
    await page
      .getByRole('button', { name: /Simulate Successful Advance/ })
      .click();
    await pwExpect(page).toHaveURL(/\/orders\/[0-9a-f-]{36}$/, {
      timeout: 20_000,
    });
    const orderId = page.url().split('/').at(-1)!;
    const order = await adminPool.query(
      'select buyer_business_id,status,goods_subtotal_minor,freight_total_minor from app.orders where id=$1',
      [orderId],
    );
    expect(order.rows[0]).toMatchObject({
      buyer_business_id: buyerId,
      status: 'CONFIRMED',
    });
    expect(Number(order.rows[0].goods_subtotal_minor)).toBe(125000);
    expect(Number(order.rows[0].freight_total_minor)).toBe(0);
    const advance = await adminPool.query(
      'select status, amount_minor from app.order_payment_records where order_id=$1 and purpose=$2',
      [orderId, 'ADVANCE'],
    );
    expect(advance.rows).toEqual([
      { status: 'SUCCEEDED_DEMO', amount_minor: '25000' },
    ]);
    const consignment = await adminPool.query(
      'select destination from app.consignments where order_id=$1',
      [orderId],
    );
    expect(consignment.rows[0].destination).toMatchObject({
      city: 'pune',
      address: '42 Test Warehouse Road',
    });
    await context.close();
  },
  90_000,
);
