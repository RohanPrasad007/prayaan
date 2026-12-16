import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const user = '550e8400-e29b-41d4-a716-446655440021';
const buyer = '550e8400-e29b-41d4-a716-446655440022';
const seller = '550e8400-e29b-41d4-a716-446655440023';
const fleet = '550e8400-e29b-41d4-a716-446655440024';
async function fixture(
  page: Page,
  mode: 'READY' | 'AMBIGUOUS' | 'DENIED' | 'READ_FAILURE',
) {
  await page.clock.install();
  const state = {
    signedOut: false,
    sessionReads: 0,
    sessionGate: undefined as Promise<void> | undefined,
    denied: false,
    failLogout: false,
    failMe: mode === 'READ_FAILURE',
    privateReads: [] as string[],
    listingReads: [] as string[],
    authPaths: [] as string[],
  };
  const choices = [
    {
      businessId: buyer,
      businessName: 'Validated Buyer A',
      capabilities: ['BUYER'],
    },
    {
      businessId: seller,
      businessName: 'Validated Seller B',
      capabilities: ['SELLER'],
    },
  ];
  await page.addInitScript(
    ({ fleet }) => {
      localStorage.setItem('vt_active_business_id', fleet);
      localStorage.setItem(
        'vt_auth_user',
        JSON.stringify({
          userId: 'old-person',
          business: { id: fleet },
          businessName: 'Old Fleet leaked',
          businesses: [{ id: fleet, kind: 'FLEET_OWNER', status: 'ACTIVE' }],
        }),
      );
    },
    { fleet },
  );
  await page.route('**/api/**', async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      path = url.pathname;
    const headers = {
      'access-control-allow-origin': 'http://127.0.0.1:3200',
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers': 'content-type,idempotency-key,x-vt-app',
      'access-control-allow-methods': 'GET,POST,OPTIONS',
      'cache-control': 'private, no-store',
    };
    const reply = (data: unknown, status = 200) =>
      route.fulfill({
        status,
        headers,
        contentType: 'application/json',
        body: JSON.stringify(data),
      });
    if (req.method() === 'OPTIONS')
      return route.fulfill({ status: 204, headers });
    expect(req.headers()['x-vt-app']).toBe('vendor');
    if (path.startsWith('/api/auth/')) {
      state.authPaths.push(path);
      expect(path.startsWith('/api/auth/vendor/')).toBe(true);
    }
    if (path.endsWith('/get-session')) {
      state.sessionReads++;
      if (state.sessionGate) await state.sessionGate;
    }
    if (path.endsWith('/get-session'))
      return reply(
        state.signedOut
          ? null
          : {
              session: {
                id: 'vendor-fixture-session',
                userId: user,
                token: 'fixture-only',
                createdAt: '2026-12-11T00:00:00Z',
                updatedAt: '2026-12-11T00:00:00Z',
                expiresAt: '2027-12-11T00:00:00Z',
              },
              user: {
                id: user,
                name: 'Current person',
                email: 'identity@example.test',
                emailVerified: true,
                createdAt: '2026-12-11T00:00:00Z',
                updatedAt: '2026-12-11T00:00:00Z',
              },
            },
      );
    if (path.endsWith('/sign-out')) {
      if (state.failLogout)
        return reply(
          { code: 'UNAVAILABLE', message: 'Controlled logout unavailable' },
          503,
        );
      state.signedOut = true;
      return reply({ success: true });
    }
    if (path === '/api/v1/me') {
      if (state.failMe) {
        state.failMe = false;
        return reply(
          {
            error: {
              code: 'RATE_LIMITED',
              message: 'Controlled identity read unavailable',
            },
          },
          429,
        );
      }
      return reply({
        data: {
          userId: user,
          email: 'identity@example.test',
          phoneNumber: null,
          profile: {
            display_name: 'Current person',
            status: 'ACTIVE',
            created_at: '2026-12-11T00:00:00Z',
          },
          businesses: [
            {
              id: fleet,
              public_ref: 'F',
              name: 'Wrong first Fleet',
              kind: 'FLEET_OWNER',
              status: 'ACTIVE',
              role: 'OWNER',
              capabilities: ['FLEET_OPERATOR'],
            },
            ...choices.map((choice) => ({
              id: choice.businessId,
              public_ref: 'V',
              name: 'Raw membership name',
              kind: 'VENDOR',
              status: 'ACTIVE',
              role: 'MEMBER',
              capabilities: choice.capabilities,
            })),
          ],
        },
      });
    }
    if (path === '/api/v1/app-context/vendor') {
      const selected = choices.find(
        (choice) =>
          choice.businessId === url.searchParams.get('preferredBusinessId'),
      );
      if (mode === 'DENIED' || state.denied)
        return reply({
          data: {
            app: 'vendor',
            userId: user,
            displayName: 'Current person',
            state: 'ACCESS_DENIED',
            context: null,
            choices: [],
          },
        });
      if (mode === 'AMBIGUOUS' && !selected)
        return reply({
          data: {
            app: 'vendor',
            userId: user,
            displayName: 'Current person',
            state: 'AMBIGUOUS',
            context: null,
            choices,
          },
        });
      return reply({
        data: {
          app: 'vendor',
          userId: user,
          displayName: 'Current person',
          state: 'READY',
          context: selected ?? choices[0],
          choices: [],
        },
      });
    }
    if (path === '/api/v1/orders') state.privateReads.push(path);
    if (path === '/api/v1/lots/mine')
      state.listingReads.push(url.searchParams.get('businessId') ?? '');
    if (req.method() !== 'GET')
      throw Error(`Unexpected identity-fixture mutation: ${path}`);
    return reply({ data: [] });
  });
  return state;
}

