import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdir } from 'node:fs/promises';
const id = '11111111-1111-4111-8111-111111111111';
const directory = 'docs/testing/ux/admin-records';
async function fixture(page: Page) {
  const state = {
    reads: [] as string[],
    writes: 0,
    malformed: false,
    wrongRoot: false,
    missingLink: false,
  };
  await page.route('**/api/v1/platform/**', (route) => {
    const req = route.request(),
      url = new URL(req.url());
    state.reads.push(url.pathname + url.search);
    if (req.method() !== 'GET') {
      state.writes++;
      return route.fulfill({ status: 405, json: {} });
    }
    if (url.pathname.endsWith('/me'))
      return route.fulfill({
        json: {
          data: {
            userId: 'staff-1',
            email: 'staff@example.test',
            role: 'ADMIN',
          },
        },
      });
    if (url.pathname.endsWith('/records'))
      return route.fulfill({
        json: {
          data: [
            {
              id,
              public_ref: 'CONTROLLED-REF',
              label: 'Controlled business name',
              status: 'ACTIVE',
            },
          ],
          nextOffset: null,
        },
      });
    if (url.pathname.includes('/records/'))
      return route.fulfill({
        json: {
          data: {
            record: {
              id: state.wrongRoot ? '22222222-2222-4222-8222-222222222222' : id,
              public_ref: 'CONTROLLED-REF',
              name: 'Controlled business name',
              kind: 'FLEET_OWNER',
              status: 'ACTIVE',
              created_at: '2026-12-10T12:00:00Z',
              original_field: 'Original_' + 'long_source_'.repeat(12),
            },
            businesses: [
              {
                id,
                name: 'Linked controlled business',
                public_ref: 'BUS-CONTROLLED',
                status: 'ACTIVE',
              },
            ],
            orders: [
              {
                id: state.missingLink ? 'missing-identity' : id,
                public_ref: 'ORDER-CONTROLLED',
                status: 'PLACED',
              },
            ],
            consignments: [],
            trips: [],
            bank: [
              {
                id,
                payment_reference: 'BANK-CONTROLLED',
                purpose: 'ADVANCE',
                status: 'PAYEE_CONFIRMED',
                amount_minor: '65000000000000',
                currency: 'INR',
              },
            ],
            cases: [],
            timeline: [
              { kind: 'ORIGINAL_EVENT', created_at: '2026-12-11T12:00:00Z' },
            ],
            bounded: !state.malformed,
            settlementVerified: false,
          },
        },
      });
    return route.fulfill({ status: 404, json: {} });
  });
  return state;
}
test('record summaries, linked context and technical disclosures remain readable without edits', async ({
  page,
}) => {
  const state = await fixture(page);
  await mkdir(directory, { recursive: true });
  for (const [view, width, height] of [
    ['desktop', 1440, 1000],
    ['mobile', 390, 844],
    ['small-mobile', 320, 740],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/records?type=business&q=Controlled');
    await expect(
      page.getByRole('link', { name: 'CONTROLLED-REF', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText('Controlled business name', { exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: `${directory}/after-queue-${view}.png`,
      fullPage: true,
    });
    await page
      .getByRole('link', { name: 'CONTROLLED-REF', exact: true })
      .click();
    await expect(
      page.getByRole('link', { name: 'ORDER-CONTROLLED', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Business summary', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText('65000000000000 paise', { exact: false }),
    ).toBeVisible();
    await expect(
      page.getByText('Technical field: original_field', { exact: true }),
    ).toBeHidden();
    await page.getByText('Technical record details', { exact: true }).click();
    await expect(
      page.getByText('Technical field: original_field', { exact: true }),
    ).toBeVisible();
    await page.getByText('Technical record details', { exact: true }).click();
    const axe = await new AxeBuilder({ page }).include('#admin-main').analyze();
    expect(
      axe.violations.filter((v) =>
        ['serious', 'critical'].includes(v.impact ?? ''),
      ),
    ).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({
      path: `${directory}/after-detail-${view}.png`,
      fullPage: true,
    });
  }
  expect(state.writes).toBe(0);
});

test('records search retains all four supported raw types and bounded pagination', async ({
  page,
}) => {
  const state = await fixture(page);
  await page.goto('/records?type=business&q=Controlled');
  for (const type of ['business', 'order', 'consignment', 'trip']) {
    await page.getByLabel('Record type', { exact: true }).selectOption(type);
    await expect(
      page.getByRole('link', { name: 'CONTROLLED-REF', exact: true }),
    ).toHaveAttribute('href', `/records/${type}/${id}`);
    expect(
      state.reads.some(
        (url) =>
          url.includes('/records?') &&
          new URL(url, 'http://controlled.test').searchParams.get('type') ===
            type,
      ),
    ).toBe(true);
  }
  await expect(
    page.getByRole('button', { name: 'Next page', exact: true }),
  ).toBeDisabled();
  expect(state.writes).toBe(0);
});

test('malformed unbounded record context fails closed without relationships', async ({
  page,
}) => {
  const state = await fixture(page);
  state.malformed = true;
  await page.goto(`/records/business/${id}`);
  await expect(
    page.getByRole('alert').filter({ hasText: 'Record context is incomplete' }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'ORDER-CONTROLLED', exact: true }),
  ).toHaveCount(0);
  expect(state.writes).toBe(0);
});

test('a mismatched root identity is not displayed as the requested record', async ({
  page,
}) => {
  const state = await fixture(page);
  state.wrongRoot = true;
  await page.goto(`/records/business/${id}`);
  await expect(
    page.getByRole('alert').filter({ hasText: 'Record context is incomplete' }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'ORDER-CONTROLLED', exact: true }),
  ).toHaveCount(0);
  expect(state.writes).toBe(0);
});

test('a relationship without a valid identity retains its reference without an invented link', async ({
  page,
}) => {
  const state = await fixture(page);
  state.missingLink = true;
  await page.goto(`/records/business/${id}`);
  await expect(
    page.getByText('ORDER-CONTROLLED', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'ORDER-CONTROLLED', exact: true }),
  ).toHaveCount(0);
  expect(state.writes).toBe(0);
});
