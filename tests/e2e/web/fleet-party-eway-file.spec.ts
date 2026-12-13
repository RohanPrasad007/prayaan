import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
for (const mobile of [false, true])
  for (const type of ['png', 'pdf'])
    test(`Fleet party eway ${type} ${mobile ? 'mobile' : 'desktop'}`, async ({
      page,
    }) => {
      if (mobile) await page.setViewportSize({ width: 390, height: 844 });
      const tripId = '22222222-2222-4222-8222-222222222222',
        businessId = '11111111-1111-4111-8111-111111111111',
        requestId = tripId,
        gpsReady = true;
      let version = 3;
      const bill = '33333333-3333-4333-8333-333333333333',
        cargo = '44444444-4444-4444-8444-444444444444';
      await page.route('**/api/**', async (route) => {
        const req = route.request(),
          url = new URL(req.url()),
          path = url.pathname;
        const headers = {
          'access-control-allow-origin': 'http://127.0.0.1:3100',
          'access-control-allow-credentials': 'true',
          'access-control-allow-headers':
            'content-type,x-vt-app,idempotency-key',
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

        if (path.endsWith('/document-packet'))
          return reply({
            data: {
              tripId,
              revision: 'eway-current',
              generatedAt: '2026-12-13T00:00:00Z',
              consignments: [
                {
                  consignmentId: cargo,
                  consignmentRef: 'PARTY-CARGO',
                  documents: [
                    {
                      kind: 'E_WAY_BILL',
                      status: 'MANUALLY_REVIEWED',
                      source: 'PARTY_SUPPLIED',
                      official: false,
                      issuerBusinessId: null,
                      version: null,
                      documentId: bill,
                      expiresAt: '2030-01-01T00:00:00Z',
                      downloadUrl: `/api/v1/consignments/${cargo}/eway/${bill}/download`,
                      notice:
                        'Party-supplied portal record. Manual review is not government verification.',
                    },
                  ],
                },
              ],
            },
          });
        if (path === `/api/v1/consignments/${cargo}/eway/${bill}/download`) {
          expect(url.searchParams.get('format')).toBe('file');
          return route.fulfill({
            status: 200,
            headers,
            contentType: type === 'png' ? 'image/png' : 'application/pdf',
            body:
              type === 'png'
                ? Buffer.from(
                    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a5V0AAAAASUVORK5CYII=',
                    'base64',
                  )
                : Buffer.from('%PDF-1.7\ncontrolled fixture\n%%EOF'),
          });
        }
        return reply({ data: [] });
      });
      await page.goto(`/assignments/${tripId}`);
      const packet = page.getByRole('region', { name: 'Trip document packet' });
      await packet
        .getByRole('button', { name: 'Prepare E WAY BILL file' })
        .click();
      const link = packet.getByRole('link', {
        name: `Download ${type.toUpperCase()}`,
      });
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute('download', new RegExp(`\\.${type}$`));
      await expect(
        packet.getByText(/Manual review is not government verification/),
      ).toBeVisible();
      const download = page.waitForEvent('download');
      await link.click();
      expect((await download).suggestedFilename()).toMatch(
        new RegExp(`\\.${type}$`),
      );
      const violations = (
        await new AxeBuilder({ page })
          .include('section[aria-label="Trip document packet"]')
          .analyze()
      ).violations.filter((v) =>
        ['serious', 'critical'].includes(v.impact || ''),
      );
      expect(violations).toEqual([]);
      await page.screenshot({
        path: `test-results/party-eway-${type}-${mobile ? 'mobile' : 'desktop'}.png`,
        fullPage: true,
      });
    });