test('requires the validated Vendor choice and scopes real SDK/JSON requests', async ({
  page,
}) => {
  const state = await fixture(page, 'AMBIGUOUS');
  await page.goto('http://127.0.0.1:3200/orders');
  await expect(
    page.getByRole('button', { name: 'Validated Seller B', exact: true }),
  ).toBeVisible();
  expect(state.privateReads).toEqual([]);
  await page
    .getByRole('button', { name: 'Validated Seller B', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: /User account menu/ }),
  ).toContainText('Vendor · Validated Seller B');
  await expect(page.getByText('Old Fleet leaked')).toBeHidden();
  await expect(page.getByText('Wrong first Fleet')).toBeHidden();
  await expect.poll(() => state.privateReads.length).toBeGreaterThan(0);
  expect(state.authPaths).toContain('/api/auth/vendor/get-session');
  await page.goto('http://127.0.0.1:3200/dashboard?tab=buyer');
  await expect(
    page.getByRole('heading', { name: 'Seller dashboard', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', {
      name: 'Buying',
      exact: true,
    }),
  ).toHaveCount(0);
  await expect.poll(() => state.listingReads.length).toBeGreaterThan(0);
  expect(state.listingReads.every((id) => id === seller)).toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  const scan = await new AxeBuilder({ page }).analyze();
  expect(
    scan.violations.filter((value) =>
      ['serious', 'critical'].includes(value.impact ?? ''),
    ),
  ).toEqual([]);
});
test('does not turn denied Vendor access into setup or private reads', async ({
  page,
}) => {
  const state = await fixture(page, 'DENIED');
  await page.goto('http://127.0.0.1:3200/orders');
  await expect(
    page
      .getByRole('region', { name: 'Vendor account resolution' })
      .getByRole('alert'),
  ).toContainText('not a new-business onboarding state');
  expect(state.privateReads).toEqual([]);
  await expect(page).toHaveURL('http://127.0.0.1:3200/orders');
});
test('does not promote a cached profile after429 and retries the actual resolver', async ({
  page,
}) => {
  const state = await fixture(page, 'READ_FAILURE');
  await page.goto('http://127.0.0.1:3200/orders');
  await expect(
    page
      .getByRole('region', { name: 'Vendor account resolution' })
      .getByRole('alert'),
  ).toContainText('Session verification is temporarily rate limited');
  await expect(page.getByText('Old Fleet leaked')).toBeHidden();
  const retry = page.getByRole('button', { name: 'Retry Vendor context' });
  await expect(retry).toBeDisabled();
  const before = state.sessionReads;
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  expect(state.sessionReads).toBe(before);
  await page.clock.fastForward(30000);
  await expect(retry).toBeEnabled();
  await retry.click();
  await expect(
    page.getByRole('button', { name: /User account menu/ }),
  ).toContainText('Vendor · Validated Buyer A');
});
test('clears private UI after failed scoped logout and retries revocation', async ({
  page,
}) => {
  const state = await fixture(page, 'READY');
  await page.goto('http://127.0.0.1:3200/orders');
  await page.getByRole('button', { name: /User account menu/ }).click();
  state.failLogout = true;
  await page.getByRole('menuitem', { name: 'Sign Out', exact: true }).click();
  await expect(
    page
      .getByRole('region', { name: 'Vendor account resolution' })
      .getByRole('alert'),
  ).toContainText('Private local data is cleared');
  await expect(
    page.getByRole('button', { name: /User account menu/ }),
  ).toBeHidden();
  expect(
    state.authPaths.filter((path) => path.endsWith('/sign-out')),
  ).toHaveLength(1);
  state.failLogout = false;
  await page.getByRole('button', { name: 'Retry Vendor sign-out' }).click();
  await expect(page).toHaveURL('http://127.0.0.1:3200/');
  expect(
    state.authPaths.filter((path) => path.endsWith('/sign-out')),
  ).toHaveLength(2);
});

