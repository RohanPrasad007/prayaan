import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
const fleet = '11111111-1111-4111-8111-111111111111',
  second = '22222222-2222-4222-8222-222222222222';
type State = 'READY' | 'AMBIGUOUS' | 'ONBOARDING_REQUIRED' | 'ACCESS_DENIED';
async function fixture(page: Page, initial: State = 'READY') {
  await page.clock.install();
  const state: {
    actor: string;
    business: string;
    name: string;
    projection: State;
    fail: boolean;
    authenticated: boolean;
    logoutFails: boolean;
    sessionGate?: Promise<void>;
    sessionReads: number;
  } = {
    actor: 'actor-a',
    business: fleet,
    name: 'Verified Fleet A',
    projection: initial,
    fail: false,
    authenticated: true,
    logoutFails: false,
    sessionReads: 0,
  };
  const calls: URL[] = [];
  await page.route('**/api/**', async (route) => {
    const request = route.request(),
      url = new URL(request.url()),
      path = url.pathname;
    expect(request.headers()['x-vt-app']).toBe('fleet');
    if (path.startsWith('/api/auth/'))
      expect(path).toMatch(/^\/api\/auth\/fleet\//);
    const headers = {
      'access-control-allow-origin': 'http://127.0.0.1:3100',
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers': 'content-type,idempotency-key,x-vt-app',
      'access-control-allow-methods': 'GET,POST,PATCH,OPTIONS',
      'cache-control': 'private, no-store',
    };
    const reply = (body: unknown, status = 200) =>
      route.fulfill({
        status,
        headers,
        contentType: 'application/json',
        body: JSON.stringify(body),
      });
    if (request.method() === 'OPTIONS')
      return route.fulfill({ status: 204, headers });
    if (path === '/api/auth/fleet/sign-out') {
      if (state.logoutFails)
        return reply({ message: 'Fleet revocation unavailable' }, 503);
      state.authenticated = false;
      return reply({ success: true });
    }
    if (path.endsWith('/get-session')) {
      state.sessionReads++;
      if (state.sessionGate) await state.sessionGate;
    }
    if (path.endsWith('/get-session') && !state.authenticated)
      return reply(null);
    if (path.endsWith('/get-session'))
      return reply({
        session: {
          id: `session-${state.actor}`,
          userId: state.actor,
          expiresAt: '2030-12-10T00:00:00Z',
          createdAt: '2026-12-10T00:00:00Z',
          updatedAt: '2026-12-10T00:00:00Z',
          token: 'controlled-fixture-only',
        },
        user: {
          id: state.actor,
          name: 'Controlled operator',
          email: 'operator@example.test',
          emailVerified: true,
          createdAt: '2026-12-10T00:00:00Z',
          updatedAt: '2026-12-10T00:00:00Z',
        },
      });
    const choice = (
      businessId = state.business,
      businessName = state.name,
    ) => ({ businessId, businessName, capabilities: ['FLEET_OPERATOR'] });
    if (path === '/api/v1/me')
      return reply({
        data: {
          userId: state.actor,
          email: 'operator@example.test',
          phoneNumber: null,
          profile: { display_name: `Profile ${state.actor}`, status: 'ACTIVE' },
          businesses: [
            {
              id: second,
              name: 'Vendor business listed first',
              kind: 'VENDOR',
              status: 'ACTIVE',
              capabilities: ['BUYER'],
            },
            {
              id: state.business,
              name: 'Untrusted membership label',
              kind: 'FLEET_OWNER',
              status: 'ACTIVE',
              capabilities: ['FLEET_OPERATOR'],
            },
          ],
        },
      });
    if (path === '/api/v1/app-context/fleet') {
      if (state.fail)
        return reply(
          { error: { message: 'Fleet resolver temporarily unavailable' } },
          503,
        );
      const selected = url.searchParams.get('preferredBusinessId');
      if (state.projection === 'AMBIGUOUS' && selected === second) {
        state.business = second;
        state.name = 'Chosen Second Fleet';
        state.projection = 'READY';
      }
      return reply({
        data: {
          app: 'fleet',
          userId: state.actor,
          displayName: `Profile ${state.actor}`,
          state: state.projection,
          context: state.projection === 'READY' ? choice() : null,
          choices:
            state.projection === 'AMBIGUOUS'
              ? [choice(fleet, 'First Fleet'), choice(second, 'Second Fleet')]
              : [],
        },
      });
    }
    calls.push(url);
    if (path === `/api/v1/businesses/${state.business}`)
      return reply({
        data: {
          id: state.business,
          name: state.name,
          kind: 'FLEET_OWNER',
          status: 'ACTIVE',
        },
      });
    if (path === '/api/v1/subscriptions/current')
      return reply({
        data: {
          id: 'subscription',
          business_id: state.business,
          status: 'ACTIVE',
        },
      });
    return reply({ data: [] });
  });
  return { state, calls };
}
test('cold restore and reload display only the authorized Fleet, with correct business API scope', async ({
  page,
}) => {
  const { calls } = await fixture(page);
  await page.goto('/vehicles');
  await expect(
    page.getByText('Fleet · Verified Fleet A', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Vendor business listed first', { exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByText('Untrusted membership label', { exact: true }),
  ).toHaveCount(0);
  await expect
    .poll(
      () => calls.filter((url) => url.pathname === '/api/v1/vehicles').length,
    )
    .toBeGreaterThan(0);
  expect(
    calls
      .filter((url) => url.searchParams.has('businessId'))
      .every((url) => url.searchParams.get('businessId') === fleet),
  ).toBe(true);
  await page.reload();
  await expect(
    page.getByText('Fleet · Verified Fleet A', { exact: true }),
  ).toBeVisible();
});
test('Fleet logout failure clears private identity, stays hidden on focus, and allows explicit revocation retry', async ({
  page,
}) => {
  const { state } = await fixture(page, 'ACCESS_DENIED');
  state.logoutFails = true;
  await page.goto('/vehicles');
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'Fleet revocation unavailable' }),
  ).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(
    page.getByText('Fleet · Verified Fleet A', { exact: true }),
  ).toHaveCount(0);
  state.logoutFails = false;
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.reload();
  await expect(page).toHaveURL(/\/login/);
});
test('ambiguous contexts require one explicit server-validated choice before private reads', async ({
  page,
}) => {
  const { calls } = await fixture(page, 'AMBIGUOUS');
  await page.goto('/vehicles');
  await expect(
    page.getByRole('heading', { name: 'Choose your Fleet workspace' }),
  ).toBeVisible();
  expect(calls.length).toBe(0);
  await page.getByRole('button', { name: 'Use Second Fleet' }).click();
  await expect(
    page.getByText('Fleet · Chosen Second Fleet', { exact: true }),
  ).toBeVisible();
  await expect
    .poll(
      () => calls.filter((url) => url.pathname === '/api/v1/vehicles').length,
    )
    .toBeGreaterThan(0);
  expect(
    calls
      .filter((url) => url.searchParams.has('businessId'))
      .every((url) => url.searchParams.get('businessId') === second),
  ).toBe(true);
});
test('denied Fleet access never becomes onboarding or an auto-created business', async ({
  page,
}) => {
  const { calls } = await fixture(page, 'ACCESS_DENIED');
  await page.goto('/vehicles');
  await expect(
    page.getByRole('heading', { name: 'Fleet workspace unavailable' }),
  ).toBeVisible();
  await expect(page.getByText(/no active Fleet membership/)).toBeVisible();
  expect(calls.length).toBe(0);
  await expect(page).toHaveURL(/\/vehicles$/);
});
test('resolver outage retries with no cached identity or private requests', async ({
  page,
}) => {
  const { state, calls } = await fixture(page);
  state.fail = true;
  await page.goto('/vehicles');
  await expect(
    page.getByRole('button', { name: 'Retry Fleet identity' }),
  ).toBeVisible();
  expect(calls.length).toBe(0);
  await expect(
    page.getByText('Fleet · Verified Fleet A', { exact: true }),
  ).toHaveCount(0);
  state.fail = false;
  await page.getByRole('button', { name: 'Retry Fleet identity' }).click();
  await expect(
    page.getByText('Fleet · Verified Fleet A', { exact: true }),
  ).toBeVisible();
});
test('account replacement revalidates identity and clears the old Header; mobile ambiguity is accessible', async ({
  page,
}) => {
  const { state } = await fixture(page);
  await page.goto('/vehicles');
  await expect(
    page.getByText('Fleet · Verified Fleet A', { exact: true }),
  ).toBeVisible();
  state.actor = 'actor-b';
  state.business = second;
  state.name = 'Verified Fleet B';
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(
    page.getByText('Fleet · Verified Fleet B', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Fleet · Verified Fleet A', { exact: true }),
  ).toHaveCount(0);
  state.projection = 'AMBIGUOUS';
  await page.clock.fastForward(5000);
  await page.evaluate(() => {
    localStorage.removeItem('vt:fleet:workspace:actor-b');
    window.dispatchEvent(new Event('focus'));
  });
  await expect(
    page.getByRole('heading', { name: 'Choose your Fleet workspace' }),
  ).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  const result = await new AxeBuilder({ page }).analyze();
  expect(
    result.violations.filter((v) =>
      ['serious', 'critical'].includes(v.impact || ''),
    ),
  ).toEqual([]);
});

test('pending Fleet OTP survives focus and reload before verification', async ({
  page,
  context,
}) => {
  const { state } = await fixture(page);
  state.authenticated = false;
  const submissions: unknown[] = [];
  await page.route(
    '**/api/auth/fleet/email-otp/send-verification-otp',
    (route) => route.fulfill({ json: { success: true } }),
  );
  await page.route('**/api/auth/fleet/sign-in/email-otp', async (route) => {
    submissions.push(route.request().postDataJSON());
    if (submissions.length === 1) {
      await route.fulfill({
        status: 400,
        json: { message: 'Controlled invalid code' },
      });
      return;
    }
    state.authenticated = true;
    await route.fulfill({
      json: {
        user: { id: state.actor, email: 'operator@example.test' },
        session: {
          id: 'controlled-otp-session',
          userId: state.actor,
          expiresAt: '2030-12-10T00:00:00Z',
        },
      },
    });
  });
  await page.goto('/login');
  await page.getByLabel(/email address/i).fill('operator@example.test');
  await page.getByRole('button', { name: 'Send code', exact: true }).click();
  await expect(page).toHaveURL(/verify-otp/);
  await expect(page.getByRole('textbox')).toHaveCount(6);
  const emailTab = await context.newPage();
  await emailTab.goto('about:blank');
  await page.bringToFront();
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('fleet_login_email')))
    .toBe('operator@example.test');
  await page.reload();
  await expect(page.getByRole('textbox')).toHaveCount(6);
  for (let index = 0; index < 6; index++)
    await page
      .getByRole('textbox')
      .nth(index)
      .fill(String(index + 1));
  await page.getByRole('button', { name: /verify & confirm/i }).click();
  await expect.poll(() => submissions.length).toBe(1);
  expect(submissions[0]).toMatchObject({
    email: 'operator@example.test',
    otp: '123456',
  });
  await expect(
    page.getByRole('alert').filter({ hasText: 'Controlled invalid code' }),
  ).toBeVisible();
  await expect(page.getByText(/Email address is missing/)).toHaveCount(0);
  await page.getByRole('button', { name: /verify & confirm/i }).click();
  await expect.poll(() => submissions.length).toBe(2);
  expect(submissions[1]).toMatchObject({
    email: 'operator@example.test',
    otp: '123456',
  });
  await expect(
    page.getByText('Fleet · Verified Fleet A', { exact: true }),
  ).toBeVisible({ timeout: 10000 });
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('fleet_login_email')))
    .toBeNull();
  await emailTab.close();
});

