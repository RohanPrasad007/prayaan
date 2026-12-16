import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const seller = '550e8400-e29b-41d4-a716-446655440001';
const rows = readFileSync('data/reference/vt-catalogue.tsv', 'utf8')
  .trim()
  .split(/\r?\n/)
  .slice(1)
  .map((line) => {
    const [category, subcategory, name] = line.split('\t');
    return { category, subcategory, name };
  })
  .filter((row) => row.category !== 'Business services (non-physical)');
const categories = [...new Set(rows.map((row) => row.category))];
const reference = rows.map((row, index) => ({
  id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
  name: row.name,
  category_id: `00000000-0000-4000-9000-${String(categories.indexOf(row.category) + 1).padStart(12, '0')}`,
  category_name: row.category,
  subcategory_name: row.subcategory,
  item_kind: 'GOODS',
  specification_schema: { subcategory: row.subcategory, itemKind: 'GOODS' },
}));
async function fixture(page: Page) {
  let fail = false;
  const queries: Record<string, string>[] = [],
    writes: any[] = [];
  await page.addInitScript(
    ({ seller }) => {
      localStorage.setItem('vt_active_business_id', seller);
      localStorage.setItem(
        'vt_vendor_workspace_preference_v1',
        JSON.stringify({ state: { activeWorkspace: 'SELLER' }, version: 0 }),
      );
    },
    { seller },
  );
  await page.route('**/api/**', async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      path = url.pathname;
    const headers = {
      'access-control-allow-origin': 'http://127.0.0.1:3200',
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers': 'content-type,idempotency-key,x-vt-app',
      'access-control-allow-methods': 'GET,POST,OPTIONS',
      'cache-control': 'private, no-store',
    };
    const reply = (value: unknown, status = 200) =>
      route.fulfill({
        status,
        headers,
        contentType: 'application/json',
        body: JSON.stringify(value),
      });
    if (req.method() === 'OPTIONS')
      return route.fulfill({ status: 204, headers });
    if (path.endsWith('/get-session'))
      return reply({
        session: {
          id: 'fixture-session',
          userId: seller,
          token: 'fixture-only',
          expiresAt: '2027-12-11T00:00:00Z',
          createdAt: '2026-12-11T00:00:00Z',
          updatedAt: '2026-12-11T00:00:00Z',
        },
        user: {
          id: seller,
          email: 'taxonomy@example.test',
          emailVerified: true,
          name: 'Taxonomy fixture',
          createdAt: '2026-12-11T00:00:00Z',
          updatedAt: '2026-12-11T00:00:00Z',
        },
      });
    if (path === '/api/v1/app-context/vendor')
      return reply({
        data: {
          app: 'vendor',
          userId: seller,
          state: 'READY',
          displayName: 'Taxonomy fixture',
          context: {
            businessId: seller,
            businessName: 'Taxonomy fixture',
            capabilities: ['SELLER', 'BUYER'],
          },
          choices: [],
        },
      });
    if (path === '/api/v1/me')
      return reply({
        data: {
          userId: seller,
          email: 'taxonomy@example.test',
          profile: { display_name: 'Taxonomy fixture' },
          businesses: [
            {
              id: seller,
              name: 'Taxonomy fixture',
              kind: 'VENDOR',
              status: 'ACTIVE',
              role: 'OWNER',
              capabilities: ['SELLER', 'BUYER'],
            },
          ],
        },
      });
    if (path.endsWith('/subscriptions/current'))
      return reply({
        data: {
          hasActiveSubscription: true,
          planId: 'BUSINESS_MONTHLY_DEMO',
          status: 'ACTIVE',
          startsAt: '2026-12-11T00:00:00Z',
          endsAt: '2027-12-11T00:00:00Z',
        },
      });
    if (path.endsWith('/reference/commodities'))
      return fail
        ? reply(
            {
              error: {
                code: 'UNAVAILABLE',
                message: 'Reference temporarily unavailable',
              },
            },
            503,
          )
        : reply({ data: reference });
    if (path === `/api/v1/businesses/${seller}/locations`)
      return reply({
        data: [
          {
            id: '550e8400-e29b-41d4-a716-446655440080',
            business_id: seller,
            kind: 'PICKUP_GATE',
            current_version: 1,
            confirmation_status: 'USER_CONFIRMED',
            label: 'Warehouse gate',
            city: 'Delhi',
            address_line: 'QA Warehouse, Delhi',
            latitude: 28.6,
            longitude: 77.2,
          },
        ],
      });
    if (path === '/api/v1/packing/profiles')
      return reply({
        data: [
          {
            id: '550e8400-e29b-41d4-a716-446655440003',
            seller_business_id: seller,
            sale_unit_code: 'KG',
            name: 'Measured bag',
            current_version: 1,
            units_per_pack: '50',
          },
        ],
      });
    if (path === '/api/v1/lots' && req.method() === 'POST') {
      writes.push(req.postDataJSON());
      return reply(
        {
          error: {
            code: 'CONTROLLED_CAPTURE',
            message: 'Controlled payload capture; no listing created',
          },
        },
        409,
      );
    }
    if (path === '/api/v1/lots')
      queries.push(Object.fromEntries(url.searchParams));
    return reply({ data: [] });
  });
  return {
    queries,
    writes,
    fail: (value: boolean) => {
      fail = value;
    },
  };
}
async function choose(page: Page, name: string, value: string) {
  const input = page.getByRole('combobox', { name });
  await input.click();
  await expect(page.getByRole('listbox', { name, exact: true })).toBeVisible();
  await input.fill(value);
  await expect(
    page
      .getByRole('listbox', { name, exact: true })
      .getByRole('option', { name: value, exact: true }),
  ).toBeVisible();
  await input.press('Enter');
  await expect(input).toHaveValue(value);
}

