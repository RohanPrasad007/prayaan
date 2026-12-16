import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

for (const mobile of [false, true])
  for (const operation of ['ADD', 'REMOVE', 'REPLAN'] as const)
    test(`remaining pooling ${operation} ${mobile ? 'mobile' : 'desktop'}`, async ({
      page,
    }) => {
      if (mobile) await page.setViewportSize({ width: 390, height: 844 });
      const businessId = '11111111-1111-4111-8111-111111111111',
        tripId = '22222222-2222-4222-8222-222222222222',
        requestId = '33333333-3333-4333-8333-333333333333';
      let gpsReady = !(mobile && operation === 'ADD');
      const writes: { path: string; body: Record<string, unknown> }[] = [];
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
        if (path === '/api/v1/fleet/pooling')
          return reply({
            data: {
              trips: [
                {
                  id: tripId,
                  public_ref: 'TRIP-A',
                  vehicle_id: tripId,
                  registration_number: 'QA-TRUCK',
                  driver_name: 'Assigned Driver',
                  accepting_pool_loads: true,
                  gpsReady,
                  gpsAccuracyM: gpsReady ? 50 : 500,
                  gpsAgeSeconds: gpsReady ? 60 : 900,
                },
              ],
              requests:
                url.searchParams.get('searchTripId') && gpsReady
                  ? [
                      {
                        id: requestId,
                        public_ref: 'PLANNED-B',
                        origin: { city: 'Surat' },
                        destination: { city: 'Vadodara' },
                        weight_kg: '1000',
                        volume_m3: '2',
                        hidden: false,
                        planningEligible: true,
                        pickupReady: false,
                        pickupProximity: {
                          radiusM: 200000,
                          truckDistanceM: 300000,
                          remainingRouteDistanceM: 1000,
                          withinRange: true,
                          routeGeometryStatus: 'COMPLETE',
                          status: 'WITHIN_RANGE',
                        },
                      },
                    ]
                  : [],
              pickupSearch: {
                radiusM: 200000,
                metric: 'WGS84_GEODESIC_TO_TRUCK_OR_REMAINING_ROAD_V1',
                tripId: url.searchParams.get('searchTripId'),
                status: !url.searchParams.get('searchTripId')
                  ? 'SELECT_TRIP_REQUIRED'
                  : gpsReady
                    ? 'READY'
                    : 'FRESH_LOCATION_REQUIRED',
                routeGeometryStatus: 'COMPLETE',
                gpsMaximumAccuracyM: 200,
                gpsMaximumAgeSeconds: 600,
              },
              scope: 'REMAINING_ROUTE_V2',
              pagination: {
                limit: 50,
                tripHasMore: false,
                requestHasMore: false,
                nextTripOffset: null,
                nextRequestOffset: null,
              },
            },
          });
        if (path === `/api/v1/fleet/pooling/trips/${tripId}`)
          return reply({
            data: {
              tripId,
              route: {
                tripVersion: 4,
                tripStatus: 'IN_PROGRESS',
                completedStopCount: 1,
                currentStopLocked: false,
                pendingStops: [
                  {
                    id: 'gate-a',
                    kind: 'DROP',
                    label: 'Gate A',
                    sequence: 1,
                    cargoRefs: ['LOAD-A'],
                    locked: false,
                    splitDropId: null,
                  },
                  {
                    id: 'gate-b',
                    kind: 'DROP',
                    label: 'Gate B',
                    sequence: 2,
                    cargoRefs: ['LOAD-B'],
                    locked: false,
                    splitDropId: null,
                  },
                ],
              },
              consignments: [
                {
                  consignment_id: requestId,
                  public_ref: 'PLANNED-B',
                  request_id: requestId,
                  unpicked: true,
                },
              ],
            },
          });
        if (req.method() !== 'GET') {
          const body = req.postDataJSON();
          writes.push({ path, body });
          if (path.endsWith('/preview'))
            return reply({
              data: {
                tripId,
                requestId,
                operation,
                pendingStopIds: body.pendingStopIds ?? null,
                previewId: requestId,
                tripVersion: 4,
                cargoVersion: 2,
                freightEstimateId: requestId,
                freightAmountMinor: '50000',
                tripFreightAmountMinor:
                  operation === 'REMOVE' ? '50000' : '100000',
                extraDistanceM: 2000,
                extraDurationSeconds: 300,
                capacity: { remainingWeightKg: 1000, remainingVolumeM3: 10 },
                preservedStopCount: operation === 'REPLAN' ? 1 : 0,
                stops:
                  operation === 'REPLAN'
                    ? [
                        {
                          id: 'done',
                          kind: 'PICKUP',
                          address: { city: 'Surat' },
                        },
                        ...((body.pendingStopIds ?? []) as string[]).map(
                          (id) => ({ id, kind: 'DROP', address: { city: id } }),
                        ),
                      ]
                    : [{ kind: 'PICKUP', address: { city: 'Surat' } }],
                readinessUncertain: true,
                notice: 'Waiting time is unknown. No automatic skipping.',
                deliveryEstimates: [
                  {
                    consignmentId: requestId,
                    estimatedDeliveryAt: '2026-12-13T12:00:00Z',
                    conditionalOnReadiness: true,
                  },
                ],
              },
            });
          if (path.endsWith('/claim'))
            return reply(
              { data: { tripId, assignmentId: tripId, operation } },
              201,
            );
          return reply({ error: { message: 'Unexpected write' } }, 500);
        }
        return reply({ data: [] });
      });
      await page.goto('/transport-requests');
      await page
        .getByText('Pooling invitations and on-route planning', { exact: true })
        .click();
      const pooling = page.getByRole('region', { name: 'On-route pooling' });
      await expect(pooling.getByLabel('Travelling truck')).toBeVisible();
      const fromInvitation = operation === 'ADD' && !mobile;
      if (fromInvitation) {
        await page
          .getByRole('link', { name: 'Review this truck and pickup' })
          .click();
        await expect(pooling.getByLabel('Travelling truck')).toHaveValue(
          tripId,
        );
        await expect(pooling.getByLabel('Planned load')).toHaveValue(requestId);
      } else await pooling.getByLabel('Travelling truck').selectOption(tripId);
      if (!gpsReady) {
        await expect(
          pooling.getByText(
            /this trip has no fresh, accurate uploaded Driver GPS/,
          ),
        ).toBeVisible();
        gpsReady = true;
        await pooling
          .getByRole('button', { name: 'Refresh pickup search' })
          .click();
      }
      if (operation !== 'ADD') {
        await pooling.getByLabel('Route action').selectOption(operation);
        await pooling.getByLabel('Assigned load').selectOption(requestId);
        if (operation === 'REPLAN')
          await pooling
            .getByRole('button', { name: 'Move Gate B earlier' })
            .click();
        await pooling
          .getByRole('button', { name: 'Recalculate route' })
          .click();
      } else if (!fromInvitation)
        await pooling.getByLabel('Planned load').selectOption(requestId);
      if (operation === 'ADD') {
        await expect(
          pooling.getByText(/Pickup search range: 200 km/),
        ).toBeVisible();
        await expect(
          pooling.getByText(/GPS accuracy requirement: 200 m/),
        ).toBeVisible();
        await expect(pooling.getByText(/300.00 km from truck/)).toContainText(
          '1.00 km from remaining route',
        );
      }
      await expect(
        pooling.getByText(/Conditional on Seller readiness/),
      ).toBeVisible();
      await expect(pooling.getByText(/No automatic skipping/)).toBeVisible();
      await pooling.getByRole('checkbox').check();
      const submit = pooling.getByRole('button', {
        name:
          operation === 'REMOVE'
            ? 'Release unpicked load'
            : operation === 'REPLAN'
              ? 'Apply remaining route'
              : 'Assign this vehicle',
        exact: true,
      });
      if (operation === 'REMOVE') {
        await expect(submit).toBeDisabled();
        await pooling
          .getByLabel('Review note')
          .fill(
            'Seller delayed readiness; retain accepted terms and reschedule.',
          );
      }
      await expect(submit).toBeEnabled();
      const violations = (
        await new AxeBuilder({ page }).include('#on-route-pooling').analyze()
      ).violations.filter((v) =>
        ['serious', 'critical'].includes(v.impact || ''),
      );
      expect(violations).toEqual([]);
      await page.screenshot({
        path: `test-results/pooling-${operation}-${mobile ? 'mobile' : 'desktop'}.png`,
        fullPage: true,
      });
      await submit.click();
      await expect(
        pooling.getByText(/Driver notification queued/),
      ).toBeVisible();
      expect(writes.filter((w) => w.path.endsWith('/claim'))).toHaveLength(1);
      if (operation === 'REPLAN')
        expect(
          writes.find((w) => w.path.endsWith('/claim'))?.body.pendingStopIds,
        ).toEqual(['gate-b', 'gate-a']);
      expect(writes.find((w) => w.path.endsWith('/claim'))?.body).toMatchObject(
        { operation, requestId, tripId, physicalFitConfirmed: true },
      );
    });
