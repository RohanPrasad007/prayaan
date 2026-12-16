import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdir } from 'node:fs/promises';
const id = '11111111-1111-4111-8111-111111111111';
const directory = 'docs/testing/ux/admin-case-workspace';
async function fixture(page: Page) {
  const state = {
    failRecord: false,
    reads: [] as string[],
    writes: [] as Record<string, unknown>[],
    kind: 'SUPPORT',
    record: {
      id,
      kind: 'SUPPORT',
      status: 'OPEN',
      title: 'Controlled case report',
      business_id: id,
      business_ref: 'BUS-CONTROLLED',
      assigned_to: null,
      assignedTo: null,
      internalState: 'OPEN',
      category: 'OTHER',
      description:
        'Original customer evidence. ' +
        'Long report text stays unchanged. '.repeat(15),
      created_at: '2026-12-10T12:00:00Z',
      trip_id: id,
      notes: [
        {
          id,
          body: 'Original internal note',
          created_by: 'controlled-staff',
          created_at: '2026-12-11T12:00:00Z',
        },
      ],
    },
  };
  await page.route('**/api/v1/platform/**', (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (req.method() !== 'GET') {
      state.writes.push(req.postDataJSON());
      return route.fulfill({ json: { data: { replayed: false } } });
    }
    state.reads.push(url.pathname + url.search);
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
    if (url.pathname.endsWith('/assignees'))
      return route.fulfill({
        json: {
          data: [{ user_id: 'staff-1', display_name: 'Controlled operator' }],
        },
      });
    if (url.pathname.endsWith('/records'))
      return route.fulfill({
        json: {
          data: [
            { id, label: 'Controlled business', public_ref: 'BUS-CONTROLLED' },
          ],
          nextOffset: null,
        },
      });
    if (url.pathname.endsWith('/cases'))
      return route.fulfill({
        json: { data: [state.record], nextOffset: null },
      });
    if (url.pathname.endsWith(`/cases/${state.kind}/${id}`) && state.failRecord)
      return route.fulfill({
        status: 503,
        json: {
          error: {
            code: 'RECORD_UNAVAILABLE',
            message: 'Controlled reload failure',
          },
        },
      });
    if (url.pathname.endsWith(`/cases/${state.kind}/${id}`))
      return route.fulfill({ json: { data: state.record } });
    return route.fulfill({ status: 404, json: {} });
  });
  return state;
}
test('case workspace keeps report, internal notes and triage distinct on desktop and mobile', async ({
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
    await page.goto('/cases');
    await expect(
      page.getByRole('link', { name: 'Controlled case report', exact: true }),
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
      .getByRole('link', { name: 'Controlled case report', exact: true })
      .click();
    await expect(
      page.getByLabel('Internal note', { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', {
        name: 'Customer report and related evidence',
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      page.getByText(state.record.description, { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText('Original internal note', { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText('Internal state: Open.', { exact: false }),
    ).toBeVisible();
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
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({
      path: `${directory}/after-detail-${view}.png`,
      fullPage: true,
    });
  }
  expect(state.writes).toHaveLength(0);
});

test('case filters reject unsupported raw status without querying or showing an empty success', async ({
  page,
}) => {
  const state = await fixture(page);
  await page.goto('/cases?status=CLOSED_INTERNAL');
  await expect(
    page.getByRole('alert').filter({ hasText: 'Unsupported case filter' }),
  ).toBeVisible();
  expect(state.reads.some((url) => url.includes('/cases?'))).toBe(false);
  await expect(
    page.getByText('No cases match these filters.', { exact: true }),
  ).toHaveCount(0);
  await page.getByRole('link', { name: 'Clear unsupported filters' }).click();
  await expect(
    page.getByRole('link', { name: 'Controlled case report', exact: true }),
  ).toBeVisible();
  await page.getByLabel('Status', { exact: true }).selectOption('RESOLVED');
  await expect.poll(() => state.reads.at(-1)).toContain('status=RESOLVED');
});

test('business name lookup filters cases using only the selected canonical UUID', async ({
  page,
}) => {
  const state = await fixture(page);
  await page.goto('/cases');
  await page
    .getByLabel('Find business by name or reference', { exact: true })
    .fill('Controlled');
  expect(state.reads.some((url) => url.includes('/records?'))).toBe(false);
  await page
    .getByRole('button', { name: 'Find business', exact: true })
    .click();
  await page
    .getByRole('button', {
      name: 'Controlled business · BUS-CONTROLLED',
      exact: true,
    })
    .click();
  await expect(page).toHaveURL(new RegExp(`businessId=${id}`));
  expect(
    state.reads.some(
      (url) =>
        url.includes('/records?') &&
        new URL(url, 'http://controlled.test').searchParams.get('q') ===
          'Controlled',
    ),
  ).toBe(true);
  expect(state.writes).toHaveLength(0);
});

test('failed case readback hides the previous report and prevents another stale triage action', async ({
  page,
}) => {
  const state = await fixture(page);
  await page.goto(`/cases/SUPPORT/${id}`);
  await page
    .getByLabel('Internal note', { exact: true })
    .fill('Controlled saved note');
  await page
    .getByLabel('Reason for this change', { exact: true })
    .fill('Controlled readback failure');
  state.failRecord = true;
  await page.getByRole('button', { name: 'Add note', exact: true }).click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'Case unavailable.' }),
  ).toBeVisible();
  await expect(
    page.getByText(state.record.description, { exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Add note', exact: true }),
  ).toHaveCount(0);
  expect(state.writes).toHaveLength(1);
});

for (const kind of ['SUPPORT', 'DISPUTE', 'INCIDENT'])
  test(`${kind} report links remain separate from an internal note action`, async ({
    page,
  }) => {
    const state = await fixture(page);
    state.kind = kind;
    state.record.kind = kind;
    await page.goto(`/cases/${kind}/${id}`);
    await expect(
      page.getByRole('link', { name: 'Open linked business', exact: true }),
    ).toHaveAttribute('href', `/records/business/${id}`);
    await page
      .getByLabel('Internal note', { exact: true })
      .fill('Controlled operator note');
    await page
      .getByLabel('Reason for this change', { exact: true })
      .fill('Controlled triage reason');
    await page.getByRole('button', { name: 'Add note', exact: true }).click();
    await expect(
      page.getByRole('status').filter({ hasText: 'Internal note added' }),
    ).toBeVisible();
    expect(state.writes).toEqual([
      {
        action: 'NOTE',
        body: 'Controlled operator note',
        reason: 'Controlled triage reason',
      },
    ]);
    expect(state.record.status).toBe('OPEN');
  });
