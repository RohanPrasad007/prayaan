import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
async function fixture(page: Page) {
  const state = {
    reads: 0,
    fail: false,
    hold: undefined as Promise<void> | undefined,
    data: {
      checkedAt: new Date().toISOString(),
      worker: { lastCompletedAt: new Date().toISOString(), stale: false },
      jobs: { pending: 20, failed: 3 },
      outbox: { pending: 15, dead_lettered: 2 },
      cases: { support_open: 8, dispute_open: 4, incident_open: 1 },
    } as Record<string, unknown>,
  };
  await page.route('**/api/**', async (r) => {
    expect(r.request().method()).toBe('GET');
    const p = new URL(r.request().url()).pathname;
    if (p.endsWith('/me'))
      return r.fulfill({
        json: {
          data: {
            userId: 'controlled-admin',
            email: 'controlled@example.test',
            role: 'ADMIN',
          },
        },
      });
    if (p.endsWith('/overview')) {
      state.reads++;
      if (state.hold) await state.hold;
      return r.fulfill({
        status: state.fail ? 503 : 200,
        json: state.fail
          ? { error: { code: 'CONTROLLED_UNAVAILABLE' } }
          : { data: state.data },
      });
    }
    return r.fulfill({ json: { data: [] } });
  });
  return state;
}
test('customer work and system health have precise independent counts and filtered drilldowns', async ({
  page,
}) => {
  await fixture(page);
  await page.goto('/dashboard');
  await expect(page.getByText('Healthy', { exact: true })).toBeVisible();
  const work = page.getByRole('region', { name: 'Customer work' });
  await expect(
    work.getByRole('link', { name: 'Support', exact: true }),
  ).toHaveAttribute('href', '/cases?kind=SUPPORT&status=OPEN');
  await expect(
    work.getByRole('link', { name: 'Disputes', exact: true }),
  ).toHaveAttribute('href', '/cases?kind=DISPUTE&status=OPEN');
  await expect(
    work.getByRole('link', { name: 'Incidents', exact: true }),
  ).toHaveAttribute('href', '/cases?kind=INCIDENT&status=OPEN');
  await expect(work.getByText('13', { exact: true })).toBeVisible();
  await expect(
    page.getByText('Review counts are not included in this snapshot.', {
      exact: false,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Inspect pending outbox' }),
  ).toHaveAttribute('href', '/operations?type=OUTBOX&status=PENDING');
  await work.getByRole('link', { name: 'Support', exact: true }).click();
  await expect(page).toHaveURL(/cases\?kind=SUPPORT&status=OPEN$/);
});
test('partial payload keeps available data, does not invent totals or health, and refresh failure clears all counts', async ({
  page,
}) => {
  const state = await fixture(page);
  state.data = {
    checkedAt: 'invalid',
    worker: { lastCompletedAt: 'invalid', stale: false },
    jobs: { pending: 1234567 },
    outbox: null,
    cases: { support_open: 0, dispute_open: -2 },
  };
  await page.goto('/dashboard');
  await expect(page.getByText('12,34,567', { exact: true })).toBeVisible();
  await expect(page.getByText('Healthy', { exact: true })).toHaveCount(0);
  await expect(
    page.getByText('Some snapshot fields are unavailable.', { exact: false }),
  ).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: 'docs/testing/ux/admin-overview/after-partial-mobile.png',
    fullPage: true,
  });
  await expect(
    page.getByText('No open cases were reported in this snapshot.'),
  ).toHaveCount(0);
  state.fail = true;
  await page.getByRole('button', { name: 'Refresh', exact: true }).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'Overview unavailable',
  );
  await expect(page.getByText('12,34,567', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Healthy', { exact: true })).toHaveCount(0);
  await page.screenshot({
    path: 'docs/testing/ux/admin-overview/after-error-mobile.png',
    fullPage: true,
  });
});
test('fresh zero counts are distinct from unknown and failed refresh has explicit recovery', async ({
  page,
}) => {
  const state = await fixture(page);
  state.data.cases = { support_open: 0, dispute_open: 0, incident_open: 0 };
  await page.goto('/dashboard');
  await expect(
    page.getByText('No open cases were reported in this snapshot.'),
  ).toBeVisible();
  state.fail = true;
  await page.getByRole('button', { name: 'Refresh', exact: true }).click();
  await expect(page.getByRole('main').getByRole('alert')).toBeVisible();
  state.fail = false;
  let release!: () => void;
  state.hold = new Promise<void>((r) => (release = r));
  await page.getByRole('button', { name: 'Refresh', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Refresh', exact: true }),
  ).toBeDisabled();
  await expect(page.getByText('Healthy', { exact: true })).toHaveCount(0);
  release();
  await expect(page.getByText('Healthy', { exact: true })).toBeVisible();
  expect(state.reads).toBe(3);
});
test('snapshot and worker age locally without automatic network reads', async ({
  page,
}) => {
  const at = new Date();
  await page.clock.install({ time: at });
  const state = await fixture(page);
  state.data.checkedAt = at.toISOString();
  state.data.worker = { lastCompletedAt: at.toISOString(), stale: false };
  await page.goto('/dashboard');
  await expect(page.getByText('Healthy', { exact: true })).toBeVisible();
  await page.clock.fastForward(180000);
  await expect(page.getByText('Snapshot old', { exact: true })).toBeVisible();
  await page.clock.fastForward(16 * 60000);
  await expect(page.getByText('Stale', { exact: true })).toBeVisible();
  expect(state.reads).toBe(1);
});
test('desktop and small mobile overview have keyboard-accessible actions and no overflow', async ({
  page,
}) => {
  await fixture(page);
  for (const [name, width, height] of [
    ['desktop', 1280, 900],
    ['mobile', 390, 844],
    ['small-mobile', 320, 740],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/dashboard');
    await expect(page.getByText('Healthy', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Refresh', exact: true }).focus();
    await expect(
      page.getByRole('button', { name: 'Refresh', exact: true }),
    ).toBeFocused();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: `docs/testing/ux/admin-overview/after-${name}.png`,
      fullPage: true,
    });
  }
  const accessibility = await new AxeBuilder({ page })
    .include('#admin-main')
    .analyze();
  expect(
    accessibility.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious',
    ),
  ).toEqual([]);
});
