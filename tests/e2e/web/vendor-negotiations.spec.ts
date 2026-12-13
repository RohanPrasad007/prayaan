import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const buyer = '550e8400-e29b-41d4-a716-446655440001';
const seller = '550e8400-e29b-41d4-a716-446655440002';
const offer = '550e8400-e29b-41d4-a716-446655440003';
const lots = [
  '550e8400-e29b-41d4-a716-446655440004',
  '550e8400-e29b-41d4-a716-446655440005',
];

// Controlled browser replies; real HTTP/runtime RLS is checked independently.
async function fixture(page: Page) {
  let failInbox = true;
  const writes: Record<string, unknown>[] = [];
  const items = [
    {
      lotId: lots[0],
      title: 'Grain',
      unitCode: 'KG',
      quantity: 2,
      unitPriceMinor: 125,
      lineTotalMinor: '250',
    },
    {
      lotId: lots[1],
      title: 'Oil',
      unitCode: 'LITRE',
      quantity: 3,
      unitPriceMinor: 200,
      lineTotalMinor: '600',
    },
  ];
  const row = {
    id: offer,
    lot_id: lots[0],
    buyer_business_id: buyer,
    seller_business_id: seller,
    buyer_business_name: 'Buyer fixture',
    seller_business_name: 'Seller fixture',
    status: 'OPEN',
    proposed_by_business_id: seller,
    version: 1,
    valid_until: '2027-01-01T00:00:00Z',
    items: items.map((i) => ({
      lot_id: i.lotId,
      lot_title: i.title,
      unit_code: i.unitCode,
    })),
    termsSnapshot: { items, totalMinor: '850' },
    versions: [],
  };
  await page.addInitScript(
    ({ buyer }) => {
      localStorage.setItem('vt_active_business_id', buyer);
      localStorage.setItem(
        'vt_vendor_workspace_preference_v1',
        JSON.stringify({ state: { activeWorkspace: 'BUYER' }, version: 0 }),
      );
    },
    { buyer },
  );
  await page.route('**/api/**', async (route) => {
    const req = route.request(),
      path = new URL(req.url()).pathname;
    const headers = {
      'access-control-allow-origin': 'http://127.0.0.1:3200',
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers': 'content-type,idempotency-key,x-vt-app',
      'access-control-allow-methods': 'GET,POST,OPTIONS',
      'cache-control': 'private, no-store',
    };
    const reply = (data: unknown, status = 200) =>
      route.fulfill({
        status,
        headers,
        contentType: 'application/json',
        body: JSON.stringify(data),
      });
    if (req.method() === 'OPTIONS')
      return route.fulfill({ status: 204, headers });
    if (path.endsWith('/get-session'))
      return reply({
        session: {
          id: 'fixture-session',
          userId: buyer,
          expiresAt: '2027-12-11T00:00:00Z',
          createdAt: '2026-12-11T00:00:00Z',
          updatedAt: '2026-12-11T00:00:00Z',
          token: 'fixture-only',
        },
        user: {
          id: buyer,
          email: 'negotiation@example.test',
          name: 'Negotiation browser fixture',
          emailVerified: true,
          createdAt: '2026-12-11T00:00:00Z',
          updatedAt: '2026-12-11T00:00:00Z',
        },
      });
    if (path === '/api/v1/app-context/vendor')
      return reply({
        data: {
          app: 'vendor',
          userId: buyer,
          displayName: 'Browser fixture',
          state: 'READY',
          context: {
            businessId: buyer,
            businessName: 'Buyer fixture',
            capabilities: ['BUYER'],
          },
          choices: [],
        },
      });
    if (path === '/api/v1/me')
      return reply({
        data: {
          userId: buyer,
          email: 'negotiation@example.test',
          profile: { display_name: 'Negotiation browser fixture' },
          businesses: [
            {
              id: buyer,
              name: 'Buyer fixture',
              kind: 'VENDOR',
              status: 'ACTIVE',
              role: 'OWNER',
              capabilities: ['BUYER'],
            },
          ],
        },
      });
    if (path === '/api/v1/offers/mine')
      return failInbox
        ? reply(
            {
              error: {
                code: 'FIXTURE_UNAVAILABLE',
                message: 'Controlled inbox unavailable',
              },
            },
            503,
          )
        : reply({ data: [row] });
    if (path === `/api/v1/offers/${offer}`) return reply({ data: row });
    if (path === `/api/v1/offers/${offer}/respond`) {
      writes.push(req.postDataJSON());
      return reply(
        {
          error: {
            code: 'OFFER_VERSION_CHANGED',
            message: 'Controlled server revision changed; review again',
          },
        },
        409,
      );
    }
    if (path === '/api/v1/realtime/token')
      return reply(
        {
          error: {
            code: 'FIXTURE_OFFLINE',
            message: 'Use polling for this test',
          },
        },
        503,
      );
    if (path === '/api/v1/orders/mine') return reply({ data: [] });
    if (req.method() !== 'GET')
      throw Error(`Unexpected browser write: ${path}`);
    return reply({ data: [] });
  });
  return {
    writes,
    recoverInbox: () => {
      failInbox = false;
    },
  };
}

test('trade inbox retries and the second-product counter preserves exact terms after server rejection', async ({
  page,
}) => {
  const state = await fixture(page);
  await page.goto('http://127.0.0.1:3200/negotiations');
  await expect(
    page.getByText('Could not load trade conversations.'),
  ).toBeVisible();
  expect(state.writes).toHaveLength(0);
  state.recoverInbox();
  await page.getByRole('button', { name: 'Retry conversations' }).click();
  await page
    .getByRole('button', { name: 'Counter Offer', exact: true })
    .click();
  const form = page.getByRole('form', { name: 'Counteroffer terms' });
  await form.getByLabel('Quantity · Oil (LITRE)').fill('4');
  await form.getByRole('button', { name: 'Send Counter Terms' }).click();
  await expect(form.getByRole('alert')).toContainText(
    'Controlled server revision changed',
  );
  await expect(form.getByLabel('Quantity · Oil (LITRE)')).toHaveValue('4');
  expect(state.writes).toHaveLength(1);
  expect(state.writes[0]).toMatchObject({
    businessId: buyer,
    expectedVersion: 1,
    responseType: 'COUNTEROFFER',
    items: [
      { lotId: lots[0], quantity: 2, unitPriceMinor: 125 },
      { lotId: lots[1], quantity: 4, unitPriceMinor: 200 },
    ],
  });
  await page.setViewportSize({ width: 390, height: 844 });
  const scan = await new AxeBuilder({ page })
    .include('[role="dialog"]')
    .analyze();
  expect(
    scan.violations.filter((v) =>
      ['serious', 'critical'].includes(v.impact ?? ''),
    ),
  ).toEqual([]);
});
