import { test, expect, type Page, type Route } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdir } from 'node:fs/promises';
const id = '11111111-1111-4111-8111-111111111111';
const checked = '2026-12-14T18:45:00Z';
const directory = 'docs/testing/ux/admin-operations';
async function fixture(page: Page) {
  const state = {
    reads: [] as string[],
    writes: 0,
    fail: false,
    missingLink: false,
    deadLetter: false,
    denied: false,
    unknownTime: false,
  };
  await page.route('**/api/v1/platform/**', (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (req.method() !== 'GET') {
      state.writes++;
      return route.fulfill({ status: 405, json: {} });
    }
    if (url.pathname.endsWith('/me'))
      return state.denied
        ? route.fulfill({
            status: 403,
            json: {
              error: {
                code: 'PLATFORM_ACCESS_REQUIRED',
                message: 'Staff required',
              },
            },
          })
        : route.fulfill({
            json: {
              data: {
                userId: 'staff-1',
                email: 'staff@example.test',
                role: 'ADMIN',
              },
            },
          });
    state.reads.push(url.search);
    if (state.fail)
      return route.fulfill({
        status: 503,
        json: {
          error: { code: 'QUEUE_UNAVAILABLE', message: 'Controlled failure' },
        },
      });
    const outbox = url.searchParams.get('type') === 'OUTBOX';
    const row = outbox
      ? {
          id,
          kind: 'CONTROLLED_EVENT',
          aggregate_id: id,
          attempts: 2,
          status: state.deadLetter ? 'FAILED' : 'PENDING',
          created_at: checked,
          available_at: checked,
          processed_at: null,
          dead_lettered_at: state.deadLetter ? checked : null,
        }
      : {
          id,
          related_resource_type: 'CONSIGNMENT',
          related_resource_id: state.missingLink ? 'invalid-identity' : id,
          status: 'FAILED',
          attempts: 2,
          last_error_code: 'PROVIDER_DOWN',
          created_at: checked,
          updated_at: checked,
          provider_payload: 'Controlled private provider material',
        };
    const matching =
      url.searchParams.get('status') === 'ALL' ||
      (url.searchParams.get('status') === 'PENDING'
        ? row.status === 'PENDING'
        : row.status === 'FAILED');
    return route.fulfill({
      json: {
        data: url.searchParams.get('offset') === '25' || !matching ? [] : [row],
        nextOffset: url.searchParams.get('offset') === '25' ? null : 25,
        checkedAt: state.unknownTime ? null : checked,
      },
    });
  });
  return state;
}
test('operations shows failure context, source observation and no unprojected provider content', async ({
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
    await page.goto('/operations');
    await expect(
      page.getByText('PROVIDER_DOWN', { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Integration job', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('status').filter({ hasText: 'Source observation:' }),
    ).toContainText('1 record on this page');
    await expect(
      page.getByText('Controlled private provider material', { exact: true }),
    ).toHaveCount(0);
    await page.getByText('Technical work references', { exact: true }).click();
    await expect(
      page.getByText('Controlled private provider material', { exact: true }),
    ).toHaveCount(0);
    await page.getByText('Technical work references', { exact: true }).click();
    await expect(
      page.getByRole('link', { name: 'Open affected record', exact: true }),
    ).toHaveAttribute('href', `/records/consignment/${id}`);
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

test('outbox pending and dead-lettered observations stay distinct without retry actions', async ({
  page,
}) => {
  const state = await fixture(page);
  await page.goto('/operations?type=OUTBOX&status=PENDING');
  await expect(
    page.getByRole('heading', { name: 'Outbox event', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Work is pending, waiting for retry or running.', {
      exact: false,
    }),
  ).toBeVisible();
  state.deadLetter = true;
  await page.getByLabel('Status', { exact: true }).selectOption('ALL');
  await expect(
    page.getByText('Dead-lettering is recorded for this outbox event.', {
      exact: false,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: /Retry work|Requeue/ }),
  ).toHaveCount(0);
  expect(state.writes).toBe(0);
});

test('missing affected identity and observation time are explicit', async ({
  page,
}) => {
  const state = await fixture(page);
  state.missingLink = true;
  state.unknownTime = true;
  await page.goto('/operations');
  await expect(
    page.getByRole('status').filter({ hasText: 'Source observation:' }),
  ).toContainText('Time unavailable');
  await expect(
    page.getByRole('link', { name: 'Open affected record', exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByText('No supported affected-record link was supplied.', {
      exact: true,
    }),
  ).toBeVisible();
});

test('failure hides old work and timestamp; refresh and bounded page recovery stay read only', async ({
  page,
}) => {
  const state = await fixture(page);
  await page.goto('/operations');
  await expect(page.getByText('PROVIDER_DOWN', { exact: true })).toBeVisible();
  state.fail = true;
  await page
    .getByRole('button', { name: 'Refresh queue', exact: true })
    .click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'QUEUE_UNAVAILABLE',
  );
  await expect(page.getByText('PROVIDER_DOWN', { exact: true })).toHaveCount(0);
  await expect(
    page.getByRole('status').filter({ hasText: 'Source observation:' }),
  ).toHaveCount(0);
  state.fail = false;
  await page
    .getByRole('button', { name: 'Refresh queue', exact: true })
    .click();
  await expect(page.getByText('PROVIDER_DOWN', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Next page', exact: true }).click();
  await expect(
    page.getByText('No records match these filters.', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Next page', exact: true }),
  ).toBeDisabled();
  expect(
    state.reads.some(
      (query) => new URLSearchParams(query).get('offset') === '25',
    ),
  ).toBe(true);
  expect(state.writes).toBe(0);
});

test('nonstaff cannot load operational work metadata', async ({ page }) => {
  const state = await fixture(page);
  state.denied = true;
  await page.goto('/operations');
  await expect(
    page.getByRole('heading', { name: 'Access denied', exact: true }),
  ).toBeVisible();
  expect(state.reads).toHaveLength(0);
});

test('a retired job response cannot replace a newer outbox observation', async ({
  page,
}) => {
  await fixture(page);
  let oldJob: Route | undefined;
  await page.route('**/api/v1/platform/operations?*', async (route) => {
    if (new URL(route.request().url()).searchParams.get('type') === 'JOBS') {
      oldJob = route;
      return;
    }
    await route.fallback();
  });
  await page.goto('/operations');
  await expect.poll(() => Boolean(oldJob)).toBe(true);
  await page.getByLabel('Work type', { exact: true }).selectOption('OUTBOX');
  await page.getByLabel('Status', { exact: true }).selectOption('PENDING');
  await expect(
    page.getByRole('heading', { name: 'Outbox event', exact: true }),
  ).toBeVisible();
  await oldJob!
    .fulfill({
      json: {
        data: [
          {
            id,
            status: 'FAILED',
            last_error_code: 'STALE_JOB_CODE',
            attempts: 1,
          },
        ],
        nextOffset: null,
        checkedAt: '2000-01-01T00:00:00Z',
      },
    })
    .catch(() => {});
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  await expect(
    page.getByRole('heading', { name: 'Outbox event', exact: true }),
  ).toBeVisible();
  await expect(page.getByText('STALE_JOB_CODE', { exact: true })).toHaveCount(
    0,
  );
});
