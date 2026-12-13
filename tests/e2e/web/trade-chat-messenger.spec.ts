import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
const buyer = '550e8400-e29b-41d4-a716-446655440001',
  seller = '550e8400-e29b-41d4-a716-446655440002',
  offer = '550e8400-e29b-41d4-a716-446655440003';
const lotIds = [
  '550e8400-e29b-41d4-a716-446655440004',
  '550e8400-e29b-41d4-a716-446655440005',
];
function state() {
  const items = [
    {
      lotId: lotIds[0],
      title: 'Grain',
      unitCode: 'KG',
      quantity: 2,
      unitPriceMinor: 125,
      lineTotalMinor: '250',
    },
    {
      lotId: lotIds[1],
      title: 'Oil',
      unitCode: 'LITRE',
      quantity: 3,
      unitPriceMinor: 200,
      lineTotalMinor: '600',
    },
  ];
  return {
    writes: [] as Record<string, unknown>[],
    row: {
      id: offer,
      lot_id: lotIds[0],
      buyer_business_id: buyer,
      seller_business_id: seller,
      buyer_business_name: 'Buyer cooperative',
      seller_business_name: 'Seller warehouse',
      status: 'OPEN',
      proposed_by_business_id: seller,
      version: 1,
      valid_until: '2027-01-01T00:00:00Z',
      created_at: '2026-12-11T10:00:00Z',
      updated_at: '2026-12-11T10:00:00Z',
      items: items.map((i) => ({
        lot_id: i.lotId,
        lot_title: i.title,
        unit_code: i.unitCode,
      })),
      termsSnapshot: { items, totalMinor: '850' },
      accepted_version_id: null as string | null,
      termsVersionId: 'version-1',
      versions: [] as Record<string, unknown>[],
      messages: Array.from({ length: 55 }, (_, i) => ({
        id: `message-${i}`,
        sender_business_id: i % 2 ? buyer : seller,
        message:
          `Message ${i}: Confirm the loading gate and packing details. ` +
          'A long discussion remains readable. '.repeat(3),
        created_at: '2026-12-11T10:00:00Z',
      })),
      orderId: undefined as string | undefined,
    },
  };
}
async function fixture(
  page: Page,
  shared: ReturnType<typeof state>,
  actor = buyer,
) {
  await page.route('**/api/**', async (route) => {
    const request = route.request(),
      path = new URL(request.url()).pathname;
    const reply = (data: unknown, status = 200) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        headers: {
          'access-control-allow-origin': 'http://127.0.0.1:3200',
          'access-control-allow-credentials': 'true',
          'access-control-allow-headers':
            'content-type,idempotency-key,x-vt-app',
          'access-control-allow-methods': 'GET,POST,OPTIONS',
          'cache-control': 'private, no-store',
        },
        body: JSON.stringify(data),
      });
    if (request.method() === 'OPTIONS')
      return route.fulfill({
        status: 204,
        headers: {
          'access-control-allow-origin': 'http://127.0.0.1:3200',
          'access-control-allow-credentials': 'true',
          'access-control-allow-headers':
            'content-type,idempotency-key,x-vt-app',
          'access-control-allow-methods': 'GET,POST,OPTIONS',
        },
      });
    if (path.endsWith('/get-session'))
      return reply({
        session: {
          id: `session-${actor}`,
          userId: actor,
          token: 'controlled-only',
          createdAt: '2026-12-11T00:00:00Z',
          updatedAt: '2026-12-11T00:00:00Z',
          expiresAt: '2027-12-11T00:00:00Z',
        },
        user: {
          id: actor,
          name: 'Controlled operator',
          email: 'chat@example.test',
          emailVerified: true,
          createdAt: '2026-12-11T00:00:00Z',
          updatedAt: '2026-12-11T00:00:00Z',
        },
      });
    const name = actor === buyer ? 'Buyer cooperative' : 'Seller warehouse',
      cap = actor === buyer ? 'BUYER' : 'SELLER';
    if (path === '/api/v1/me')
      return reply({
        data: {
          userId: actor,
          email: 'chat@example.test',
          phoneNumber: null,
          profile: { display_name: 'Controlled operator', status: 'ACTIVE' },
          businesses: [
            {
              id: actor,
              name,
              kind: 'VENDOR',
              status: 'ACTIVE',
              role: 'OWNER',
              capabilities: [cap],
            },
          ],
        },
      });
    if (path === '/api/v1/app-context/vendor')
      return reply({
        data: {
          app: 'vendor',
          userId: actor,
          displayName: 'Controlled operator',
          state: 'READY',
          context: {
            businessId: actor,
            businessName: name,
            capabilities: [cap],
          },
          choices: [],
        },
      });
    if (path === '/api/v1/offers/mine') return reply({ data: [shared.row] });
    if (path === `/api/v1/offers/${offer}`) return reply({ data: shared.row });
    if (path === `/api/v1/offers/${offer}/messages`) {
      const body = request.postDataJSON();
      expect(body.businessId).toBe(actor);
      expect(request.headers()['idempotency-key']).toBeTruthy();
      shared.writes.push(body);
      const message = {
        id: `message-${shared.row.messages.length}`,
        sender_business_id: actor,
        message: body.message,
        created_at: '2026-12-11T12:00:00Z',
      };
      shared.row.messages.push(message);
      return reply({ data: message }, 201);
    }
    if (path === `/api/v1/offers/${offer}/respond`) {
      const body = request.postDataJSON();
      expect(body.businessId).toBe(actor);
      expect(body.expectedVersion).toBe(shared.row.version);
      expect(request.headers()['idempotency-key']).toBeTruthy();
      shared.writes.push(body);
      if (body.responseType === 'COUNTEROFFER') {
        shared.row.version++;
        shared.row.proposed_by_business_id = actor;
        shared.row.status = 'COUNTERED';
        shared.row.termsVersionId = `version-${shared.row.version}`;
        shared.row.termsSnapshot.items = body.items.map(
          (item: {
            lotId: string;
            quantity: number;
            unitPriceMinor: number;
          }) => ({
            ...shared.row.termsSnapshot.items.find(
              (i) => i.lotId === item.lotId,
            )!,
            ...item,
            lineTotalMinor: String(
              Math.round(item.quantity * item.unitPriceMinor),
            ),
          }),
        );
        shared.row.termsSnapshot.totalMinor = String(
          shared.row.termsSnapshot.items.reduce(
            (sum, item) => sum + Number(item.lineTotalMinor),
            0,
          ),
        );
      } else if (body.responseType === 'ACCEPT') {
        shared.row.status = 'ACCEPTED';
        shared.row.accepted_version_id = shared.row.termsVersionId;
      } else if (body.responseType === 'REJECT') shared.row.status = 'REJECTED';
      return reply({ data: { saved: true } });
    }
    if (path === '/api/v1/realtime/token')
      return reply(
        {
          error: {
            code: 'CONTROLLED_OFFLINE',
            message: 'Controlled polling fallback',
          },
        },
        503,
      );
    if (request.method() !== 'GET') throw Error(`Unexpected mutation ${path}`);
    return reply({ data: [] });
  });
  await page.goto('http://127.0.0.1:3200/negotiations');
}

