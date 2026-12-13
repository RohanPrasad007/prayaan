import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {
  fleetProgressFixture,
  progressTripId,
  progressBusinessId,
} from '../../fixtures/fleet-trip-progress';
for (const mobile of [false, true])
  test(`Fleet split progress ${mobile ? 'mobile' : 'desktop'}`, async ({
    page,
  }) => {
    if (mobile) await page.setViewportSize({ width: 390, height: 844 });
    const tripId = progressTripId,
      businessId = progressBusinessId,
      requestId = tripId,
      gpsReady = true;
    let version = 3;
    await page.route('**/api/**', async (route) => {
      const req = route.request(),
        url = new URL(req.url()),
        path = url.pathname;
      const headers = {
        'access-control-allow-origin': 'http://127.0.0.1:3100',
        'access-control-allow-credentials': 'true',
        'access-control-allow-headers': 'content-type,x-vt-app,idempotency-key',
        'access-control-allow-methods': 'GET,POST,PUT,OPTIONS',
      };
      const reply = (body: unknown, status = 200) =>
        route.fulfill({
          status,
          headers,
          contentType: 'application/json',
          body: JSON.stringify(body),
        });
      if (req.method() === 'OPTIONS')
        return route.fulfill({ status: 204, headers });
      if (path.endsWith('/get-session'))
        return reply({
          session: {
            id: 'session',
            userId: 'actor',
            expiresAt: '2030-12-12T00:00:00Z',
          },
          user: {
            id: 'actor',
            email: 'dispatcher@example.test',
            name: 'Controlled dispatcher',
            emailVerified: true,
          },
        });
      if (path === '/api/v1/fleet/pooling/invitations')
        return reply({
          data: {
            invitations: gpsReady
              ? [
                  {
                    id: requestId,
                    request_id: requestId,
                    trip_id: tripId,
                    trip_ref: 'TRIP-A',
                    registration_number: 'MH-PICKUP',
                    cargo_ref: 'LOAD-A',
                    pickup_city: 'Surat',
                    delivery_city: 'Vadodara',
                    approach_distance_m: '12500',
                    extra_distance_m: '50800',
                    extra_duration_seconds: '1800',
                    remaining_weight_kg: '2000',
                    remaining_volume_m3: '8',
                    qualified_at: new Date().toISOString(),
                    expires_at: new Date(Date.now() + 300000).toISOString(),
                  },
                ]
              : [],
            hasMore: false,
            nextOffset: null,
            outcomes: [],
            notice: 'No capacity reserved',
          },
        });
      if (path === '/api/v1/me')
        return reply({
          data: {
            userId: 'actor',
            email: 'dispatcher@example.test',
            profile: {
              display_name: 'Controlled dispatcher',
              status: 'ACTIVE',
            },
            businesses: [],
          },
        });
      if (path === '/api/v1/app-context/fleet')
        return reply({
          data: {
            app: 'fleet',
            userId: 'actor',
            displayName: 'Controlled dispatcher',
            state: 'READY',
            context: {
              businessId,
              businessName: 'Controlled Fleet',
              capabilities: ['FLEET_OPERATOR'],
            },
            choices: [],
          },
        });

      if (path === `/api/v1/assignments/${tripId}`)
        return reply({
          data: {
            id: tripId,
            trip_id: tripId,
            owner_business_id: businessId,
            status: 'ACKNOWLEDGED',
            milestones: [],
            driver_name: 'Controlled Driver',
            vehicle_registration: 'QA-TRUCK',
          },
        });
      if (path === `/api/v1/trips/${tripId}`)
        return reply({
          data: {
            id: tripId,
            owner_business_id: businessId,
            version,
            status: 'IN_PROGRESS',
            stops: [],
            legs: [],
            consignments: [],
            events: [],
          },
        });
      if (path.endsWith('/download-url'))
        return reply({
          data: {
            signedUrl: 'https://example.test/controlled-proof',
            expiresInSeconds: 60,
          },
        });
      if (path.endsWith('/progress'))
        return reply({
          data: { ...fleetProgressFixture(), tripVersion: version },
        });
      return reply({ data: [] });
    });
    await page.goto(`/assignments/${tripId}`);
    const progress = page.getByRole('region', {
      name: 'Trip stop and cargo progress',
    });
    await expect(progress).toBeVisible();
    await progress.getByRole('button', { name: 'Prepare proof photo' }).click();
    await expect(
      progress.getByRole('link', { name: 'Open proof photo' }),
    ).toHaveAttribute('href', 'https://example.test/controlled-proof');
    await expect(
      progress.getByRole('article', { name: 'Progress SPLIT-A' }),
    ).toContainText('Not yet physically unloaded: 60.000 kg · 6 packages');
    await expect(
      progress.getByRole('article', { name: 'Progress OTHER-B' }),
    ).toContainText('Actual loaded: Not recorded');
    await progress.getByText('Cargo by booked leg').click();
    await expect(
      progress.getByText('Reserved: 100 kg · 1 m³ · 10 packages'),
    ).toBeVisible();
    version = 4;
    await progress
      .getByRole('button', { name: 'Refresh trip progress' })
      .click();
    await expect(
      progress.getByText(/Trip revision changed from 3 to 4/),
    ).toBeVisible();
    await page.reload();
    await expect(progress.getByText(/Trip revision 4/)).toBeVisible();
    await expect(
      progress.getByText(/Receiver receipt: 2026-12-13/),
    ).toBeVisible();
    const violations = (
      await new AxeBuilder({ page })
        .include('section[aria-label="Trip stop and cargo progress"]')
        .analyze()
    ).violations.filter((v) =>
      ['serious', 'critical'].includes(v.impact || ''),
    );
    expect(violations).toEqual([]);
    await page.screenshot({
      path: `test-results/fleet-split-progress-${mobile ? 'mobile' : 'desktop'}.png`,
      fullPage: true,
    });
  });
