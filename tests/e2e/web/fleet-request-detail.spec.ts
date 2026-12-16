import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { fixture } from './helpers/fleet-identity';
const biz = '11111111-1111-4111-8111-111111111111';
const rid = '88888888-8888-4888-8888-888888888888';
const cid = '33333333-3333-4333-8333-333333333333';
async function detailFixture(page: Page) {
  const identity = await fixture(page);
  const state = {
    fail: false,
    writeFail: false,
    recoveryFail: false,
    writeGate: undefined as Promise<void> | undefined,
    mode: 'NEW',
    writes: [] as string[],
    row: {
      id: rid,
      public_ref: 'TR-DETAIL',
      owner_business_id: biz,
      consignment_id: cid,
      status: 'ACCEPTED',
      rejection_reason: null as string | null,
      created_at: '2026-12-14T00:00:00Z',
      origin: {
        locationName: 'Original pickup gate',
        windowStart: '2026-12-15T04:30:00Z',
      },
      destination: {
        locationName: 'Original delivery gate',
        windowEnd: '2026-12-16T12:00:00Z',
      },
      commodity_name: 'Wheat',
      weight_kg: 12345,
      volume_m3: 32.75,
      package_count: 20,
      is_cargo_ready: false,
      consignment_status: 'PENDING',
      freight_status: 'ACCEPTED',
      freight_amount_minor: '1234567',
      freight_estimate: {
        amount_minor: '1234567',
        source: 'PLATFORM_TARIFF',
        distance_km: 120,
      },
    },
  };
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    const reply = (data: unknown, status = 200) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify(
          status === 200
            ? { data }
            : {
                error: {
                  code: 'SERVER_ERROR',
                  message: 'Controlled request failure',
                },
              },
        ),
      });
    if (path === `/api/v1/transport-requests/${rid}/dispatch-state`)
      return reply(
        {
          requestId: rid,
          businessId: biz,
          mode: state.mode,
          reason: state.mode === 'BLOCKED' ? 'Controlled dispatch block' : null,
          assignmentId:
            state.mode === 'ASSIGNED'
              ? '44444444-4444-4444-8444-444444444444'
              : null,
          trip: ['NEW', 'BLOCKED'].includes(state.mode)
            ? null
            : {
                id: '55555555-5555-4555-8555-555555555555',
                publicRef: 'TRIP-RECOVER',
                version: 7,
                status: state.mode === 'RESUME' ? 'PLANNED' : 'IN_PROGRESS',
                plannedStartAt: '2026-12-15T04:30:00Z',
                plannedEndAt: '2026-12-16T12:00:00Z',
                plannedVehicleId: null,
                routeSaved: true,
                requestIds: [rid],
              },
        },
        state.fail || state.recoveryFail ? 503 : 200,
      );
    if (path.endsWith('/vehicle-fit-preview'))
      return reply({
        requestId: rid,
        requestStatus: state.row.status,
        consignmentId: cid,
        cargoVersion: 1,
        packingVersion: null,
        window: null,
        assessedAt: '2026-12-14T00:00:00Z',
        binding: false,
        candidates: [],
      });
    if (path.endsWith('/bank-instructions')) return reply([]);
    if (path.startsWith(`/api/v1/transport-requests/${rid}`)) {
      if (route.request().method() === 'GET')
        return reply(state.row, state.fail ? 503 : 200);
      state.writes.push(path);
      if (state.writeGate) await state.writeGate;
      if (state.writeFail) return reply(null, 409);
      state.row.status = path.endsWith('/accept') ? 'ACCEPTED' : 'REJECTED';
      state.row.rejection_reason =
        route.request().postDataJSON()?.reason ?? null;
      return reply({
        id: rid,
        consignment_id: cid,
        created_at: state.row.created_at,
        owner_business_id: biz,
        status: state.row.status,
        rejection_reason: state.row.rejection_reason,
      });
    }
    if (path === '/api/v1/trips') {
      state.writes.push(path);
      return reply({ id: 'unexpected-trip' });
    }
    return route.fallback();
  });
  return { ...identity, identity, state };
}
test('request detail controlled visual baseline', async ({ page }) => {
  test.setTimeout(60_000);
  await detailFixture(page);
  await page.goto(`/transport-requests/${rid}`);
  await expect(page.getByTestId('transport-request-detail-page')).toBeVisible();
  await expect(page.getByTestId('estimate-total-amount')).toContainText(
    '12,345.67',
  );
  const phase = process.env.VT_DETAIL_SCREENSHOTS ?? 'after';
  await page.screenshot({
    path: `../output/fleet-request-detail/${phase}-desktop.png`,
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: `../output/fleet-request-detail/${phase}-mobile.png`,
    fullPage: true,
  });
});