test('desktop independently scrolls messages with a visible composer, quiet secondary panels and no history jump', async ({
  page,
}) => {
  const shared = state();
  await fixture(page, shared);
  const log = page.getByRole('log', { name: 'Trade messages' }),
    composer = page.getByRole('form', { name: 'Message composer' });
  await expect(log).toBeVisible();
  await expect(composer).toBeInViewport();
  const before = await composer.boundingBox();
  expect(before!.y + before!.height).toBeLessThanOrEqual(800);
  await expect(page.getByText('Mandi price reference · optional')).toHaveCount(
    0,
  );
  await log.evaluate((element) => {
    element.scrollTop = 100;
    element.dispatchEvent(new Event('scroll'));
  });
  shared.row.messages.push({
    id: 'incoming-new',
    sender_business_id: seller,
    message: 'Latest seller gate update',
    created_at: '2026-12-11T12:01:00Z',
  });
  await page.getByRole('button', { name: 'Refresh conversation' }).click();
  await expect(
    page.getByRole('button', { name: 'New messages · Jump to latest' }),
  ).toBeVisible();
  expect(await log.evaluate((element) => element.scrollTop)).toBeLessThan(150);
  await page
    .getByRole('button', { name: 'New messages · Jump to latest' })
    .click();
  await expect(page.getByText('Latest seller gate update')).toBeInViewport();
  await expect(composer).toBeInViewport();
  await page.getByRole('button', { name: 'Trade details' }).click();
  await expect(
    page.getByText('Mandi price reference · optional'),
  ).toBeVisible();
  expect(
    (await new AxeBuilder({ page }).include('[role="dialog"]').analyze())
      .violations,
  ).toEqual([]);
  await page.keyboard.press('Escape');
  await page.screenshot({
    path: 'tests/e2e/web/test-results/trade-chat-desktop.png',
  });
});

