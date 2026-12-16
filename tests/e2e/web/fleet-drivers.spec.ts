import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { fixture } from './helpers/fleet-identity';
const biz = '11111111-1111-4111-8111-111111111111',
  id = '66666666-6666-4666-8666-666666666666',
  aid = '44444444-4444-4444-8444-444444444444';
async function driversFixture(page: Page) {
  const identity = await fixture(page);
  const state = {
    failRoster: false,
    failAssignments: false,
    failCode: false,
    wrongOwner: false,
    failVehicles: false,
    writes: [] as string[],
    rows: [
      {
        id,
        owner_business_id: biz,
        public_ref: 'DRV-Original-001',
        full_name: 'Original Driver',
        phone_e164: '+919876543210',
        email: 'driver@example.test',
        status: 'PENDING_ACTIVATION',
        duty_status: 'off_duty',
        kyc_status: 'REJECTED',
        created_at: '2026-12-14T00:00:00Z',
      },
      {
        id: '77777777-7777-4777-8777-777777777777',
        owner_business_id: biz,
        full_name: 'Second Driver',
        status: 'ACTIVE',
        duty_status: 'on_duty',
        kyc_status: 'APPROVED',
        created_at: '2026-12-13T00:00:00Z',
      },
    ],
    assignments: [
      {
        id: aid,
        owner_business_id: biz,
        driver_id: id,
        driver_name: 'Original Driver',
        trip_id: '33333333-3333-4333-8333-333333333333',
        status: 'IN_PROGRESS',
        public_ref: 'ASN-Original-001',
      },
    ],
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
                  code: 'CONTROLLED_UNAVAILABLE',
                  message: 'Controlled request unavailable',
                },
              },
        ),
      });
    if (path === '/api/v1/drivers' && method === 'GET')
      return reply(state.rows, state.failRoster ? 503 : 200);
    if (path === `/api/v1/drivers/${id}` && method === 'GET')
      return reply({
        ...state.rows[0],
        owner_business_id: state.wrongOwner
          ? '22222222-2222-4222-8222-222222222222'
          : biz,
      });
    if (path === '/api/v1/drivers' && method === 'POST') {
      state.writes.push(path);
      const data = route.request().postDataJSON();
      const row = {
        ...state.rows[0],
        id: '88888888-8888-4888-8888-888888888888',
        full_name: data.fullName,
        phone_e164: data.phoneNumber,
        email: data.email,
      };
      state.rows.push(row);
      return reply(row);
    }
    if (path === `/api/v1/drivers/${id}/email` && method === 'PATCH') {
      state.writes.push(path);
      state.rows[0].email = route.request().postDataJSON().email;
      return reply({ id, email: state.rows[0].email });
    }
    if (path === '/api/v1/assignments')
      return reply(state.assignments, state.failAssignments ? 503 : 200);
    if (path === '/api/v1/vehicles')
      return reply([], state.failVehicles ? 503 : 200);
    if (path === `/api/v1/drivers/${id}/kyc-documents`)
      return reply({
        driverId: id,
        kycStatus: state.rows[0].kyc_status,
        documents: [],
      });
    if (path.startsWith('/api/v1/verification-feedback/DRIVER/'))
      return reply({
        status: 'REJECTED',
        decision: 'REJECT',
        reason: 'Original document is unreadable',
        decidedAt: '2026-12-14T00:00:00Z',
        officialVerification: false,
      });
    if (path.endsWith('/activation-code')) {
      state.writes.push(path);
      return reply(
        { code: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', expiresInHours: 24 },
        state.failCode ? 409 : 200,
      );
    }
    return route.fallback();
  });
  return { ...identity, state };
}
test('driver roster and profile controlled visual baseline', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await driversFixture(page);
  const phase = process.env.VT_DRIVERS_SCREENSHOTS ?? 'after';
  for (const [name, url] of [
    ['list', '/drivers'],
    ['detail', `/drivers/${id}`],
  ]) {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(url);
    await expect(
      page.getByTestId(name === 'list' ? 'drivers-page' : 'driver-detail-page'),
    ).toBeVisible();
    await page.screenshot({
      path: `../output/fleet-drivers/${phase}-${name}-desktop.png`,
      fullPage: true,
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({
      path: `../output/fleet-drivers/${phase}-${name}-mobile.png`,
      fullPage: true,
    });
  }
});

async function audit(page: Page, testId: string) {
  const result = await new AxeBuilder({ page })
    .include(`[data-testid="${testId}"]`)
    .analyze();
  expect(result.violations).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
}
test('roster separates activation, KYC, duty and assignment with one next action and missing contacts', async ({
  page,
}) => {
  const { state } = await driversFixture(page);
  await page.goto('/drivers');
  const row = page.getByTestId(`driver-row-${id}`);
  await expect(row).toContainText('Activation pending');
  await expect(row).toContainText('Rejected');
  await expect(row).toContainText('On trip');
  await expect(
    row.getByRole('link', { name: /Review active assignment/ }).first(),
  ).toHaveAttribute('href', `/assignments/${aid}`);
  await page.getByTestId('filter-tab-available').click();
  await expect(page.getByText('Second Driver', { exact: true })).toBeVisible();
  await expect(page.getByText('Original Driver', { exact: true })).toHaveCount(
    0,
  );
  await expect(page.getByTestId('drivers-table')).toContainText('Not recorded');
  await page.getByTestId('driver-search-input').fill('no-match');
  await expect(page.getByTestId('drivers-table')).toHaveCount(0);
  await page
    .getByRole('button', { name: 'Clear search and filters' })
    .first()
    .click();
  await expect(row).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await audit(page, 'drivers-page');
  expect(state.writes).toHaveLength(0);
});
test('activation has actual server expiry, honest copy feedback and no optimistic activation after a conflict', async ({
  page,
}) => {
  const { state } = await driversFixture(page);
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: () => Promise.reject(Error('Clipboard denied')) },
    }),
  );
  await page.goto(`/drivers/${id}`);
  await page.getByTestId('generate-activation-code-btn').click();
  await expect(page.getByTestId('driver-activation-code')).toContainText(
    'AAAA AAAA',
  );
  await expect(page.getByText(/Issued for 24 hours/)).toBeVisible();
  await page.getByTestId('copy-activation-code-btn').click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'Could not copy.' }),
  ).toBeVisible();
  await expect(page.getByTestId('copied-indicator')).toHaveCount(0);
  state.failCode = true;
  await page.getByTestId('regenerate-activation-code-btn').click();
  await expect(
    page
      .getByRole('alert')
      .filter({ hasText: 'Activation could not be confirmed.' }),
  ).toBeVisible();
  await expect(page.getByTestId('driver-activation-code')).toHaveCount(0);
  await expect(page.getByTestId('driver-app-status-badge')).toHaveText(
    'Activation pending',
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await audit(page, 'driver-detail-page');
  expect(state.writes).toHaveLength(2);
});
test('email edit preserves complete profile after a real partial response', async ({
  page,
}) => {
  const { state } = await driversFixture(page);
  await page.goto(`/drivers/${id}`);
  await page.getByTestId('edit-email-btn').click();
  await page.getByTestId('edit-email-input').fill('changed@example.test');
  await page.getByTestId('save-email-btn').click();
  await expect(page.getByTestId('driver-email-display')).toHaveText(
    'changed@example.test',
  );
  await expect(
    page.getByRole('heading', { name: 'Original Driver', exact: true }),
  ).toBeVisible();
  await expect(page.getByTestId('driver-app-status-badge')).toHaveText(
    'Activation pending',
  );
  expect(state.writes).toEqual([`/api/v1/drivers/${id}/email`]);
  await audit(page, 'driver-detail-page');
});
test('active account and completed assignments do not imply on trip or current device binding', async ({
  page,
}) => {
  const { state } = await driversFixture(page);
  state.rows[0].status = 'ACTIVE';
  state.rows[0].duty_status = 'off_duty';
  state.rows[0].kyc_status = 'APPROVED';
  state.assignments[0].status = 'COMPLETED';
  await page.goto(`/drivers/${id}`);
  await expect(page.getByTestId('driver-app-status-badge')).toHaveText(
    'Account activated',
  );
  await expect(page.getByTestId('generate-activation-code-btn')).toHaveCount(0);
  await expect(page.getByTestId('edit-email-btn')).toHaveCount(0);
  await expect(
    page.getByText('No active assignment returned', { exact: true }),
  ).toBeVisible();
  await expect(page.getByTestId('driver-bound-msg')).toContainText(
    'current device session',
  );
  await audit(page, 'driver-detail-page');
  expect(state.writes).toHaveLength(0);
});
test('optional read failures retain profile, denial hides foreign details, and roster retries', async ({
  page,
}) => {
  const { state } = await driversFixture(page);
  state.failAssignments = true;
  state.failVehicles = true;
  await page.goto(`/drivers/${id}`);
  await expect(
    page.getByRole('heading', { name: 'Original Driver', exact: true }),
  ).toBeVisible();
  await expect(page.getByTestId('save-association-btn')).toBeDisabled();
  await expect(
    page.getByText('Assignment check unavailable or incomplete'),
  ).toBeVisible();
  state.wrongOwner = true;
  await page.getByRole('button', { name: 'Refresh profile' }).first().click();
  await expect(page.getByTestId('driver-detail-page')).toHaveCount(0);
  await expect(
    page.getByText(/identity or business could not be confirmed/),
  ).toBeVisible();
  state.failRoster = true;
  await page.goto('/drivers');
  await expect(
    page
      .getByRole('alert')
      .filter({ hasText: 'Driver roster could not be loaded' }),
  ).toBeVisible();
  state.failRoster = false;
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(
    page.getByText('Original Driver', { exact: true }),
  ).toBeVisible();
  expect(state.writes).toHaveLength(0);
});
test('registers once and presents the returned activation code in its focused dialog', async ({
  page,
}) => {
  const { state } = await driversFixture(page);
  await page.goto('/drivers');
  await page.getByTestId('register-driver-btn').click();
  await expect(page.getByTestId('driver-fullname-input')).toBeFocused();
  await page.getByTestId('driver-fullname-input').fill('New Driver');
  await page.getByTestId('driver-phone-input').fill('9876543211');
  await page.getByTestId('driver-email-input').fill('new@example.test');
  await page.getByTestId('submit-driver-btn').click();
  await expect(page.getByTestId('activation-code-card-modal')).toBeVisible();
  await expect(page.getByTestId('activation-code-card-modal')).toContainText(
    'New Driver',
  );
  await expect(page.getByTestId('driver-activation-code')).toContainText(
    'AAAA AAAA',
  );
  expect(state.writes).toEqual([
    '/api/v1/drivers',
    '/api/v1/drivers/88888888-8888-4888-8888-888888888888/activation-code',
  ]);
});

test('registration dialog traps keyboard focus, scrolls on mobile and returns focus after cancel', async ({
  page,
}) => {
  await driversFixture(page);
  await page.goto('/drivers');
  await page.setViewportSize({ width: 390, height: 650 });
  await page.getByTestId('register-driver-btn').click();
  const dialog = page.getByRole('dialog');
  await expect(page.getByTestId('driver-fullname-input')).toBeFocused();
  for (let i = 0; i < 9; i++) {
    await page.keyboard.press('Tab');
    expect(
      await dialog.evaluate((element) =>
        element.contains(document.activeElement),
      ),
    ).toBe(true);
  }
  const results = await new AxeBuilder({ page })
    .include('[role="dialog"]')
    .analyze();
  expect(results.violations).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page.getByTestId('register-driver-btn')).toBeFocused();
});