test('slow coalesced focus checks leave the actual Vendor form usable, then revoked access clears it', async ({
  page,
}) => {
  const state = await fixture(page, 'READY');
  await page.goto('http://127.0.0.1:3200/profile');
  const input = page.getByLabel('Display name', { exact: true });
  await input.fill('Unsaved Vendor draft');
  await input.evaluate((element) =>
    element.setAttribute('data-focus-retained', 'yes'),
  );
  let finish!: () => void;
  state.sessionGate = new Promise((resolve) => {
    finish = resolve;
  });
  const before = state.sessionReads;
  await page.evaluate(() => {
    window.dispatchEvent(new Event('focus'));
    window.dispatchEvent(new Event('focus'));
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(() => state.sessionReads).toBe(before + 1);
  await expect(
    page.getByRole('region', { name: 'Vendor account resolution' }),
  ).toHaveCount(0);
  await expect(input).toBeVisible();
  await expect(input).toHaveValue('Unsaved Vendor draft');
  finish();
  state.sessionGate = undefined;
  await expect(input).toHaveAttribute('data-focus-retained', 'yes');
  await expect(input).toHaveValue('Unsaved Vendor draft');
  state.denied = true;
  await page.clock.fastForward(5000);
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(
    page
      .getByRole('region', { name: 'Vendor account resolution' })
      .getByRole('alert'),
  ).toContainText('not a new-business onboarding state');
  await expect(input).toBeHidden();
});

test('focus during a real profile write neither retires its response nor sends the write twice', async ({
  page,
}) => {
  await fixture(page, 'READY');
  let finish!: () => void;
  const gate = new Promise<void>((resolve) => {
    finish = resolve;
  });
  let writes = 0;
  await page.route('**/api/v1/me/profile', async (route) => {
    writes++;
    await gate;
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: { saved: true } }),
    });
  });
  await page.goto('http://127.0.0.1:3200/profile');
  await page
    .getByLabel('Display name', { exact: true })
    .fill('Controlled saved name');
  await page.getByRole('button', { name: 'Save display name' }).click();
  await expect.poll(() => writes).toBe(1);
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page.getByRole('button', { name: 'Saving…' })).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Vendor account resolution' }),
  ).toHaveCount(0);
  finish();
  await expect(page.getByText('Profile saved.', { exact: true })).toBeVisible();
  expect(writes).toBe(1);
  await expect(page.getByText(/Vendor session changed/)).toHaveCount(0);
});

test('background failure exposes retry and a later slow focus retry never opens unvalidated private content', async ({
  page,
}) => {
  const state = await fixture(page, 'READY');
  await page.goto('http://127.0.0.1:3200/orders');
  await expect(
    page.getByRole('button', { name: /User account menu/ }),
  ).toBeVisible();
  state.failMe = true;
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(
    page.getByRole('button', { name: 'Retry Vendor context' }),
  ).toBeVisible();
  let finish!: () => void;
  state.sessionGate = new Promise((resolve) => {
    finish = resolve;
  });
  await page.clock.fastForward(30000);
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(
    page.getByText('Resolving your authorized Vendor workspace...'),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: /User account menu/ }),
  ).toBeHidden();
  finish();
  state.sessionGate = undefined;
  await expect(
    page.getByRole('button', { name: /User account menu/ }),
  ).toContainText('Vendor · Validated Buyer A');
});