test('mobile list/detail navigation keeps the composer above navigation and survives a reduced keyboard viewport', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await fixture(page, state());
  await expect(
    page.getByRole('region', { name: 'Conversation list' }),
  ).toBeVisible();
  await page.getByRole('button', { name: /Seller warehouse/ }).click();
  const text = page.getByLabel('Message', { exact: true });
  await text.fill('Keep this mobile draft');
  await page.evaluate(() => {
    window.dispatchEvent(new Event('focus'));
    document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
  });
  await expect(text).toHaveValue('Keep this mobile draft');
  await expect(
    page.getByRole('region', { name: 'Conversation list' }),
  ).toBeHidden();
  const composer = page.getByRole('form', { name: 'Message composer' });
  const nav = await page
    .getByRole('navigation', { name: 'Mobile Navigation', exact: true })
    .boundingBox();
  const box = await composer.boundingBox();
  expect(box!.y + box!.height).toBeLessThanOrEqual(nav!.y);
  await page.getByRole('button', { name: '← Conversations' }).click();
  await expect(
    page.getByRole('region', { name: 'Conversation list' }),
  ).toBeVisible();
  await page.getByRole('button', { name: /Seller warehouse/ }).click();
  await expect(text).toHaveValue('Keep this mobile draft');
  await page.setViewportSize({ width: 390, height: 500 });
  await expect(composer).toBeInViewport();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: 'tests/e2e/web/test-results/trade-chat-mobile-keyboard.png',
  });
});

