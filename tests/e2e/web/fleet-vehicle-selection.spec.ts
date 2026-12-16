import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { fixture } from './helpers/fleet-identity';
const biz = '11111111-1111-4111-8111-111111111111',
  rid = '88888888-8888-4888-8888-888888888888',
  cid = '33333333-3333-4333-8333-333333333333',
  vid = '55555555-5555-4555-8555-555555555555',
  tid = '77777777-7777-4777-8777-777777777777';
async function selectionFixture(page: Page) {
  const identity = await fixture(page);
  const state = {
    fail: false,
    fitFail: false,
    fitConflict: false,
    gps: true,
    outside: false,
    geometry: true,
    previewFail: false,
    claimFail: false,
    writes: [] as { path: string; body: any; key?: string }[],
    row: {
      id: rid,
      owner_business_id: biz,
      public_ref: 'TR-SELECT',
      consignment_id: cid,
      status: 'ACCEPTED',
      created_at: '2026-12-14T00:00:00Z',
      weight_kg: 12345,
      volume_m3: 20,
      commodity_name: 'Wheat',
      is_cargo_ready: false,
      consignment_status: 'PENDING',
      freight_status: 'ACCEPTED',
      freight_amount_minor: '1234567',
      origin: { locationName: 'Pickup gate' },
      destination: { locationName: 'Delivery gate' },
    },
  };
  await page.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url()),
      path = url.pathname,
      method = route.request().method();
    const reply = (data: unknown, status = 200, code = 'CONTROLLED_FAILURE') =>
      route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify(
          status === 200
            ? { data }
            : {
                error: {
                  code,
                  message: 'Controlled route or capacity conflict',
                },
              },
        ),
      });
    if (path === `/api/v1/transport-requests/${rid}`)
      return reply(state.row, state.fail ? 503 : 200);
    if (path.endsWith('/vehicle-fit-preview'))
      return reply(
        {
          requestId: rid,
          requestStatus: state.row.status,
          consignmentId: cid,
          cargoVersion: 3,
          packingVersion: 1,
          window: null,
          assessedAt: '2026-12-14T00:00:00Z',
          binding: false,
          candidates: [
            {
              vehicleId: vid,
              cargoVersion: 3,
              packingVersion: 1,
              staticChecksPassed: !state.fitConflict,
              reasons: state.fitConflict ? ['VOLUME_EXCEEDED'] : [],
              windowAssessment: 'NOT_CHECKED',
              physicalFitReviewRequired: true,
              scheduleAndReservationReviewRequired: true,
              binding: false,
            },
          ],
        },
        state.fitFail ? 503 : 200,
      );
    if (path === '/api/v1/vehicles')
      return reply([
        {
          id: vid,
          owner_business_id: biz,
          registration_number: 'KA01ID1234',
          body_type: 'OPEN',
          payload_kg: 18000,
          volume_m3: 30,
          status: 'AVAILABLE',
          verification_status: 'VERIFIED',
          created_at: '2026-12-14T00:00:00Z',
        },
      ]);
    if (path === '/api/v1/assignments') return reply([]);
    if (path === '/api/v1/fleet/pooling')
      return reply(
        {
          trips: [
            {
              id: tid,
              public_ref: 'TRIP-EXISTING',
              vehicle_id: tid,
              registration_number: 'KA02TR5678',
              driver_name: 'Original Driver',
              accepting_pool_loads: true,
              gpsReady: state.gps,
              gpsAccuracyM: state.gps ? 50 : 500,
              gpsAgeSeconds: state.gps ? 60 : 900,
            },
          ],
          requests: [
            {
              id: rid,
              public_ref: 'TR-SELECT',
              origin: { city: 'Pickup gate' },
              destination: { city: 'Delivery gate' },
              weight_kg: '12345',
              volume_m3: '20',
              hidden: false,
              planningEligible: true,
              pickupReady: false,
              pickupProximity: {
                radiusM: 200000,
                metric: 'STRAIGHT_LINE',
                truckDistanceM: 0,
                remainingRouteDistanceM: null,
                withinRange: !state.outside,
                routeGeometryStatus: state.geometry ? 'AVAILABLE' : 'MISSING',
                status: state.outside ? 'OUTSIDE_RANGE' : 'WITHIN_RANGE',
              },
            },
          ],
          pickupSearch: {
            radiusM: 200000,
            metric: 'STRAIGHT_LINE',
            tripId: url.searchParams.get('searchTripId'),
            status: 'READY',
            routeGeometryStatus: state.geometry ? 'AVAILABLE' : 'MISSING',
            gpsMaximumAccuracyM: 200,
            gpsMaximumAgeSeconds: 600,
          },
        },
        state.fail ? 503 : 200,
      );
    if (path.endsWith('/preview')) {
      state.writes.push({ path, body: route.request().postDataJSON() });
      if (state.previewFail || !state.gps || state.outside)
        return reply(null, 409, 'STALE_POOL_PREVIEW');
      return reply({
        tripId: tid,
        requestId: rid,
        operation: 'ADD',
        previewId: 'preview-control',
        tripVersion: 7,
        cargoVersion: 3,
        freightEstimateId: 'estimate-control',
        freightAmountMinor: '1234567',
        tripFreightAmountMinor: '2234567',
        extraDistanceM: 0,
        extraDurationSeconds: 0,
        capacity: { remainingWeightKg: 3000, remainingVolumeM3: 8 },
        preservedStopCount: 0,
        stops: [
          {
            id: 'pickup',
            kind: 'PICKUP',
            address: { city: 'Pickup gate', latitude: 21.17, longitude: 72.83 },
          },
          {
            id: 'drop',
            kind: 'DROP',
            address: { city: 'Delivery gate', latitude: 21.2, longitude: 72.9 },
          },
        ],
        remainingLegs: state.geometry
          ? [
              {
                distanceM: 9500,
                durationSeconds: 700,
                provider: 'GEOAPIFY',
                profile: 'drive',
                observedAt: '2026-12-14T00:00:00Z',
                truckSafe: false,
                geometry: {
                  type: 'LineString',
                  coordinates: [
                    [72.83, 21.17],
                    [72.86, 21.19],
                    [72.9, 21.2],
                  ],
                },
              },
            ]
          : [],
        deliveryEstimates: [
          {
            consignmentId: cid,
            destinationCity: 'Delivery gate',
            estimatedDeliveryAt: '2026-12-15T04:30:00Z',
            conditionalOnReadiness: true,
          },
        ],
        readinessUncertain: true,
        notice: 'Seller readiness is uncertain; no automatic skipping.',
      });
    }
    if (path.endsWith('/claim')) {
      state.writes.push({
        path,
        body: route.request().postDataJSON(),
        key: route.request().headers()['idempotency-key'],
      });
      return state.claimFail
        ? reply(null, 409, 'STALE_POOL_PREVIEW')
        : reply({
            tripId: tid,
            assignmentId: '44444444-4444-4444-8444-444444444444',
          });
    }
    if (method !== 'GET')
      state.writes.push({ path, body: route.request().postDataJSON() });
    return route.fallback();
  });
  return { identity, state };
}
test('vehicle selection controlled visual baseline', async ({ page }) => {
  test.setTimeout(60_000);
  await selectionFixture(page);
  await page.goto(`/transport-requests/${rid}/select-vehicle`);
  await expect(page.getByTestId('vehicle-option-KA01ID1234')).toBeVisible();
  const phase = process.env.VT_SELECTION_SCREENSHOTS ?? 'after';
  await page.screenshot({
    path: `../output/fleet-vehicle-selection/${phase}-desktop.png`,
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: `../output/fleet-vehicle-selection/${phase}-mobile.png`,
    fullPage: true,
  });
});
async function audit(page: Page) {
  expect(
    (
      await new AxeBuilder({ page })
        .include('[data-testid="select-vehicle-page"]')
        .analyze()
    ).violations,
  ).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
}
async function openPool(page: Page) {
  await page
    .getByRole('radio', { name: 'Add to travelling truck', exact: true })
    .click();
  await page.getByTestId('pooling-vehicle-KA02TR5678').click();
}
test('available path uses exact vehicle ID, physical capacities and independent fit with responsive keyboard access', async ({
  page,
}) => {
  const { state } = await selectionFixture(page);
  await page.goto(`/transport-requests/${rid}/select-vehicle`);
  const next = page.getByTestId('continue-to-driver-btn');
  await expect(next).toBeEnabled();
  await expect(
    page.getByText('Declared capacity: 18,000 kg · 30 m³'),
  ).toBeVisible();
  for (const width of [1280, 768, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await audit(page);
  }
  await next.focus();
  await expect(next).toBeFocused();
  await next.click();
  await expect(page).toHaveURL(new RegExp(`/assign-driver\\?vehicleId=${vid}`));
  expect(state.writes).toEqual([]);
});
test('route map, zero extra travel, readiness and capacity sit beside recalculation and exact claim', async ({
  page,
}) => {
  const { state } = await selectionFixture(page);
  await page.goto(`/transport-requests/${rid}/select-vehicle`);
  await openPool(page);
  await expect(
    page.getByText('Extra driving: 0.0 km · 0 minutes'),
  ).toBeVisible();
  await expect(
    page.getByText('Road route and load review', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Interactive road route map' }),
  ).toBeVisible();
  await expect(page.getByText(/GPS quality is separate/)).toContainText(
    '600 seconds',
  );
  await expect(page.getByText(/Pickup search uses a 200 km/)).toBeVisible();
  const phase = process.env.VT_SELECTION_SCREENSHOTS ?? 'after';
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: `../output/fleet-vehicle-selection/${phase}-pool-desktop.png`,
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: `../output/fleet-vehicle-selection/${phase}-pool-mobile.png`,
    fullPage: true,
  });
  await audit(page);
  const assign = page.getByRole('button', {
    name: 'Assign this vehicle',
    exact: true,
  });
  await expect(assign).toBeDisabled();
  await page.getByRole('checkbox').check();
  await assign.click();
  await expect(
    page.getByRole('heading', { name: 'Vehicle assigned to this order' }),
  ).toBeVisible();
  const claim = state.writes.find((w) => w.path.endsWith('/claim'))!;
  expect(claim.body).toMatchObject({
    tripId: tid,
    requestId: rid,
    expectedTripVersion: 7,
    expectedCargoVersion: 3,
    previewId: 'preview-control',
    physicalFitConfirmed: true,
  });
  expect(claim.key).toMatch(/^pool-/);
  expect(state.writes.filter((w) => w.path.endsWith('/claim'))).toHaveLength(1);
});
test('missing geometry is explicit and never draws a fallback route; existing metrics remain', async ({
  page,
}) => {
  const { state } = await selectionFixture(page);
  state.geometry = false;
  await page.goto(`/transport-requests/${rid}/select-vehicle`);
  await openPool(page);
  await expect(
    page.getByText('Extra driving: 0.0 km · 0 minutes'),
  ).toBeVisible();
  await expect(
    page.getByText(/Missing geometry is never replaced with a straight line/),
  ).toBeVisible();
  await expect(
    page
      .getByText(
        /No road geometry|No road segments|geometry is unavailable|No saved road/i,
      )
      .first(),
  ).toBeVisible();
  expect(state.writes.every((w) => w.path.endsWith('/preview'))).toBe(true);
});
test('stale GPS and outside-range discovery keep the selected truck but never authorize assignment', async ({
  page,
}) => {
  const { state } = await selectionFixture(page);
  state.gps = false;
  state.outside = true;
  await page.goto(`/transport-requests/${rid}/select-vehicle`);
  await openPool(page);
  await expect(page.getByTestId('pooling-vehicle-KA02TR5678')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(
    page.getByText('GPS needs Driver refresh', { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Assign this vehicle', exact: true }),
  ).toBeDisabled();
  expect(state.writes.filter((w) => w.path.endsWith('/claim'))).toEqual([]);
});
test('route/time conflict retains truck; refreshed preview is required after a stale claim', async ({
  page,
}) => {
  const { state } = await selectionFixture(page);
  state.previewFail = true;
  await page.goto(`/transport-requests/${rid}/select-vehicle`);
  await openPool(page);
  await expect(
    page
      .getByRole('alert')
      .filter({ hasText: 'Controlled route or capacity conflict' }),
  ).toBeVisible();
  state.previewFail = false;
  await page.getByRole('button', { name: 'Recalculate route' }).click();
  await page.getByRole('checkbox').check();
  state.claimFail = true;
  await page
    .getByRole('button', { name: 'Assign this vehicle', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: 'Assign this vehicle', exact: true }),
  ).toBeDisabled();
  await expect(page.getByTestId('pooling-vehicle-KA02TR5678')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  state.claimFail = false;
  await page.getByRole('button', { name: 'Recalculate route' }).click();
  await expect(page.getByRole('checkbox')).not.toBeChecked();
  expect(state.writes.filter((w) => w.path.endsWith('/claim'))).toHaveLength(1);
});
test('fit failure cannot be replaced by roster eligibility; retry preserves the selected truck', async ({
  page,
}) => {
  const { state } = await selectionFixture(page);
  state.fitFail = true;
  await page.goto(`/transport-requests/${rid}/select-vehicle`);
  await expect(page.getByTestId('vehicle-option-KA01ID1234')).toBeVisible();
  await expect(page.getByTestId('continue-to-driver-btn')).toBeDisabled();
  state.fitFail = false;
  await page.getByRole('button', { name: 'Retry fit preview' }).click();
  await expect(page.getByTestId('continue-to-driver-btn')).toBeEnabled();
  state.fitConflict = true;
  await page.getByRole('button', { name: 'Refresh vehicle choices' }).click();
  await expect(page.getByTestId('continue-to-driver-btn')).toBeDisabled();
  expect(state.writes).toEqual([]);
});
test('same-context focus retains selected path and note; actor replacement retires old private state', async ({
  page,
}) => {
  const { state, identity } = await selectionFixture(page);
  await page.goto(`/transport-requests/${rid}/select-vehicle`);
  await openPool(page);
  await page
    .getByLabel('Review note', { exact: true })
    .fill('Keep this controlled note');
  await page.clock.fastForward(5000);
  const refreshed = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === '/api/v1/app-context/fleet',
  );
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await refreshed;
  await expect(page.getByLabel('Review note', { exact: true })).toHaveValue(
    'Keep this controlled note',
  );
  await page.clock.fastForward(5000);
  identity.state.actor = 'actor-b';
  identity.state.business = '22222222-2222-4222-8222-222222222222';
  identity.state.name = 'Verified Fleet B';
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(
    page.getByText('Fleet · Verified Fleet B', { exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel('Review note', { exact: true })).toHaveCount(0);
  expect(state.writes.filter((w) => w.path.endsWith('/claim'))).toEqual([]);
});
