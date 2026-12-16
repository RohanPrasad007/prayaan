import { expect, test } from '@playwright/test';

test('connected catalogue shows API failure and recovers on retry at mobile width', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let fail = true;
  await page.route('http://127.0.0.1:4100/api/v1/lots**', async (route) => {
    await route.fulfill({
      status: fail ? 503 : 200,
      contentType: 'application/json',
      headers: {
        'access-control-allow-origin': 'http://127.0.0.1:3200',
        'access-control-allow-credentials': 'true',
        'access-control-allow-headers': 'content-type,x-vt-app,x-vt-language',
        'access-control-allow-methods': 'GET,OPTIONS',
      },
      body: JSON.stringify(
        fail
          ? {
              error: {
                code: 'UNAVAILABLE',
                message: 'Catalogue service unavailable',
              },
            }
          : { data: [] },
      ),
    });
  });
  await page.route(
    'http://127.0.0.1:4100/api/v1/reference/**',
    async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: {
          'access-control-allow-origin': 'http://127.0.0.1:3200',
          'access-control-allow-credentials': 'true',
          'access-control-allow-headers': 'content-type,x-vt-app,x-vt-language',
          'access-control-allow-methods': 'GET,OPTIONS',
        },
        body: JSON.stringify({ data: [] }),
      });
    },
  );

  await page.goto('http://127.0.0.1:3200/catalogue');
  await expect(page.getByText('Could not refresh listings')).toBeVisible();
  await expect(page.getByText('Catalogue service unavailable')).toBeVisible();
  fail = false;
  await page.getByRole('button', { name: 'Try Again' }).click();
  await expect(page.getByText('No listings are available yet')).toBeVisible();
  await expect(page.getByText('Could not refresh listings')).toBeHidden();
  await expect(page.locator('body')).not.toContainText(
    'Verified Wholesale Seller',
  );
});

test('connected catalogue searches API results without inventing seller details', async ({
  page,
}) => {
  const headers = {
    'access-control-allow-origin': 'http://127.0.0.1:3200',
    'access-control-allow-credentials': 'true',
    'access-control-allow-headers': 'content-type,x-vt-app,x-vt-language',
    'access-control-allow-methods': 'GET,OPTIONS',
  };
  const lot = {
    id: '550e8400-e29b-41d4-a716-446655440011',
    seller_business_id: '550e8400-e29b-41d4-a716-446655440012',
    seller_name: null,
    title: 'Test Wheat Lot',
    unit_code: 'KG',
    asking_price_minor: 12500,
    available_qty: '100',
    minimum_order_qty: '10',
    status: 'PUBLISHED',
    origin_location: null,
    description: '',
    created_at: '2026-12-01T00:00:00Z',
  };
  await page.route('http://127.0.0.1:4100/api/v1/lots**', async (route) => {
    const query = new URL(route.request().url()).searchParams.get('q');
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers,
      body: JSON.stringify({
        data: !query || /wheat/i.test(query) ? [lot] : [],
      }),
    });
  });
  await page.route(
    'http://127.0.0.1:4100/api/v1/reference/**',
    async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers,
        body: JSON.stringify({ data: [] }),
      });
    },
  );

  await page.goto('http://127.0.0.1:3200/catalogue');
  await expect(
    page.getByRole('link', { name: 'Test Wheat Lot' }),
  ).toBeVisible();
  await expect(page.getByText('Seller name not provided')).toBeVisible();
  await expect(page.getByText('Origin not provided').first()).toBeVisible();

  await page.getByRole('searchbox', { name: 'Search products' }).fill('Rice');
  await expect(page.getByText('No listings found for "Rice"')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Test Wheat Lot' })).toBeHidden();
});