test('controlled Buyer and Seller exchange messages and retain exact mixed-unit accepted terms with revision guards', async ({
  page,
  browser,
}) => {
  const shared = state();
  shared.row.messages = [];
  await fixture(page, shared);
  const sellerContext = await browser.newContext();
  const sellerPage = await sellerContext.newPage();
  await fixture(sellerPage, shared, seller);
  try {
    await page
      .getByLabel('Message', { exact: true })
      .fill('Buyer confirms two products');
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.getByText('Buyer confirms two products')).toBeVisible();
    await sellerPage
      .getByRole('button', { name: 'Refresh conversation' })
      .click();
    await expect(
      sellerPage.getByText('Buyer confirms two products'),
    ).toBeVisible();
    await sellerPage
      .getByLabel('Message', { exact: true })
      .fill('Seller confirms dispatch gate');
    await sellerPage.getByRole('button', { name: 'Send message' }).click();
    await page.getByRole('button', { name: 'Refresh conversation' }).click();
    await expect(page.getByText('Seller confirms dispatch gate')).toBeVisible();
    await page
      .getByRole('button', { name: 'Counter Offer', exact: true })
      .click();
    const form = page.getByRole('form', { name: 'Counteroffer terms' });
    await form.getByLabel('Quantity · Oil (LITRE)').fill('4');
    await form.getByRole('button', { name: 'Send Counter Terms' }).click();
    await expect(form).toHaveCount(0);
    expect(shared.row.termsSnapshot.totalMinor).toBe('1050');
    expect(shared.row.termsSnapshot.items[0].unitCode).toBe('KG');
    expect(shared.row.termsSnapshot.items[1].unitCode).toBe('LITRE');
    await sellerPage
      .getByRole('button', { name: 'Refresh conversation' })
      .click();
    await sellerPage
      .getByRole('button', { name: 'Accept & Lock Deal', exact: true })
      .click();
    shared.row.version++;
    shared.row.termsVersionId = `version-${shared.row.version}`;
    await sellerPage.bringToFront();
    await sellerPage.evaluate(() => {
      window.dispatchEvent(new Event('focus'));
      document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
    });
    const confirmation = sellerPage.getByRole('dialog');
    await expect(confirmation.getByText(/Terms changed/)).toBeVisible();
    await expect(
      confirmation.getByRole('button', {
        name: 'Accept & Lock Deal',
        exact: true,
      }),
    ).toBeDisabled();
    await sellerPage.keyboard.press('Escape');
    await sellerPage
      .getByRole('button', { name: 'Accept & Lock Deal', exact: true })
      .click();
    await sellerPage
      .getByRole('dialog')
      .getByRole('button', { name: 'Accept & Lock Deal', exact: true })
      .click();
    await expect(
      sellerPage.getByText('Terms Locked', { exact: true }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Refresh conversation' }).click();
    await expect(page.getByText('Terms Locked', { exact: true })).toBeVisible();
    await expect(
      page.getByRole('region', { name: 'Accepted commercial terms' }),
    ).toContainText('₹10.50');
    shared.row.orderId = '550e8400-e29b-41d4-a716-446655440099';
    await page.getByRole('button', { name: 'Refresh conversation' }).click();
    await expect(
      page.getByRole('button', { name: 'View existing order' }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: /Proceed to Freight/ }),
    ).toHaveCount(0);
    expect(
      shared.writes.filter((w) => w.responseType === 'ACCEPT'),
    ).toHaveLength(1);
    expect(
      shared.writes.filter(
        (w) => typeof w.message === 'string' && !w.responseType,
      ),
    ).toHaveLength(2);
  } finally {
    await sellerContext.close();
  }
});

test('a maximum-size twenty-product confirmation stays scrollable and its final action remains reachable', async ({
  page,
}) => {
  const shared = state();
  for (let index = 2; index < 20; index++)
    shared.row.termsSnapshot.items.push({
      lotId: `550e8400-e29b-41d4-a716-${String(446655440020 + index)}`,
      title: `Additional product ${index + 1}`,
      unitCode: 'KG',
      quantity: 1,
      unitPriceMinor: 101,
      lineTotalMinor: '101',
    });
  shared.row.items = shared.row.termsSnapshot.items.map((item) => ({
    lot_id: item.lotId,
    lot_title: item.title,
    unit_code: item.unitCode,
  }));
  shared.row.termsSnapshot.totalMinor = String(
    shared.row.termsSnapshot.items.reduce(
      (sum, item) => sum + Number(item.lineTotalMinor),
      0,
    ),
  );
  await fixture(page, shared);
  await page
    .getByRole('button', { name: 'Accept & Lock Deal', exact: true })
    .click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Additional product 20');
  const box = await dialog.boundingBox();
  expect(box!.height).toBeLessThanOrEqual(800 * 0.85 + 1);
  await dialog.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  await expect(
    dialog.getByRole('button', { name: 'Accept & Lock Deal', exact: true }),
  ).toBeInViewport();
});
