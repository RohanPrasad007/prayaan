import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdir } from 'node:fs/promises';
const directory = 'docs/testing/ux/admin-audit';
const actor = 'controlled-staff-account';
const reason = 'Original decision reason. '.repeat(16);
async function fixture(page: Page) {
  const state = {
    fail: false,
    directoryFail: false,
    empty: false,
    writes: 0,
    reads: [] as string[],
    role: 'SUPER_ADMIN',
  };
  await page.route('**/api/v1/platform/**', (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (req.method() !== 'GET') {
      state.writes++;
      return route.fulfill({ status: 405, json: {} });
    }
    state.reads.push(url.pathname + url.search);
    if (url.pathname.endsWith('/me'))
      return route.fulfill({
        json: {
          data: {
            userId: actor,
            email: 'staff@example.test',
            role: state.role,
          },
        },
      });
    if (url.pathname.endsWith('/assignees'))
      return route.fulfill(
        state.directoryFail
          ? { status: 503, json: { error: { code: 'DIRECTORY_UNAVAILABLE' } } }
          : {
              json: {
                data: [{ user_id: actor, display_name: 'Controlled reviewer' }],
              },
            },
      );
    if (state.fail)
      return route.fulfill({
        status: 503,
        json: {
          error: {
            code: 'AUDIT_UNAVAILABLE',
            message: 'Untrusted provider error',
          },
        },
      });
    const offset = url.searchParams.get('offset');
    return route.fulfill({
      json: {
        data: state.empty
          ? []
          : [
              {
                id: 'controlled-event-' + offset,
                actor_user_id: actor,
                action: offset === '50' ? 'FUTURE_ACTION' : 'STAFF_GRANT',
                target_kind: 'USER',
                target_id: 'controlled-target-account',
                reason,
                request_id: 'original-request-reference',
                created_at: '2026-12-14T20:00:00Z',
              },
            ],
        nextOffset: offset === '50' || state.empty ? null : 50,
      },
    });
  });
  return state;
}
test('audit presents immutable human-readable events and preserves original references at every viewport', async ({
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
    await page.goto('/audit');
    await expect(
      page.getByRole('table', { name: 'Recorded activity' }),
    ).toBeVisible();
    await expect(
      page.getByText('Controlled reviewer', { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText('Staff access change', { exact: true }),
    ).toBeVisible();
    await expect(page.getByText(reason.trim(), { exact: true })).toBeVisible();
    await expect(page.locator('time')).toContainText('15 Dec 2026, 1:30');
    await page.getByText('Event details', { exact: true }).focus();
    await page.keyboard.press('Enter');
    await expect(
      page.getByText('original-request-reference', { exact: true }),
    ).toBeVisible();
    await expect(page.getByText(actor, { exact: true })).toBeVisible();
    await expect(page.getByText('STAFF_GRANT', { exact: true })).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await expect
      .poll(() =>
        page
          .getByRole('button', { name: 'Next', exact: true })
          .evaluate((el) => getComputedStyle(el).opacity),
      )
      .toBe('1');
    const axe = await new AxeBuilder({ page }).include('#admin-main').analyze();
    expect(
      axe.violations.filter((v) =>
        ['serious', 'critical'].includes(v.impact ?? ''),
      ),
    ).toEqual([]);
    await page.getByText('Event details', { exact: true }).click();
    await page.screenshot({
      path: `${directory}/after-${view}.png`,
      fullPage: true,
    });
  }
  expect(state.writes).toBe(0);
});

test('audit distinguishes failure from empty, paginates original events and retains current locale without extra reads', async ({
  page,
}) => {
  const state = await fixture(page);
  await page.goto('/audit');
  await expect(
    page.getByText('Staff access change', { exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(
    page.locator('td').filter({ hasText: 'FUTURE_ACTION' }).first(),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Next', exact: true }),
  ).toBeDisabled();
  state.fail = true;
  await page.getByRole('button', { name: 'Previous', exact: true }).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'AUDIT_UNAVAILABLE',
  );
  await expect(
    page.getByText('No audit events yet.', { exact: true }),
  ).toHaveCount(0);
  await expect(page.getByText('Untrusted provider error')).toHaveCount(0);
  await expect(page.getByRole('row')).toHaveCount(1);
  state.fail = false;
  state.empty = true;
  await page.getByRole('button', { name: 'Retry queue', exact: true }).click();
  await expect(
    page.getByText('No audit events yet.', { exact: true }),
  ).toBeVisible();
  const reads = state.reads.length;
  await page.getByTestId('vt-language-selector').selectOption('hi');
  await expect(
    page.getByRole('heading', { name: 'कर्मचारी ऑडिट' }),
  ).toBeVisible();
  expect(state.reads.length).toBe(reads);
  expect(state.writes).toBe(0);
});
test('missing staff names never hides history or invents historical identities, and ordinary admins cannot open it', async ({
  page,
}) => {
  const state = await fixture(page);
  state.directoryFail = true;
  await page.goto('/audit');
  await expect(
    page.getByText('Staff names unavailable.', { exact: false }),
  ).toBeVisible();
  await expect(page.getByText('Staff account', { exact: true })).toBeVisible();
  await page.getByText('Event details', { exact: true }).click();
  await expect(page.getByText(actor, { exact: true })).toBeVisible();
  state.role = 'ADMIN';
  state.reads.length = 0;
  await page.reload();
  await expect(
    page.getByRole('table', { name: 'Recorded activity' }),
  ).toHaveCount(0);
  expect(state.reads.some((p) => /\/(audit|assignees)\b/.test(p))).toBe(false);
  expect(state.writes).toBe(0);
});