test('focus revalidation preserves the actual registration form without initialization flashes or overlapping restores', async ({
  page,
}) => {
  const { state } = await fixture(page);
  await page.goto('/vehicles/add');
  const plate = page.getByPlaceholder('e.g. OD-02-EF-5521');
  await expect(plate).toBeVisible();
  await plate.fill('OD-02-EF-5521');
  await plate.evaluate((element) =>
    element.setAttribute('data-focus-preserved', 'yes'),
  );
  await page.evaluate(() => {
    const events: string[] = [];
    (
      window as unknown as { focusInitializationEvents: string[] }
    ).focusInitializationEvents = events;
    new MutationObserver(() => {
      if (
        document.querySelector('[data-testid="initial-session-loading-screen"]')
      )
        events.push('initialization');
    }).observe(document.body, { childList: true, subtree: true });
  });
  let finish!: () => void;
  state.sessionGate = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const reads = state.sessionReads;
  await page.evaluate(() => {
    window.dispatchEvent(new Event('focus'));
    window.dispatchEvent(new Event('focus'));
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(() => state.sessionReads).toBe(reads + 1);
  await expect(plate).toHaveValue('OD-02-EF-5521');
  await expect(plate).toHaveAttribute('data-focus-preserved', 'yes');
  await expect(page.getByTestId('initial-session-loading-screen')).toHaveCount(
    0,
  );
  const refreshed = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === '/api/v1/app-context/fleet',
  );
  finish();
  await refreshed;
  await expect(plate).toHaveValue('OD-02-EF-5521');
  await expect(plate).toHaveAttribute('data-focus-preserved', 'yes');
  expect(
    await page.evaluate(
      () =>
        (window as unknown as { focusInitializationEvents: string[] })
          .focusInitializationEvents,
    ),
  ).toEqual([]);
  state.sessionGate = undefined;
  state.fail = true;
  await page.clock.fastForward(5000);
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(
    page.getByRole('button', { name: 'Retry Fleet identity' }),
  ).toBeVisible();
  await expect(plate).toHaveCount(0);
  state.fail = false;
  await page.getByRole('button', { name: 'Retry Fleet identity' }).click();
  await expect(plate).toBeVisible();
});

test('document decisions revalidate without resetting upload fields and replacement does not inherit history', async ({
  page,
}) => {
  await fixture(page);
  const vehicle = '33333333-3333-4333-8333-333333333333';
  let decision = 'MANUALLY_REVIEWED';
  let replacement = false;
  let reads = 0;
  await page.route('**/api/v1/vehicles**', (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        data: route.request().url().includes(`/vehicles/${vehicle}`)
          ? {
              id: vehicle,
              owner_business_id: fleet,
              registration_number: 'MH01AB1234',
              body_type: 'CLOSED_CONTAINER',
              status: 'AVAILABLE',
              verification_status: 'PENDING',
            }
          : [
              {
                id: vehicle,
                owner_business_id: fleet,
                registration_number: 'MH01AB1234',
                body_type: 'CLOSED_CONTAINER',
                status: 'AVAILABLE',
                verification_status: 'PENDING',
              },
            ],
      }),
    }),
  );
  await page.route('**/api/v1/documents?*', (route) => {
    reads++;
    expect(new URL(route.request().url()).searchParams.get('businessId')).toBe(
      fleet,
    );
    const state = {
      submissionStatus: 'PENDING_REVIEW',
      isLatestSubmission: !replacement,
      manualReview: {
        decision,
        reason: 'Unreadable certificate; upload a clear scan',
        reviewedAt: '2026-12-11T12:00:00Z',
        expiresOn: decision === 'MANUALLY_REVIEWED' ? '2030-12-31' : null,
        expired: false,
      },
      entityApproval: {
        status: 'PENDING',
        documentsCurrent: false,
        ready: false,
        blockers: ['Independent Admin entity approval required'],
      },
      officialVerification: false,
    };
    const doc = {
      id: '44444444-4444-4444-8444-444444444444',
      entityId: vehicle,
      kind: 'REGISTRATION_CERTIFICATE',
      fileName: 'current.pdf',
      mimeType: 'application/pdf',
      status: 'PENDING_REVIEW',
      uploadedAt: '2026-12-11T12:00:00Z',
      createdAt: '2026-12-11T12:00:00Z',
      reviewState: state,
    };
    return route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        data: replacement
          ? [
              {
                ...doc,
                id: '55555555-5555-4555-8555-555555555555',
                fileName: 'replacement.pdf',
                createdAt: '2026-12-12T12:00:00Z',
                reviewState: {
                  ...state,
                  isLatestSubmission: true,
                  manualReview: null,
                },
              },
              doc,
            ]
          : [doc],
      }),
    });
  });
  await page.goto(`/vehicles/${vehicle}/upload`);
  const input = page.getByLabel('Document Number', { exact: true });
  await input.fill('UNSAVED-NUMBER');
  await expect(page.getByText(/Entity approval: PENDING/)).toBeVisible();
  const before = reads;
  decision = 'REJECTED';
  await page.evaluate(() => {
    window.dispatchEvent(new Event('focus'));
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(() => reads).toBeGreaterThan(before);
  await expect(
    page.getByRole('button', { name: 'Upload replacement', exact: true }),
  ).toBeVisible();
  await expect(input).toHaveValue('UNSAVED-NUMBER');
  await expect(page.getByTestId('initial-session-loading-screen')).toHaveCount(
    0,
  );
  replacement = true;
  await page.getByRole('button', { name: 'Refresh review status' }).click();
  await expect(
    page.getByText('replacement.pdf', { exact: true }),
  ).toBeVisible();
  await expect(page.getByText('0 / 4 MANUALLY REVIEWED')).toBeVisible();
  await expect(input).toHaveValue('UNSAVED-NUMBER');
});
