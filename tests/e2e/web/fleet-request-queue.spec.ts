import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { fixture } from './helpers/fleet-identity';
const biz = '11111111-1111-4111-8111-111111111111',
  rid = '88888888-8888-4888-8888-888888888888';
async function requestFixture(page: Page) {
  const identity = await fixture(page);
  const row = (
    id: string,
    status: string,
    owner: string | null,
    date: string,
  ) => ({
    id,
    owner_business_id: owner,
    public_ref: `TR-${id.slice(0, 4)}`,
    status,
    consignment_id: '33333333-3333-4333-8333-333333333333',
    created_at: date,
    rejection_reason: null as string | null,
    origin: {
      locationName: 'Original pickup',
      windowStart: '2026-12-15T04:30:00Z',
    },
    destination: {
      locationName: 'Original destination',
      windowEnd: '2026-12-16T12:00:00Z',
    },
    weight_kg: 12345,
    volume_m3: 32.75,
    package_count: 20,
    consignment_status: 'PENDING',
    freight_status: 'ACCEPTED',
    freight_amount_minor: '1234567',
  });
  const state = {
    fail: false,
    failWrite: false,
    assignmentsFail: false,
    writeGate: undefined as Promise<void> | undefined,
    rows: [
      row(rid, 'OPEN', biz, '2026-12-14T00:00:00Z'),
      row(
        '99999999-9999-4999-8999-999999999999',
        'OPEN',
        null,
        '2026-12-13T00:00:00Z',
      ),
      row(
        '77777777-7777-4777-8777-777777777777',
        'ACCEPTED',
        biz,
        '2026-12-14T01:00:00Z',
      ),
      row(
        '66666666-6666-4666-8666-666666666666',
        'CANCELLED',
        biz,
        '2026-12-14T02:00:00Z',
      ),
    ],
    writes: [] as { path: string; body: Record<string, unknown> }[],
  };
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname,
      method = route.request().method();
    const reply = (data: unknown, status = 200) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify(
          status === 200
            ? { data }
            : {
                error: {
                  code: 'REQUEST_CLAIMED',
                  message: 'Another fleet accepted the request',
                },
              },
        ),
      });
    if (path === '/api/v1/trips' && method === 'POST') {
      state.writes.push({ path, body: route.request().postDataJSON() });
      return reply({ id: 'unexpected-trip' });
    }
    if (path === '/api/v1/transport-requests')
      return reply(state.rows, state.fail ? 503 : 200);
    if (path === '/api/v1/fleet/pooling')
      return reply({
        trips: [],
        requests: [],
        hasMoreTrips: false,
        hasMoreRequests: false,
        nextTripOffset: null,
        nextRequestOffset: null,
      });
    if (path === '/api/v1/assignments')
      return reply([], state.assignmentsFail ? 503 : 200);
    if (path === '/api/v1/fleet/pooling/invitations')
      return reply({
        invitations: [],
        hasMore: false,
        nextOffset: null,
        outcomes: [],
        notice: '',
      });
    if (path.includes('/transport-requests/')) {
      const id = path.split('/')[4],
        row = state.rows.find((r) => r.id === id);
      if (method === 'GET') return reply(row ?? null);
      if (method === 'POST') {
        state.writes.push({ path, body: route.request().postDataJSON() ?? {} });
        if (state.writeGate) await state.writeGate;
        if (state.failWrite) return reply(null, 409);
        if (row) {
          row.status = path.endsWith('/accept') ? 'ACCEPTED' : 'REJECTED';
          row.owner_business_id = biz;
          row.rejection_reason = route.request().postDataJSON()?.reason ?? null;
          return reply({ ...row, planningState: 'READY_TO_PLAN' });
        }
      }
    }
    return route.fallback();
  });
  return { ...identity, state };
}
test('transport queue controlled visual baseline', async ({ page }) => {
  test.setTimeout(60_000);
  await requestFixture(page);
  await page.goto('/transport-requests');
  await expect(page.getByTestId(`request-row-${rid}`)).toBeVisible();
  const phase = process.env.VT_REQUESTS_SCREENSHOTS ?? 'after';
  await page.screenshot({
    path: `../output/fleet-requests/${phase}-desktop.png`,
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: `../output/fleet-requests/${phase}-mobile.png`,
    fullPage: true,
  });
});

