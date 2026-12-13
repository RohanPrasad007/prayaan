import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
const user = '550e8400-e29b-41d4-a716-446655440051';
const buyer = '550e8400-e29b-41d4-a716-446655440052';
const seller = '550e8400-e29b-41d4-a716-446655440053';
const rfqId = '550e8400-e29b-41d4-a716-446655440054';
const rice = '550e8400-e29b-41d4-a716-446655440055';
const oil = '550e8400-e29b-41d4-a716-446655440056';
const bidId = '550e8400-e29b-41d4-a716-446655440057';
async function fixture(page: Page, role: 'BUYER' | 'SELLER') {
  const businessId = role === 'BUYER' ? buyer : seller;
  let awarded = false,
    fail = role === 'SELLER',
    submitted = role === 'BUYER';
  const posts: { path: string; body: any; key?: string }[] = [];
  await page.route('**/api/**', async (route) => {
    const request = route.request(),
      path = new URL(request.url()).pathname;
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
    if (request.method() === 'OPTIONS')
      return route.fulfill({ status: 204, headers });
    if (path.endsWith('/get-session'))
      return reply({
        session: {
          id: 'controlled-rfq',
          userId: user,
          token: 'controlled-only',
          expiresAt: '2099-01-01T00:00:00Z',
          createdAt: '2026-12-12T00:00:00Z',
          updatedAt: '2026-12-12T00:00:00Z',
        },
        user: {
          id: user,
          name: 'RFQ operator',
          email: 'rfq@example.test',
          emailVerified: true,
          createdAt: '2026-12-12T00:00:00Z',
          updatedAt: '2026-12-12T00:00:00Z',
        },
      });
    if (path === '/api/v1/me')
      return reply({
        data: {
          userId: user,
          email: 'rfq@example.test',
          profile: { display_name: 'RFQ operator' },
          businesses: [
            {
              id: businessId,
              name: `${role} fixture`,
              kind: 'VENDOR',
              status: 'ACTIVE',
              role: 'OWNER',
              capabilities: [role],
            },
          ],
        },
      });
    if (path === '/api/v1/app-context/vendor')
      return reply({
        data: {
          app: 'vendor',
          userId: user,
          displayName: 'RFQ operator',
          state: 'READY',
          context: {
            businessId,
            businessName: `${role} fixture`,
            capabilities: [role],
          },
          choices: [],
        },
      });
    if (request.method() === 'POST') {
      const body = request.postDataJSON();
      posts.push({ path, body, key: request.headers()['idempotency-key'] });
      expect(request.headers()['x-vt-app']).toBe('vendor');
      if (path.endsWith('/bids')) {
        expect(body.sellerBusinessId).toBe(seller);
        expect(body.items).toEqual([
          { rfqItemId: rice, quantity: 2.5, unitPriceMinor: 101 },
          { rfqItemId: oil, quantity: 3, unitPriceMinor: 10 },
        ]);
        if (fail) {
          fail = false;
          return reply(
            {
              error: {
                code: 'CONTROLLED_REJECTION',
                message: 'Review changed request and retry',
              },
            },
            409,
          );
        }
        submitted = true;
        return reply({ data: { id: bidId } }, 201);
      }
      if (path.endsWith('/award')) {
        expect(body).toEqual({ bidId });
        awarded = true;
        return reply({ data: { id: rfqId, status: 'AWARDED' } });
      }
      throw Error(`Unexpected RFQ mutation ${path}`);
    }
    if (path === `/api/v1/rfqs/${rfqId}`)
      return reply({
        data: {
          id: rfqId,
          buyer_business_id: buyer,
          status: awarded ? 'AWARDED' : 'OPEN',
          awarded_bid_id: awarded ? bidId : null,
          response_due_at: '2099-01-01T00:00:00Z',
          created_at: '2026-12-12T00:00:00Z',
          items: [
            {
              id: rice,
              title: 'Rice',
              quantity: '2.5',
              unit_code: 'KG',
              specifications: { deliveryDestination: 'Pune' },
            },
            {
              id: oil,
              title: 'Oil',
              quantity: '3',
              unit_code: 'LITRE',
              specifications: {},
            },
          ],
        },
      });
    if (path === `/api/v1/rfqs/${rfqId}/bids`)
      return reply({
        data: submitted
          ? [
              {
                id: bidId,
                seller_business_id: seller,
                seller_business_name: 'Supplier fixture',
                status: awarded ? 'ACCEPTED' : 'SUBMITTED',
                valid_until: '2099-01-01T00:00:00Z',
                created_at: '2026-12-12T00:00:00Z',
                total_minor: '283',
                items: [
                  {
                    rfq_item_id: rice,
                    quantity: '2.5',
                    unit_price_minor: '101',
                    line_total_minor: '253',
                  },
                  {
                    rfq_item_id: oil,
                    quantity: '3',
                    unit_price_minor: '10',
                    line_total_minor: '30',
                  },
                ],
              },
            ]
          : [],
      });
    return reply({ data: [] });
  });
  return posts;
}
test('seller quotes every mixed-unit item on mobile, recovers a rejection and submits exact paise once confirmed', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const posts = await fixture(page, 'SELLER');
  await page.goto(`http://127.0.0.1:3200/rfqs/${rfqId}`);
  await expect(
    page.getByRole('region', { name: 'All requested RFQ items' }),
  ).toContainText('Rice');
  await expect(
    page.getByRole('region', { name: 'All requested RFQ items' }),
  ).toContainText('Oil');
  await page.getByRole('button', { name: 'Submit Supplier Quote' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Offered Price (₹ / KG) · Rice').fill('1.01');
  await dialog.getByLabel('Offered Price (₹ / LITRE) · Oil').fill('0.10');
  await expect(
    dialog.getByText('Calculated Commercial Total: ₹2.83'),
  ).toBeVisible();
  await dialog
    .getByRole('button', { name: 'Submit Commercial Quotation' })
    .click();
  await expect(dialog.getByRole('alert')).toContainText(
    'Review changed request',
  );
  expect(posts).toHaveLength(1);
  const accessibility = await new AxeBuilder({ page })
    .include('[role="dialog"]')
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze();
  expect(accessibility.violations).toEqual([]);
  await dialog
    .getByRole('button', { name: 'Submit Commercial Quotation' })
    .click();
  await expect(
    dialog.getByText(/All 2 item lines were confirmed/),
  ).toContainText('All 2 item lines were confirmed');
  expect(posts).toHaveLength(2);
  expect(posts[0].key).toBe(posts[1].key);
  expect(posts[0].body.validUntil).toBe(posts[1].body.validUntil);
  await dialog.getByRole('button', { name: 'Close quotation' }).click();
  await expect(page.getByText('Commercial total: ₹2.83')).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test('buyer compares every requested line and awards the complete quote without seller-only controls', async ({
  page,
}) => {
  const posts = await fixture(page, 'BUYER');
  await page.goto(`http://127.0.0.1:3200/rfqs/${rfqId}`);
  await expect(page.getByText('Commercial total: ₹2.83')).toBeVisible();
  await expect(page.getByText('2.5 / 2.5 KG')).toBeVisible();
  await expect(page.getByText('3 / 3 LITRE')).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Submit Supplier Quote' }),
  ).toHaveCount(0);
  await page.getByRole('button', { name: 'Accept Quote', exact: true }).click();
  await expect(page.getByText('Awarded quotation')).toBeVisible();
  await expect(
    page.getByText(
      'Generic request: no listing-linked order conversion is available.',
    ),
  ).toBeVisible();
  expect(posts).toHaveLength(1);
  expect(posts[0].path).toContain('/award');
});