for (const mobile of [false, true])
  test(`complete goods catalogue filters cascade, search and clear correctly on ${mobile ? 'mobile' : 'desktop'}`, async ({
    page,
  }) => {
    const state = await fixture(page);
    if (mobile) await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('http://127.0.0.1:3200/catalogue', {
      waitUntil: 'domcontentloaded',
    });
    if (mobile)
      await page.getByRole('button', { name: 'Filters', exact: true }).click();
    const scope = mobile
      ? page.getByRole('dialog')
      : page
          .locator('aside')
          .filter({ has: page.getByLabel('Search categories') });
    await expect(
      scope.getByRole('group', { name: 'Category' }).getByRole('button'),
    ).toHaveCount(37);
    await scope.getByLabel('Search categories').fill('agricultural');
    await scope
      .getByRole('button', { name: 'Agricultural supplies', exact: true })
      .click();
    await scope.getByLabel('Search subcategories').fill('AQUACULTURE');
    await scope
      .getByRole('button', { name: 'Aquaculture', exact: true })
      .click();
    await scope.getByLabel('Search product types').fill('fish feed');
    await scope.getByRole('button', { name: 'Fish feed', exact: true }).click();
    await expect
      .poll(() => state.queries.at(-1))
      .toMatchObject({
        subcategoryName: 'Aquaculture',
        commodityName: 'Fish feed',
        categoryId: reference.find(
          (r) =>
            r.name === 'Fish feed' &&
            r.category_name === 'Agricultural supplies' &&
            r.subcategory_name === 'Aquaculture',
        )!.category_id,
      });
    if (mobile)
      await scope.getByRole('button', { name: 'View Results' }).click();
    await page
      .getByRole('button', { name: 'Remove filter Category', exact: true })
      .click();
    await expect(
      page.getByRole('button', { name: 'Remove filter Subcategory' }),
    ).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: 'Remove filter Commodity' }),
    ).toHaveCount(0);
    await page.getByPlaceholder(/Search products/).fill('after taxonomy reset');
    await expect
      .poll(() => state.queries.at(-1)?.q)
      .toBe('after taxonomy reset');
    expect(state.queries.at(-1)).not.toHaveProperty('categoryId');
    expect(state.queries.at(-1)).not.toHaveProperty('subcategoryName');
    expect(state.queries.at(-1)).not.toHaveProperty('commodityName');
    expect(state.writes).toHaveLength(0);
  });