async function audit(page: Page) {
  const results = await new AxeBuilder({ page })
    .include('[data-testid="transport-requests-page"]')
    .analyze();
  expect(results.violations).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
}
test('prioritizes open requests, shows exact units/freight/readiness and closes cancelled work', async ({
  page,
}) => {
  const { state } = await requestFixture(page);
  await page.goto('/transport-requests');
  await expect(page.getByTestId(`request-row-${rid}`)).toBeVisible();
  const rows = page.locator('[data-testid^="request-row-"]');
  await expect(rows.first()).toHaveAttribute(
    'data-testid',
    `request-row-${rid}`,
  );
  await expect(rows.first()).toContainText('12,345 kg');
  await expect(rows.first()).toContainText('32.75 m³');
  await expect(rows.first()).toContainText('₹12,345.67');
  await expect(rows.first()).toContainText('Seller preparing cargo');
  const pool = page.getByTestId(
    'request-row-99999999-9999-4999-8999-999999999999',
  );
  await expect(pool).toContainText('Unclaimed open pool');
  await expect(
    pool.getByRole('button', { name: 'Decline request', exact: true }),
  ).toHaveCount(0);
  await page.getByTestId('filter-tab-closed').click();
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('Cancelled');
  await expect(
    rows.first().getByRole('button', { name: 'Accept request', exact: true }),
  ).toHaveCount(0);
  await page.getByTestId('request-search-input').fill('no-match');
  await expect(
    page.getByText('No matching requests', { exact: true }),
  ).toBeVisible();
  await page.getByTestId('clear-filters-btn').click();
  await page.setViewportSize({ width: 390, height: 844 });
  await audit(page);
  expect(state.writes).toHaveLength(0);
});
test('accepts once, confirms actual state and never creates a draft trip', async ({
  page,
}) => {
  const { state } = await requestFixture(page);
  let finish!: () => void;
  state.writeGate = new Promise((resolve) => {
    finish = resolve;
  });
  await page.goto('/transport-requests');
  await page.getByTestId(`accept-${rid}`).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('TR-8888');
  await expect(dialog).toContainText('₹12,345.67');
  await dialog
    .getByRole('button', { name: 'Confirm acceptance', exact: true })
    .click();
  await expect.poll(() => state.writes.length).toBe(1);
  await expect(
    dialog.getByRole('button', { name: 'Loading...', exact: true }),
  ).toBeDisabled();
  finish();
  await expect(dialog).toHaveCount(0);
  await expect(
    page
      .getByRole('status')
      .filter({ hasText: 'Request acceptance confirmed' }),
  ).toBeVisible();
  await expect(page.getByTestId(`request-row-${rid}`)).toContainText(
    'Accepted',
  );
  await expect(
    page.getByRole('heading', { name: 'Transport requests', exact: true }),
  ).toBeFocused();
  expect(state.writes).toEqual([
    {
      path: `/api/v1/transport-requests/${rid}/accept`,
      body: { fleetBusinessId: biz },
    },
  ]);
});
test('decline validates, cancels safely, retains failed reason and reconciles before retry', async ({
  page,
}) => {
  const { state } = await requestFixture(page);
  await page.goto('/transport-requests');
  await page.getByTestId(`decline-${rid}`).click();
  let dialog = page.getByRole('dialog');
  await dialog
    .getByRole('button', { name: 'Confirm decline', exact: true })
    .click();
  await expect(
    dialog.getByText('Enter a reason of 3–500 characters.', { exact: true }),
  ).toBeVisible();
  expect(state.writes).toHaveLength(0);
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await page.getByTestId(`decline-${rid}`).click();
  dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox').fill('No suitable vehicle is available');
  state.failWrite = true;
  await dialog
    .getByRole('button', { name: 'Confirm decline', exact: true })
    .click();
  await expect(dialog.getByRole('alert')).toContainText('Refresh to reconcile');
  await expect(dialog.getByRole('textbox')).toHaveValue(
    'No suitable vehicle is available',
  );
  await expect(
    dialog.getByRole('button', { name: 'Confirm decline', exact: true }),
  ).toBeDisabled();
  state.failWrite = false;
  await dialog
    .getByRole('button', { name: 'Refresh requests', exact: true })
    .click();
  await expect(
    dialog.getByRole('button', { name: 'Confirm decline', exact: true }),
  ).toBeEnabled();
  await dialog
    .getByRole('button', { name: 'Confirm decline', exact: true })
    .click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByTestId(`request-row-${rid}`)).toContainText(
    'No suitable vehicle is available',
  );
  expect(state.writes).toHaveLength(2);
});
test('same-business stale failure keeps filters/records but disables writes and explicit refresh recovers', async ({
  page,
}) => {
  const { state } = await requestFixture(page);
  state.assignmentsFail = true;
  await page.goto('/transport-requests');
  await expect(page.getByTestId(`request-row-${rid}`)).toBeVisible();
  await page.getByTestId('request-search-input').fill('TR-8888');
  state.fail = true;
  await page
    .getByRole('button', { name: 'Refresh requests', exact: true })
    .click();
  await expect(
    page
      .getByRole('alert')
      .filter({ hasText: 'Showing the last returned data' }),
  ).toBeVisible();
  await expect(page.getByTestId(`accept-${rid}`)).toBeDisabled();
  await expect(page.getByTestId('request-search-input')).toHaveValue('TR-8888');
  state.fail = false;
  await page
    .getByRole('button', { name: 'Refresh requests', exact: true })
    .click();
  await expect(page.getByTestId(`accept-${rid}`)).toBeEnabled();
  expect(state.writes).toHaveLength(0);
});
test('foreign returned records are withheld and recordless showcase URLs cannot imply approval', async ({
  page,
}) => {
  const { state } = await requestFixture(page);
  state.rows[0].owner_business_id = '22222222-2222-4222-8222-222222222222';
  await page.goto('/transport-requests?modal=subscription');
  await expect(
    page.getByRole('alert').filter({ hasText: 'Requests could not be loaded' }),
  ).toBeVisible();
  await expect(page.getByTestId(`request-row-${rid}`)).toHaveCount(0);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(state.writes).toHaveLength(0);
});
