import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
test('Fleet fit preview exposes volume/window blockers and retries without reserving capacity', async ({
  page,
}) => {
  const requestId = '11111111-1111-4111-8111-111111111111',
    businessId = '22222222-2222-4222-8222-222222222222',
    consignmentId = '33333333-3333-4333-8333-333333333333',
    vehicleId = '44444444-4444-4444-8444-444444444444';
  const calls: URL[] = [],
    writes: string[] = [];
  let fail = false;
  await page.route('**/api/**', async (route) => {
    const request = route.request(),
      url = new URL(request.url()),
      path = url.pathname;
    const headers = {
      'access-control-allow-origin': 'http://127.0.0.1:3100',
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers': 'content-type,x-vt-app,idempotency-key',
      'access-control-allow-methods': 'GET,POST,OPTIONS',
      'cache-control': 'private,no-store',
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
    expect(request.headers()['x-vt-app']).toBe('fleet');
    if (request.method() !== 'GET') writes.push(path);
    if (path === '/api/auth/fleet/get-session')
      return reply({
        session: {
          id: 'session-a',
          userId: 'actor',
          expiresAt: '2030-12-11T00:00:00Z',
          createdAt: '2026-12-11T00:00:00Z',
          updatedAt: '2026-12-11T00:00:00Z',
        },
        user: {
          id: 'actor',
          email: 'fit@example.test',
          emailVerified: true,
          name: 'Fleet operator',
        },
      });
    if (path === '/api/v1/me')
      return reply({
        data: {
          userId: 'actor',
          email: 'fit@example.test',
          profile: { display_name: 'Fleet operator', status: 'ACTIVE' },
          businesses: [],
        },
      });
    if (path === '/api/v1/app-context/fleet')
      return reply({
        data: {
          app: 'fleet',
          userId: 'actor',
          displayName: 'Fleet operator',
          state: 'READY',
          context: {
            businessId,
            businessName: 'Fit review Fleet',
            capabilities: ['FLEET_OPERATOR'],
          },
          choices: [],
        },
      });
    if (path === `/api/v1/transport-requests/${requestId}`)
      return reply({
        data: {
          id: requestId,
          consignment_id: consignmentId,
          owner_business_id: businessId,
          status: 'ACCEPTED',
          weight_kg: '1000',
          volume_m3: '20',
          origin: { city: 'Surat' },
          destination: { city: 'Vadodara' },
          created_at: '2026-12-11T00:00:00Z',
        },
      });
    if (path.endsWith('/vehicle-fit-preview')) {
      calls.push(url);
      if (fail)
        return reply({ error: { message: 'Fit provider unavailable' } }, 503);
      const start = url.searchParams.get('plannedStartAt'),
        end = url.searchParams.get('plannedEndAt');
      return reply({
        data: {
          requestId,
          requestStatus: 'ACCEPTED',
          consignmentId,
          cargoVersion: 5,
          packingVersion: 2,
          window: start ? { plannedStartAt: start, plannedEndAt: end } : null,
          assessedAt: '2026-12-11T10:00:00Z',
          binding: false,
          candidates: [
            {
              vehicleId,
              cargoVersion: 5,
              packingVersion: 2,
              staticChecksPassed: false,
              reasons: ['VOLUME_EXCEEDED'],
              windowAssessment: start ? 'RECORDED_CONFLICT' : 'NOT_CHECKED',
              physicalFitReviewRequired: true,
              scheduleAndReservationReviewRequired: true,
              binding: false,
            },
          ],
        },
      });
    }
    if (path === '/api/v1/fleet/pooling')
      return reply({ data: { trips: [], requests: [] } });
    return reply({ data: [] });
  });
  await page.goto(`/transport-requests/${requestId}/select-vehicle`);
  await page
    .getByText('Vehicle fit and planning window', { exact: true })
    .click();
  const panel = page.getByRole('region', { name: 'Advisory vehicle fit' });
  await expect(
    panel.getByText('Packed volume exceeds cargo capacity (m³).'),
  ).toBeVisible();
  await expect(panel.getByText('Schedule not checked.')).toBeVisible();
  await panel.getByLabel('Planned start (local time)').fill('2026-12-12T10:00');
  await panel.getByLabel('Planned end (local time)').fill('2026-12-12T12:00');
  await panel.getByRole('button', { name: 'Check fit and window' }).click();
  await expect(
    panel.getByText('Recorded reservation, trip or hold overlaps this window.'),
  ).toBeVisible();
  expect(calls.at(-1)?.searchParams.get('businessId')).toBe(businessId);
  expect(calls.at(-1)?.searchParams.get('plannedStartAt')).toBeTruthy();
  await expect(page.getByTestId('continue-to-driver-btn')).toBeDisabled();
  await page.setViewportSize({ width: 390, height: 844 });
  const axe = await new AxeBuilder({ page })
    .include('[aria-label="Advisory vehicle fit"]')
    .analyze();
  expect(
    axe.violations.filter((v) =>
      ['serious', 'critical'].includes(v.impact ?? ''),
    ),
  ).toEqual([]);
  fail = true;
  await panel.getByRole('button', { name: 'Check fit and window' }).click();
  await expect(panel.getByRole('alert')).toContainText(
    'Fit provider unavailable',
  );
  await expect(
    panel.getByText('Recorded reservation, trip or hold overlaps this window.'),
  ).toHaveCount(0);
  fail = false;
  await panel.getByRole('button', { name: 'Retry fit preview' }).click();
  await expect(
    panel.getByText('Recorded reservation, trip or hold overlaps this window.'),
  ).toBeVisible();
  expect(writes).toEqual([]);
});