test('listing uses full source, keyboard search, Escape, parent reset, custom fallback and real payload wiring', async ({
  page,
}) => {
  const state = await fixture(page);
  await page.goto('http://127.0.0.1:3200/listings', {
    waitUntil: 'domcontentloaded',
  });
  await page
    .locator('header')
    .filter({
      has: page.getByRole('heading', { name: 'My listings', exact: true }),
    })
    .getByRole('button', { name: 'Add listing', exact: true })
    .click();
  const category = page.getByRole('combobox', { name: 'Select category' });
  await category.click();
  await expect(
    page.getByRole('listbox', { name: 'Select category' }).getByRole('option'),
  ).toHaveCount(37);
  await category.press('End');
  await category.press('Enter');
  await expect(category).toHaveValue('Other');
  await choose(page, 'Select category', 'Agricultural supplies');
  await choose(page, 'Select subcategory', 'Aquaculture');
  await choose(page, 'Select product type', 'Fish feed');
  await category.click();
  await category.fill('unmatched search');
  await category.press('Escape');
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(category).toHaveValue('Agricultural supplies');
  await choose(page, 'Select category', 'Other');
  await expect(
    page.getByRole('combobox', { name: 'Select subcategory' }),
  ).toHaveValue('');
  await page
    .getByLabel('Custom category', { exact: true })
    .fill('Special goods');
  await choose(page, 'Select subcategory', 'Other');
  await page
    .getByLabel('Custom subcategory', { exact: true })
    .fill('Custom batch');
  await choose(page, 'Select product type', 'Other');
  await page
    .getByLabel('Custom product type', { exact: true })
    .fill('Custom part');
  await page
    .getByLabel('Listing Title', { exact: true })
    .fill('Controlled custom goods');
  await page.getByRole('button', { name: 'Continue to Price & stock' }).click();
  await choose(page, 'Select unit', 'Kilogram');
  for (const [label, value] of [
    ['Available stock (KG)', '100'],
    ['Minimum order (KG)', '1'],
    ['Asking price (₹ per KG)', '50'],
  ])
    await page.getByLabel(label, { exact: true }).fill(value);
  await page.getByRole('button', { name: 'Continue to Packing' }).click();
  await page.getByLabel(/Measured bag · version 1/).check();
  await page.getByRole('button', { name: 'Continue to Pickup' }).click();
  await page
    .getByLabel('Saved Gates / Warehouses')
    .selectOption('550e8400-e29b-41d4-a716-446655440080');
  await page.getByRole('button', { name: 'Continue to Review' }).click();
  expect(state.writes).toHaveLength(0);
  await page.getByRole('button', { name: 'Publish to Marketplace' }).click();
  await expect(
    page.getByText('Controlled payload capture; no listing created'),
  ).toBeVisible();
  expect(state.writes).toHaveLength(1);
  expect(state.writes[0]).toMatchObject({
    customCategoryName: 'Special goods',
    subcategoryName: 'Custom batch',
    customCommodityName: 'Custom part',
    unitCode: 'KG',
  });
  expect(state.writes[0].commodityId).toBeUndefined();
  await page.setViewportSize({ width: 390, height: 844 });
  const scan = await new AxeBuilder({ page })
    .include('[role="dialog"]')
    .analyze();
  expect(
    scan.violations.filter((v) =>
      ['serious', 'critical'].includes(v.impact ?? ''),
    ),
  ).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: test.info().outputPath('listing-taxonomy-mobile.png'),
  });
});

test('listing reference failure blocks choices and explicit retry restores the complete reference', async ({
  page,
}) => {
  const state = await fixture(page);
  state.fail(true);
  await page.goto('http://127.0.0.1:3200/listings', {
    waitUntil: 'domcontentloaded',
  });
  await page
    .locator('header')
    .filter({
      has: page.getByRole('heading', { name: 'My listings', exact: true }),
    })
    .getByRole('button', { name: 'Add listing', exact: true })
    .click();
  await expect(page.getByText(/Product catalogue unavailable/)).toBeVisible({
    timeout: 15000,
  });
  await expect(
    page.getByRole('combobox', { name: 'Select category' }),
  ).toBeDisabled();
  state.fail(false);
  await page.getByRole('button', { name: 'Retry product catalogue' }).click();
  const category = page.getByRole('combobox', { name: 'Select category' });
  await expect(category).toBeEnabled();
  await category.click();
  await expect(
    page.getByRole('listbox', { name: 'Select category' }).getByRole('option'),
  ).toHaveCount(37);
  expect(state.writes).toHaveLength(0);
});
