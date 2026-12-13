import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
const businessId = '550e8400-e29b-41d4-a716-446655440001';
const userId = '550e8400-e29b-41d4-a716-446655440002';
const ids = [
  '550e8400-e29b-41d4-a716-446655440003',
  '550e8400-e29b-41d4-a716-446655440004',
];
async function installFixture(page: Page, role = 'OWNER') {
  const bases = ids.map((id, i) => ({
    id,
    kind: 'OPERATING_BASE',
    current_version: 2,
    version: 2,
    label: `Warehouse gate ${i + 1}`,
    city: 'Jaipur',
    pin_code: '302001',
    address_line: `Warehouse Gate ${i + 1}`,
    latitude: 26.9 + i / 100,
    longitude: 75.8 + i / 100,
    confirmation_status: 'USER_CONFIRMED',
  }));
  let corridors: any[] = [],
    previewCalls = 0,
    creates = 0,
    confirms = 0;
  let created: any;
  const me = {
    userId,
    email: 'fleet-browser@example.test',
    profile: { display_name: 'Fleet browser fixture' },
    businesses: [
      {
        id: businessId,
        name: 'Browser Fixture Fleet',
        kind: 'FLEET_OWNER',
        status: 'ACTIVE',
        role,
        capabilities: ['FLEET_OPERATOR'],
      },
    ],
  };
  await page.route('**/api/**', async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      path = url.pathname,
      method = req.method();
    const headers = {
      'access-control-allow-origin': 'http://127.0.0.1:3100',
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers': 'content-type,idempotency-key,x-vt-app',
      'access-control-allow-methods': 'GET,POST,PATCH,DELETE,OPTIONS',
      'cache-control': 'private, no-store',
    };
    const reply = (data: unknown, status = 200) =>
      route.fulfill({
        status,
        headers,
        contentType: 'application/json',
        body: JSON.stringify(data),
      });
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (path.endsWith('/get-session'))
      return reply({
        session: {
          id: 'browser-fixture-session',
          userId,
          expiresAt: '2027-12-10T10:00:00Z',
          createdAt: '2026-12-10T10:00:00Z',
          updatedAt: '2026-12-10T10:00:00Z',
          token: 'fixture-only',
        },
        user: {
          id: userId,
          name: 'Fleet browser fixture',
          email: me.email,
          emailVerified: true,
          createdAt: '2026-12-10T10:00:00Z',
          updatedAt: '2026-12-10T10:00:00Z',
        },
      });
    if (path === '/api/v1/app-context/fleet')
      return reply({
        data: {
          app: 'fleet',
          userId,
          displayName: 'Fleet browser fixture',
          state: 'READY',
          context: {
            businessId,
            businessName: 'Browser Fixture Fleet',
            capabilities: ['FLEET_OPERATOR'],
          },
          choices: [],
        },
      });
    if (path === '/api/v1/me') return reply({ data: me });
    if (
      path === `/api/v1/businesses/${businessId}/locations` &&
      method === 'GET'
    )
      return reply({ data: bases });
    if (
      path === `/api/v1/businesses/${businessId}/locations` &&
      method === 'POST'
    ) {
      creates++;
      created = {
        ...req.postDataJSON(),
        id: '550e8400-e29b-41d4-a716-446655440005',
        current_version: 1,
        version: 1,
        confirmation_status: 'UNCONFIRMED',
      };
      return reply({ data: { id: created.id, location: { version: 1 } } }, 201);
    }
    if (path.endsWith('/confirm') && method === 'POST') {
      confirms++;
      if (confirms === 1)
        return reply(
          {
            error: {
              code: 'TEMPORARY',
              message: 'Controlled confirmation interrupted',
            },
          },
          503,
        );
      bases.push({
        ...created,
        current_version: 2,
        version: 2,
        confirmation_status: 'USER_CONFIRMED',
        address_line: created.addressLine,
      });
      return reply({ data: { version: 2 } });
    }
    if (path === '/api/v1/fleet/corridors' && method === 'GET') {
      expect(url.searchParams.get('businessId')).toBe(businessId);
      return reply({ data: corridors });
    }
    if (path === '/api/v1/fleet/corridors' && method === 'POST') {
      const input = req.postDataJSON();
      expect(input.fleetBusinessId).toBe(businessId);
      expect(input.origin).toEqual({ locationId: ids[0], version: 2 });
      expect(input.destination).toEqual({ locationId: ids[1], version: 2 });
      expect(input.radiusM).toBe(1000);
      corridors = [
        {
          id: '550e8400-e29b-41d4-a716-446655440006',
          version: 1,
          origin_city: 'jaipur',
          destination_city: 'jaipur',
          origin_location: bases[0],
          destination_location: bases[1],
          origin_location_id: ids[0],
          destination_location_id: ids[1],
          origin_location_version: 2,
          destination_location_version: 2,
          origin_current_version: 2,
          destination_current_version: 2,
          radius_m: 1000,
        },
      ];
      return reply({ data: corridors[0] }, 201);
    }
    if (path.endsWith('/road-route')) {
      previewCalls++;
      return reply({
        data:
          previewCalls === 1
            ? { status: 'UNAVAILABLE', reason: 'PROVIDER_UNAVAILABLE' }
            : {
                status: 'AVAILABLE',
                distanceM: 12345,
                durationSeconds: 1200,
                provider: 'GEOAPIFY',
                profile: 'drive',
                observedAt: '2026-12-10T10:00:00Z',
                geometry: {
                  type: 'LineString',
                  coordinates: [
                    [75.8, 26.9],
                    [75.81, 26.91],
                  ],
                },
              },
      });
    }
    if (path.startsWith('/api/v1/fleet/corridors/') && method === 'DELETE') {
      expect(url.searchParams.get('businessId')).toBe(businessId);
      expect(url.searchParams.get('expectedVersion')).toBe('1');
      corridors = [];
      return route.fulfill({ status: 204, headers });
    }
    if (path.includes('/notifications/unread-count'))
      return reply({ data: { count: 0 } });
    return reply({ data: [] });
  });
  return { counts: () => ({ creates, confirms, previewCalls }) };
}
test('Fleet owner confirms a base, distinguishes same-PIN directed gates and handles unavailable road data', async ({
  page,
}) => {
  const fixture = await installFixture(page);
  await page.goto('/service-areas');
  await expect(
    page.getByRole('heading', {
      name: 'Operating bases and service corridors',
    }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Add operating base' }),
  ).toBeVisible();
  expect(fixture.counts().previewCalls).toBe(0);
  await page.getByLabel('Origin operating base').selectOption(ids[0]);
  await page.getByLabel('Destination operating base').selectOption(ids[1]);
  await page
    .getByLabel('Straight-line endpoint coverage radius (km)')
    .fill('1');
  await page.getByLabel(/I reviewed the exact gates/).check();
  await page
    .getByRole('button', { name: 'Save corridor', exact: true })
    .click();
  await expect(page.getByText(/Corridor version 1/)).toBeVisible();
  await page
    .getByRole('button', { name: 'Load directed road geometry' })
    .click();
  await expect(
    page.getByRole('status').filter({ hasText: 'PROVIDER_UNAVAILABLE' }),
  ).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Interactive road route map' }),
  ).toHaveCount(0);
  await page.getByRole('button', { name: 'Retry road calculation' }).click();
  await expect(page.getByText(/12.35 km directed road distance/)).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Interactive road route map' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Add operating base' }).click();
  for (const [label, value] of [
    ['Base / gate name', 'Warehouse gate 3'],
    ['City', 'Jaipur'],
    ['Exact operating gate address', 'Warehouse Gate 3'],
    ['Gate latitude', '26.92'],
    ['Gate longitude', '75.82'],
  ])
    await page.getByLabel(label, { exact: true }).fill(value);
  await page.getByLabel(/I checked the exact operating gate/).check();
  await page
    .getByRole('button', { name: 'Save and confirm operational base' })
    .click();
  await expect(
    page
      .getByRole('alert')
      .filter({ hasText: 'Controlled confirmation interrupted' }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Save and confirm operational base' })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Warehouse gate 3 · version 2' }),
  ).toBeVisible();
  expect(fixture.counts().creates).toBe(1);
  expect(fixture.counts().confirms).toBe(2);
  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(axe.violations).toEqual([]);
  await page
    .getByRole('button', { name: 'Remove corridor', exact: true })
    .click();
  await expect(
    page.getByRole('alertdialog', { name: 'Confirm corridor removal' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Keep corridor' }).click();
  await expect(page.getByText(/Corridor version 1/)).toBeVisible();
  await page
    .getByRole('button', { name: 'Remove corridor', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Confirm corridor removal', exact: true })
    .click();
  await expect(page.getByText(/No service corridors configured/)).toBeVisible();
});
test('Fleet member sees operating coverage without owner mutation controls', async ({
  page,
}) => {
  await installFixture(page, 'MEMBER');
  await page.goto('/service-areas');
  await expect(
    page.getByText('Read-only until active owner membership is confirmed.'),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Warehouse gate 1 · version 2' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Add operating base' }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Save corridor', exact: true }),
  ).toHaveCount(0);
});

for (const width of [1280, 390])
  test(`Fleet saved multi-stop map, refresh and keyboard controls (${width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await installFixture(page);
    const assignment = '550e8400-e29b-41d4-a716-446655440020',
      trip = '550e8400-e29b-41d4-a716-446655440021';
    const gates = [
      { city: 'Bhiwandi', latitude: 19.3, longitude: 73.05 },
      { city: 'Sachin', latitude: 21.08, longitude: 72.88 },
      { city: 'Vadodara', latitude: 22.3, longitude: 73.18 },
      { city: 'Changodar', latitude: 22.92, longitude: 72.44 },
    ];
    let version = 8,
      reads = 0,
      writes = 0;
    await page.route('**/api/v1/**', async (route) => {
      const req = route.request(),
        path = new URL(req.url()).pathname;
      const headers = {
        'access-control-allow-origin': 'http://127.0.0.1:3100',
        'access-control-allow-credentials': 'true',
        'access-control-allow-headers': 'content-type,x-vt-app,idempotency-key',
        'access-control-allow-methods': 'GET,OPTIONS',
      };
      if (req.method() === 'OPTIONS')
        return route.fulfill({ status: 204, headers });
      if (req.method() !== 'GET') writes++;
      const data =
        path === `/api/v1/assignments/${assignment}`
          ? {
              id: assignment,
              trip_id: trip,
              status: 'ACKNOWLEDGED',
              milestones: [],
              driver_name: 'Controlled driver',
              vehicle_registration: 'GJ01TEST',
              assigned_at: '2026-12-12T12:00:00Z',
            }
          : path === `/api/v1/trips/${trip}`
            ? (() => {
                reads++;
                const points =
                  version === 10
                    ? [
                        ...gates,
                        ...[1, 2, 3].map((n) => ({
                          city: `Extra gate ${n}`,
                          latitude: 22.92 + n / 100,
                          longitude: 72.44 + n / 100,
                        })),
                      ]
                    : version === 8
                      ? gates
                      : gates.slice(1);
                return {
                  id: trip,
                  owner_business_id: businessId,
                  version,
                  status: 'IN_PROGRESS',
                  consignments: [],
                  events: [],
                  stops: points.map((p, i) => ({
                    id: `stop-${version}-${i}`,
                    sequence: i,
                    kind: i ? 'DROP' : 'PICKUP',
                    address: {
                      ...p,
                      address: `${p.city} controlled gate`,
                      sourceLocationVersion: 1,
                    },
                  })),
                  legs: points.slice(1).map((p, i) => ({
                    id: `leg-${version}-${i}`,
                    sequence: i,
                    source: 'ROAD_PROVIDER',
                    distance_m: 100000,
                    duration_seconds: 3600,
                    road_provider: 'GEOAPIFY',
                    road_profile: 'drive',
                    road_observed_at: '2026-12-12T12:00:00Z',
                    route_version: version,
                    road_geometry: {
                      type: 'LineString',
                      coordinates:
                        version === 10 && i === 0
                          ? Array.from({ length: 4077 }, (_, step) => [
                              points[i].longitude +
                                ((p.longitude - points[i].longitude) * step) /
                                  4076,
                              points[i].latitude +
                                ((p.latitude - points[i].latitude) * step) /
                                  4076,
                            ])
                          : [
                              [points[i].longitude, points[i].latitude],
                              [p.longitude, p.latitude],
                            ],
                    },
                  })),
                };
              })()
            : undefined;
      if (data !== undefined)
        return route.fulfill({
          headers,
          contentType: 'application/json',
          body: JSON.stringify({ data }),
        });
      return route.fallback();
    });
    // Desktop uses the real public tile service; mobile exercises a controlled outage.
    if (width === 390)
      await page.route('https://tile.openstreetmap.org/**', (route) =>
        route.abort(),
      );
    await page.goto(`/assignments/${assignment}`);
    const map = page.getByRole('region', {
      name: 'Interactive road route map',
    });
    await expect(map).toBeVisible();
    await expect(map.locator('.leaflet-marker-icon')).toHaveCount(4);
    await expect(map.locator('.leaflet-overlay-pane path')).toHaveCount(3);
    await expect(
      page
        .getByRole('list', { name: 'Ordered route stops' })
        .getByRole('listitem'),
    ).toHaveCount(4);
    const fit = page.getByRole('button', { name: 'Fit route', exact: true });
    await expect(fit).toBeEnabled();
    await fit.focus();
    await page.keyboard.press('Enter');
    const outline = map.locator('.leaflet-overlay-pane');
    await map.getByRole('button', { name: 'Zoom in', exact: true }).click();
    await map.focus();
    await page.keyboard.press('ArrowRight');
    await fit.click();
    if (width === 1280) {
      await expect
        .poll(() => map.locator('.leaflet-tile-loaded').count(), {
          timeout: 15000,
        })
        .toBeGreaterThan(0);
      await page.screenshot({
        path: '../output/fleet-interactive-map-desktop.png',
        fullPage: false,
      });
    } else {
      await expect(page.getByText(/Street tiles unavailable/)).toBeVisible();
      await expect(outline.locator('path')).toHaveCount(3);
    }
    const stableReads = reads;
    await fit.click();
    expect(reads).toBe(stableReads);
    expect(writes).toBe(0);
    version = 10;
    await page
      .getByRole('button', { name: 'Refresh route', exact: true })
      .click();
    await expect(map.locator('.leaflet-marker-icon')).toHaveCount(7);
    await expect(outline.locator('path')).toHaveCount(6);
    await expect(
      page.getByText(/600.00 km directed road distance/),
    ).toBeVisible();
    await expect(
      page.getByText(/geometry display budget was exceeded/),
    ).toHaveCount(0);
    version = 9;
    await page
      .getByRole('button', { name: 'Refresh route', exact: true })
      .click();
    await expect(map.locator('.leaflet-marker-icon')).toHaveCount(3);
    await expect(outline.locator('path')).toHaveCount(2);
    await expect(
      page.getByRole('list', { name: 'Ordered route stops' }),
    ).not.toContainText('Bhiwandi');
    await expect(
      page.getByText(/300.00 km directed road distance/),
    ).toHaveCount(0);
    await expect(
      page.getByText(/200.00 km directed road distance/),
    ).toBeVisible();
    await page.setViewportSize({
      width: width === 390 ? 760 : 800,
      height: 900,
    });
    await fit.click();
    const violations = (
      await new AxeBuilder({ page })
        .include('[aria-label="Road source and geometry"]')
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
    ).violations;
    expect(violations).toEqual([]);
    expect(writes).toBe(0);
  });