test('Vendor saved gates and real Leaflet map preserve state with autocomplete and explicit confirmation; mobile keyboard and accessibility', async ({
  page,
}) => {
  await fixture(page, 'READY');
  const saved = '550e8400-e29b-41d4-a716-446655440071';
  const created = '550e8400-e29b-41d4-a716-446655440072';
  let confirmed = false;
  const writes: Array<{ path: string; body: Record<string, unknown> }> = [];
  await page.route('**/api/v1/reference/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    await route.fulfill({
      json: {
        data: [
          {
            label: path.endsWith('/reverse-geocode')
              ? 'Map-selected loading gate'
              : 'Pune warehouse entrance',
            city: 'Pune',
            latitude: 18.52,
            longitude: 73.85,
            confidence: null,
            source: 'GEOAPIFY',
            addressVerified: false,
          },
        ],
      },
    });
  });
  await page.route('**/api/v1/businesses/*/locations**', async (route) => {
    const req = route.request(),
      path = new URL(req.url()).pathname;
    if (req.method() === 'GET')
      return route.fulfill({
        json: {
          data: [
            {
              id: saved,
              business_id: buyer,
              kind: 'PICKUP_GATE',
              current_version: 3,
              confirmation_status: 'USER_CONFIRMED',
              label: 'Controlled warehouse',
              city: 'Pune',
              address_line: 'Saved loading gate',
              latitude: '18.52',
              longitude: '73.85',
            },
            ...(confirmed
              ? [
                  {
                    id: created,
                    business_id: buyer,
                    kind: 'PICKUP_GATE',
                    current_version: 2,
                    confirmation_status: 'USER_CONFIRMED',
                    label: 'New controlled entrance',
                    city: 'Pune',
                    address_line: 'Map-selected loading gate',
                    latitude: '18.52',
                    longitude: '73.85',
                  },
                ]
              : []),
          ],
        },
      });
    writes.push({ path, body: req.postDataJSON() });
    if (path.endsWith('/confirm')) confirmed = true;
    return route.fulfill({
      json: {
        data: path.endsWith('/confirm')
          ? {
              location_id: created,
              version: 2,
              confirmation_status: 'USER_CONFIRMED',
            }
          : { id: created, location: { version: 1 } },
      },
    });
  });
  // Controlled tiles keep this test deterministic and avoid loading public OSM tiles in CI.
  await page.route('https://tile.openstreetmap.org/**', (route) =>
    route.fulfill({
      contentType: 'image/png',
      body: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6cUAAAAAASUVORK5CYII=',
        'base64',
      ),
    }),
  );
  await page.goto('http://127.0.0.1:3200/profile');
  const library = page.getByRole('region', {
    name: 'Operational gates',
    exact: true,
  });
  await expect(
    library.getByText('Controlled warehouse', { exact: true }),
  ).toBeVisible();
  await library
    .getByRole('button', { name: 'Use this location', exact: true })
    .click();
  await expect(
    library.getByRole('button', { name: 'Selected location', exact: true }),
  ).toBeVisible();
  expect(writes).toHaveLength(0);
  await library
    .getByRole('button', { name: 'Add location', exact: true })
    .click();
  await library.getByLabel('Find an address').fill('Pune warehouse');
  const suggestion = library.getByRole('button', {
    name: /Pune warehouse entrance/,
  });
  await suggestion.focus();
  await page.keyboard.press('Enter');
  await expect(
    library.getByLabel('Entrance address', { exact: true }),
  ).toHaveValue('Pune warehouse entrance');
  const map = library.getByRole('region', { name: 'Operational gate map' });
  await expect(map).toBeVisible();
  await expect(map.locator('img.leaflet-tile-loaded').first()).toBeVisible();
  await expect(
    map.getByRole('link', { name: 'OpenStreetMap', exact: true }),
  ).toBeVisible();
  await map.click({ position: { x: 120, y: 120 } });
  await expect(
    library.getByLabel('Entrance address', { exact: true }),
  ).toHaveValue('Map-selected loading gate');
  await expect(map.locator('.leaflet-marker-icon')).toHaveCount(1);
  const pinBeforeDrag = await library.getByText(/^Selected pin:/).textContent();
  const markerBox = await map.locator('.leaflet-marker-icon').boundingBox();
  if (!markerBox) throw Error('Missing gate marker');
  await page.mouse.move(markerBox.x + 12, markerBox.y + 12);
  await page.mouse.down();
  await page.mouse.move(markerBox.x + 42, markerBox.y + 32, { steps: 8 });
  await page.mouse.up();
  await expect(library.getByText(/^Selected pin:/)).not.toHaveText(
    pinBeforeDrag!,
  );
  await library
    .getByRole('button', { name: 'Save pickup location', exact: true })
    .click();
  await expect(
    library.getByRole('status').filter({ hasText: 'Location saved' }),
  ).toContainText('Location saved');
  expect(writes).toHaveLength(2);
  expect(writes[0].body).toMatchObject({
    kind: 'PICKUP_GATE',
    city: 'Pune',
    addressLine: 'Map-selected loading gate',
  });
  await page.setViewportSize({ width: 390, height: 844 });
  const scan = await new AxeBuilder({ page })
    .include('[aria-label="Operational gates"]')
    .analyze();
  expect(
    scan.violations.filter((v) =>
      ['serious', 'critical'].includes(v.impact ?? ''),
    ),
  ).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: 'tests/e2e/web/test-results/vendor-operational-gates-mobile.png',
    fullPage: true,
  });
});
