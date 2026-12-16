import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
const id = '11111111-1111-4111-8111-111111111111',
  doc = '22222222-2222-4222-8222-222222222222';
function row(change: Record<string, unknown> = {}) {
  return {
    kind: 'DRIVER',
    id,
    label: 'Controlled Driver',
    public_ref: 'DRV-CONTROLLED',
    business_name: 'Controlled Fleet',
    status: 'PENDING',
    created_at: '2026-12-14T10:00:00Z',
    required_documents: 2,
    reviewed_documents: 1,
    documents: [],
    ...change,
  };
}
async function fixture(page: Page) {
  const state = {
    rows: [row()] as Record<string, unknown>[],
    fail: false,
    reads: [] as string[],
  };
  await page.route('**/api/**', (r) => {
    expect(r.request().method()).toBe('GET');
    const u = new URL(r.request().url());
    if (u.pathname.endsWith('/me'))
      return r.fulfill({
        json: {
          data: {
            userId: 'controlled-admin',
            email: 'controlled@example.test',
            role: 'ADMIN',
          },
        },
      });
    state.reads.push(u.search);
    return r.fulfill({
      status: state.fail ? 503 : 200,
      json: state.fail
        ? { error: { code: 'CONTROLLED_UNAVAILABLE' } }
        : { data: state.rows, nextOffset: null },
    });
  });
  return state;
}
test('identity first cards preserve received newest-first order and distinguish final-ready, approved, rejected and unknown', async ({
  page,
}) => {
  const state = await fixture(page);
  state.rows = [
    row({ label: 'Newest Driver', reviewed_documents: 2 }),
    row({ id: doc, label: 'Approved Driver', status: 'APPROVED' }),
    row({
      id: '33333333-3333-4333-8333-333333333333',
      label: 'Rejected Driver',
      status: 'REJECTED',
    }),
    row({
      id: '44444444-4444-4444-8444-444444444444',
      label: 'Unknown Driver',
      status: 'FUTURE_STATE',
    }),
  ];
  delete state.rows[0].documents;
  await page.goto('/verifications?status=ALL');
  await expect(page.getByRole('heading', { level: 2 })).toHaveText([
    'Newest Driver',
    'Approved Driver',
    'Rejected Driver',
    'Unknown Driver',
  ]);
  await expect(
    page.getByText('Ready for final approval', { exact: true }),
  ).toBeVisible();
  await expect(page.getByText('Approved', { exact: true })).toBeVisible();
  await expect(page.getByText('Rejected', { exact: true })).toBeVisible();
  await expect(
    page.getByText('Status unavailable: FUTURE_STATE', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Open Driver review', exact: true }),
  ).toHaveCount(4);
});
test('zero or inconsistent counts never show final-ready, while current document shortcuts retain exact return scope', async ({
  page,
}) => {
  const state = await fixture(page);
  state.rows = [row({ required_documents: 0, reviewed_documents: 0 })];
  await page.goto('/verifications');
  await expect(
    page.getByRole('heading', { name: 'Controlled Driver' }),
  ).toBeVisible();
  await expect(
    page.getByText('Ready for final approval', { exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByText('Open the workspace to check document progress.', {
      exact: true,
    }),
  ).toBeVisible();
  state.rows = [
    row({
      reviewed_documents: 2,
      documents: [
        {
          id: doc,
          documentType: 'DRIVING_LICENSE',
          uploaded: true,
          current: false,
          reviewDecision: 'MANUALLY_REVIEWED',
        },
      ],
    }),
  ];
  await page.goto(
    '/verifications?kind=DRIVER&status=ALL&search=Controlled&offset=25',
  );
  await expect(
    page.getByText('Document states do not confirm this progress.', {
      exact: false,
    }),
  ).toBeVisible();
  await expect(
    page.getByText('Ready for final approval', { exact: true }),
  ).toHaveCount(0);
  await page.getByText('Inspect current documents', { exact: true }).click();
  const shortcut = page.getByRole('link', {
    name: 'Driving licence · Review no longer current',
    exact: true,
  });
  await expect(shortcut).toBeVisible();
  const url = new URL(
    (await shortcut.getAttribute('href'))!,
    'http://controlled.test',
  );
  expect(url.searchParams.get('document')).toBe(doc);
  expect(url.searchParams.get('returnTo')).toBe(
    '/verifications?kind=DRIVER&status=ALL&offset=25&search=Controlled',
  );
});
test('failed searches hide previous rows and preserve the submitted filter for explicit retry', async ({
  page,
}) => {
  const state = await fixture(page);
  await page.goto('/verifications');
  await expect(
    page.getByRole('heading', { name: 'Controlled Driver' }),
  ).toBeVisible();
  state.fail = true;
  await page
    .getByLabel('Search registration, Driver name or business')
    .fill('missing');
  await page
    .getByRole('button', { name: 'Search reviews', exact: true })
    .click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'Queue unavailable',
  );
  await expect(
    page.getByRole('heading', { name: 'Controlled Driver' }),
  ).toHaveCount(0);
  await expect(
    page.getByLabel('Search registration, Driver name or business'),
  ).toHaveValue('missing');
  state.fail = false;
  state.rows = [];
  await page.getByRole('button', { name: 'Refresh queue' }).click();
  await expect(
    page.getByRole('heading', { name: 'No matching reviews' }),
  ).toBeVisible();
});
test('compact queue fits desktop/mobile, supports keyboard disclosure and has no serious accessibility findings', async ({
  page,
}) => {
  await fixture(page);
  for (const [name, width, height] of [
    ['desktop', 1280, 900],
    ['mobile', 390, 844],
    ['small-mobile', 320, 740],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/verifications');
    await expect(
      page.getByRole('heading', { name: 'Controlled Driver' }),
    ).toBeVisible();
    await page
      .getByRole('link', { name: 'Open Driver review', exact: true })
      .focus();
    await expect(
      page.getByRole('link', { name: 'Open Driver review', exact: true }),
    ).toBeFocused();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: `docs/testing/ux/admin-entity-queue/after-${name}.png`,
      fullPage: true,
    });
  }
  await page.getByText('Inspect current documents', { exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(
    page.getByText('Driving licence · Missing upload', { exact: true }),
  ).toBeVisible();
  const axe = await new AxeBuilder({ page }).include('#admin-main').analyze();
  expect(
    axe.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious',
    ),
  ).toEqual([]);
});
