import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdir } from 'node:fs/promises';
const id = '11111111-1111-4111-8111-111111111111';
const directory = 'docs/testing/ux/admin-exact-lookup';
async function fixture(page: Page) {
  const state = {
    lookups: [] as string[],
    writes: 0,
    notFound: false,
    wrongType: false,
    lookupId: id,
  };
  await page.route('**/api/v1/platform/**', (route) => {
    const req = route.request(),
      url = new URL(req.url());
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
    if (url.pathname.endsWith('/lookup')) {
      state.lookups.push(url.search);
      if (state.notFound)
        return route.fulfill({
          status: 404,
          json: {
            error: { code: 'NOT_FOUND', message: 'Controlled not found' },
          },
        });
      return route.fulfill({
        json: {
          data: {
            type: state.wrongType ? 'trip' : url.searchParams.get('type'),
            record: {
              id: state.lookupId,
              public_ref:
                url.searchParams.get('ref')?.toLowerCase() === state.lookupId
                  ? 'BUS-CONTROLLED'
                  : url.searchParams.get('ref'),
              name: 'Controlled business',
              status: 'ACTIVE',
              kind: 'FLEET_OWNER',
              created_at: '2026-12-10T12:00:00Z',
              original_field: 'Controlled technical value',
            },
            timeline: [
              { kind: 'ORIGINAL_EVENT', created_at: '2026-12-11T12:00:00Z' },
            ],
          },
        },
      });
    }
    if (url.pathname.includes('/records/'))
      return route.fulfill({
        json: {
          data: {
            record: {
              id,
              public_ref: 'BUS-CONTROLLED',
              name: 'Controlled business',
              status: 'ACTIVE',
            },
            businesses: [],
            orders: [],
            consignments: [],
            trips: [],
            cases: [],
            bank: [],
            timeline: [],
            bounded: true,
            settlementVerified: false,
          },
        },
      });
    return route.fulfill({ status: 404, json: {} });
  });
  return state;
}
test('exact lookup separates discovery, summary and technical detail on desktop and mobile', async ({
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
    await page.goto('/lookup?type=business&ref=BUS-CONTROLLED');
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await expect(
      page.getByRole('link', { name: 'Open linked workspace', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText('Controlled technical value', { exact: true }),
    ).toBeHidden();
    await page.getByText('Technical record details', { exact: true }).click();
    await expect(
      page.getByText('Controlled technical value', { exact: true }),
    ).toBeVisible();
    await page.getByText('Technical record details', { exact: true }).click();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const axe = await new AxeBuilder({ page }).include('#admin-main').analyze();
    expect(
      axe.violations.filter((v) =>
        ['serious', 'critical'].includes(v.impact ?? ''),
      ),
    ).toEqual([]);
    await page.screenshot({
      path: `${directory}/after-${view}.png`,
      fullPage: true,
    });
  }
  expect(state.writes).toBe(0);
});

test('exact lookup retains type and reference through workspace and safe return', async ({
  page,
}) => {
  await fixture(page);
  await page.goto('/lookup?type=business&ref=BUS-CONTROLLED');
  await page
    .getByLabel('Exact reference or ID', { exact: true })
    .press('Enter');
  await page
    .getByRole('link', { name: 'Open linked workspace', exact: true })
    .click();
  await page
    .getByRole('link', { name: 'Back to exact lookup', exact: true })
    .click();
  await expect(page.getByLabel('Record type', { exact: true })).toHaveValue(
    'business',
  );
  await expect(
    page.getByLabel('Exact reference or ID', { exact: true }),
  ).toHaveValue('BUS-CONTROLLED');
  await page.goto(`/records/business/${id}?returnTo=https%3A%2F%2Fevil.test`);
  await expect(
    page.getByRole('link', { name: 'Find another record', exact: true }),
  ).toHaveAttribute('href', '/records');
});

test('not found preserves exact input and explicit retry recovers without a write', async ({
  page,
}) => {
  const state = await fixture(page);
  state.notFound = true;
  await page.goto('/lookup?type=business&ref=BUS-CONTROLLED');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'No Business matches',
  );
  await expect(page.getByLabel('Exact reference or ID')).toHaveValue(
    'BUS-CONTROLLED',
  );
  state.notFound = false;
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(
    page.getByRole('link', { name: 'Open linked workspace', exact: true }),
  ).toBeVisible();
  expect(state.lookups).toHaveLength(2);
  expect(state.writes).toBe(0);
});

test('unsupported lookup types and short references send no request', async ({
  page,
}) => {
  const state = await fixture(page);
  await page.goto('/lookup?type=consignment&ref=CON-CONTROLLED');
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'Choose a supported type',
  );
  await expect(
    page.getByRole('button', { name: 'Search', exact: true }),
  ).toBeDisabled();
  await page.goto('/lookup?type=business&ref=x');
  await expect(
    page.getByRole('button', { name: 'Search', exact: true }),
  ).toBeDisabled();
  expect(state.lookups).toHaveLength(0);
});

test('wrong-type replies never open an unrelated workspace', async ({
  page,
}) => {
  const state = await fixture(page);
  state.wrongType = true;
  await page.goto('/lookup?type=business&ref=BUS-CONTROLLED');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'LOOKUP_RESPONSE_MISMATCH',
  );
  await expect(
    page.getByRole('link', { name: 'Open linked workspace', exact: true }),
  ).toHaveCount(0);
});

test('uppercase UUID input accepts the canonical matching record identity', async ({
  page,
}) => {
  const state = await fixture(page);
  state.lookupId = 'a1111111-1111-4111-8111-111111111111';
  await page.goto(`/lookup?type=business&ref=${state.lookupId.toUpperCase()}`);
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(
    page.getByRole('link', { name: 'Open linked workspace', exact: true }),
  ).toHaveAttribute(
    'href',
    new RegExp(`/records/business/${state.lookupId}\\?`),
  );
});