async function audit(page: Page) {
  const result = await new AxeBuilder({ page })
    .include('[data-testid="transport-request-detail-page"]')
    .analyze();
  expect(result.violations).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
}
test('early planning, original gates, exact freight and separate readiness work on desktop, tablet and mobile', async ({
  page,
}) => {
  const { state } = await detailFixture(page);
  await page.goto(`/transport-requests/${rid}`);
  const plan = page.getByRole('link', { name: 'Select vehicle', exact: true });
  await expect(plan).toHaveAttribute(
    'href',
    `/transport-requests/${rid}/select-vehicle`,
  );
  await expect(
    page.getByText('Planning does not authorize pickup.', { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByText('Original pickup gate', { exact: true }),
  ).toBeVisible();
  await expect(page.getByText('12,345 kg', { exact: true })).toBeVisible();
  await expect(page.getByText('32.75 m³', { exact: true })).toBeVisible();
  await expect(page.getByText('Closed container', { exact: true })).toHaveCount(
    0,
  );
  await expect(page.getByText('Palletized', { exact: true })).toHaveCount(0);
  for (const width of [1280, 768, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await audit(page);
  }
  await plan.focus();
  await expect(plan).toBeFocused();
  expect(state.writes).toEqual([]);
});
test('server recovery resumes existing version and never creates another trip', async ({
  page,
}) => {
  const { state } = await detailFixture(page);
  state.mode = 'RESUME';
  await page.goto(`/transport-requests/${rid}`);
  await expect(
    page.getByRole('link', { name: 'Resume existing plan' }),
  ).toHaveAttribute('href', `/transport-requests/${rid}/select-vehicle`);
  await expect(page.getByText(/TRIP-RECOVER/)).toContainText('Revision 7');
  state.recoveryFail = true;
  await page.getByRole('button', { name: 'Refresh request and plan' }).click();
  await expect(
    page.getByText(/The current plan could not be confirmed/),
  ).toBeVisible();
  await expect(page.getByTestId('assign-vehicle-btn')).toHaveCount(0);
  state.recoveryFail = false;
  state.mode = 'ASSIGNED';
  await page.getByRole('button', { name: 'Refresh request and plan' }).click();
  await expect(
    page.getByRole('link', { name: 'Open active assignment' }),
  ).toHaveAttribute(
    'href',
    '/assignments/44444444-4444-4444-8444-444444444444',
  );
  state.mode = 'CLOSED';
  state.row.status = 'CANCELLED';
  await page.getByRole('button', { name: 'Refresh request and plan' }).click();
  await expect(
    page.getByText(/This request or its recorded trip is closed/),
  ).toBeVisible();
  await expect(page.getByTestId('accept-request-btn')).toHaveCount(0);
  await expect(page.getByTestId('assign-vehicle-btn')).toHaveCount(0);
  expect(state.writes).toEqual([]);
});
test('acceptance is explicit, busy-safe and retains cargo with a partial decision response', async ({
  page,
}) => {
  const { state } = await detailFixture(page);
  state.row.status = 'OPEN';
  let finish!: () => void;
  state.writeGate = new Promise((resolve) => {
    finish = resolve;
  });
  await page.goto(`/transport-requests/${rid}`);
  await page.getByTestId('accept-request-btn').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await page.getByTestId('confirm-accept-btn').click();
  await expect.poll(() => state.writes.length).toBe(1);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();
  await expect(page.getByTestId('confirm-accept-btn')).toBeDisabled();
  finish();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'TR-DETAIL' })).toBeFocused();
  await expect(
    page.getByText('Original pickup gate', { exact: true }),
  ).toBeVisible();
  await expect(page.getByText('12,345 kg', { exact: true })).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Select vehicle' }),
  ).toBeVisible();
  expect(state.writes).toEqual([`/api/v1/transport-requests/${rid}/accept`]);
});
test('decline validates, retains failed drafts, reconciles explicitly and records the original reason', async ({
  page,
}) => {
  const { state } = await detailFixture(page);
  state.row.status = 'OPEN';
  await page.goto(`/transport-requests/${rid}`);
  await page.getByTestId('reject-request-btn').click();
  const dialog = page.getByRole('dialog');
  await page.getByTestId('confirm-reject-btn').click();
  await expect(page.getByTestId('reject-reason-error')).toBeVisible();
  expect(state.writes).toEqual([]);
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.getByTestId('reject-request-btn')).toBeFocused();
  await page.getByTestId('reject-request-btn').click();
  await dialog.getByRole('textbox').fill('No suitable vehicle');
  state.writeFail = true;
  await page.getByTestId('confirm-reject-btn').click();
  await expect(page.getByTestId('confirm-reject-btn')).toBeDisabled();
  await expect(dialog.getByRole('textbox')).toHaveValue('No suitable vehicle');
  await audit(page);
  state.writeFail = false;
  await dialog
    .getByRole('button', { name: 'Refresh request and plan' })
    .click();
  await expect(page.getByTestId('confirm-reject-btn')).toBeEnabled();
  await page.getByTestId('confirm-reject-btn').click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByTestId('rejection-reason-banner')).toContainText(
    'No suitable vehicle',
  );
  expect(state.writes).toHaveLength(2);
});
test('stale read retains facts without actions and a foreign record is withheld on refresh', async ({
  page,
}) => {
  const { state } = await detailFixture(page);
  await page.goto(`/transport-requests/${rid}`);
  await expect(
    page.getByRole('link', { name: 'Select vehicle' }),
  ).toBeVisible();
  state.fail = true;
  await page.getByRole('button', { name: 'Refresh request and plan' }).click();
  await expect(page.getByText(/Showing the last returned data/)).toBeVisible();
  await expect(
    page.getByText('Original pickup gate', { exact: true }),
  ).toBeVisible();
  await expect(page.getByTestId('assign-vehicle-btn')).toHaveCount(0);
  state.fail = false;
  state.row.owner_business_id = '22222222-2222-4222-8222-222222222222';
  await page.getByRole('button', { name: 'Refresh request and plan' }).click();
  await expect(
    page.getByText(
      'This request is unavailable in the selected Fleet business.',
    ),
  ).toBeVisible();
  await expect(
    page.getByText('Original pickup gate', { exact: true }),
  ).toHaveCount(0);
  expect(state.writes).toEqual([]);
});
test('account and business replacement retire the old decline draft', async ({
  page,
}) => {
  const { state, identity } = await detailFixture(page);
  state.row.status = 'OPEN';
  await page.goto(`/transport-requests/${rid}`);
  await page.getByTestId('reject-request-btn').click();
  await page.getByRole('dialog').getByRole('textbox').fill('Retire this draft');
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page.getByRole('dialog').getByRole('textbox')).toHaveValue(
    'Retire this draft',
  );
  identity.state.actor = 'actor-b';
  identity.state.business = '22222222-2222-4222-8222-222222222222';
  identity.state.name = 'Verified Fleet B';
  await page.clock.fastForward(5000);
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(
    page.getByText('Fleet · Verified Fleet B', { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(
    page.getByText('Original pickup gate', { exact: true }),
  ).toHaveCount(0);
  expect(state.writes).toEqual([]);
});
test('Hindi and Kannada render the workflow without rewriting original records', async ({
  page,
}) => {
  const { state } = await detailFixture(page);
  state.row.status = 'OPEN';
  await page.goto(`/transport-requests/${rid}`);
  await page.getByTestId('reject-request-btn').click();
  await page
    .getByRole('dialog')
    .getByRole('textbox')
    .fill('Original reason stays unchanged');
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Cancel', exact: true })
    .click();
  // Switching locale uses the existing application selector without rewriting source records.
  await page.getByTestId('vt-language-selector').selectOption('hi');
  await expect(
    page.getByRole('heading', { name: 'परिवहन योजना', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'TR-DETAIL', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Original pickup gate', { exact: true }),
  ).toBeVisible();
  await page.getByTestId('reject-request-btn').click();
  await page
    .getByRole('dialog')
    .getByRole('textbox')
    .fill('Original Hindi-context reason');
  await page.keyboard.press('Escape');
  await page.getByTestId('vt-language-selector').selectOption('kn');
  await expect(
    page.getByRole('heading', { name: 'ಸಾರಿಗೆ ಯೋಜನೆ', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Original pickup gate', { exact: true }),
  ).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await audit(page);
  expect(state.writes).toEqual([]);
});
test('secondary disclosures retain road, fit and bank context without changing freight or dispatching', async ({
  page,
}) => {
  const { state } = await detailFixture(page);
  await page.goto(`/transport-requests/${rid}`);
  for (const name of [
    'Road route and gate provenance',
    'Vehicle fit and planning window',
    'Direct-bank instructions and payment records',
  ]) {
    await page.getByText(name, { exact: true }).click();
  }
  await expect(
    page.getByRole('heading', { name: 'Vehicle fit preview — no reservation' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', {
      name: 'Booked gates and directed road reference',
    }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Carrier freight bank payments' }),
  ).toBeVisible();
  await expect(page.getByTestId('estimate-total-amount')).toContainText(
    '12,345.67',
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await audit(page);
  expect(state.writes).toEqual([]);
});
