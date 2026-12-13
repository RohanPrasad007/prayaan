import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
test.use({ timezoneId: 'Asia/Kolkata' });
for (const scenario of [
  'validation',
  'routingRecovery',
  'reopenRecovery',
  'scheduleEdit',
  'assigned',
  'resolutionFailure',
  'capacityHold',
  'lostHoldReply',
  'releaseHold',
  'expireHold',
])
  test(`dispatch ${scenario}`, async ({ page }) => {
    const routingRecovery = scenario !== 'validation';
    const holdJourney = [
      'capacityHold',
      'lostHoldReply',
      'releaseHold',
      'expireHold',
    ].includes(scenario);
    let held: any = null;
    let lostHold = scenario === 'lostHoldReply';
    const recovering = ['reopenRecovery', 'scheduleEdit', 'assigned'].includes(
      scenario,
    );
    const requestId = '11111111-1111-4111-8111-111111111111',
      businessId = '22222222-2222-4222-8222-222222222222',
      cargoId = '33333333-3333-4333-8333-333333333333',
      vehicleId = '44444444-4444-4444-8444-444444444444',
      driverId = '55555555-5555-4555-8555-555555555555';
    const gate = (id: string, city: string) => ({
      city,
      address: 'Controlled gate',
      sourceLocationId: id,
      sourceLocationVersion: 1,
      confirmationStatus: 'USER_CONFIRMED',
      latitude: 23.1,
      longitude: 72.6,
    });
    const writes: string[] = [];
    const tripId = '66666666-6666-4666-8666-666666666666';
    let savedSchedule: Record<string, unknown> = recovering
      ? {
          planned_start_at: '2026-12-12T09:01:12.123Z',
          planned_end_at: '2026-12-13T09:01:12.123Z',
        }
      : {};
    let tripVersion = 1;
    let resolutionFailed = scenario === 'resolutionFailure';
    let providerAvailable = recovering,
      created = recovering;
    const draftTrip = () => ({
      id: tripId,
      owner_business_id: businessId,
      status: scenario === 'assigned' ? 'AWAITING_ACK' : 'PLANNED',
      version: tripVersion,
      ...savedSchedule,
      consignments: [
        {
          id: cargoId,
          origin: gate(vehicleId, 'Ahmedabad'),
          destination: gate(driverId, 'Surat'),
        },
      ],
      stops: [],
      legs: [],
    });
    await page.route('**/api/**', async (route) => {
      const request = route.request(),
        path = new URL(request.url()).pathname;
      const headers = {
        'access-control-allow-origin': 'http://127.0.0.1:3100',
        'access-control-allow-credentials': 'true',
        'access-control-allow-headers': 'content-type,x-vt-app,idempotency-key',
        'access-control-allow-methods': 'GET,POST,OPTIONS',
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
      if (
        path.endsWith('/capacity-hold') ||
        path.endsWith('/capacity-hold/release')
      ) {
        if (request.method() !== 'GET') {
          writes.push(path);
          const input = request.postDataJSON();
          if (path.endsWith('/release')) held = { ...held, state: 'RELEASED' };
          else {
            expect(input.operatorReviewConfirmed).toBe(true);
            expect(input.vehicleId).toBe(vehicleId);
            held = {
              id: '88888888-8888-4888-8888-888888888888',
              vehicleId,
              plannedStartAt: input.plannedStartAt,
              plannedEndAt: input.plannedEndAt,
              expiresAt: new Date(Date.now() + 900000).toISOString(),
              checkedAt: new Date().toISOString(),
              state: 'ACTIVE',
              tripId: null,
              cargoVersion: 1,
              packingVersion: 1,
            };
            if (lostHold) {
              lostHold = false;
              return route.abort('failed');
            }
          }
        }
        return reply(
          {
            data: {
              requestId,
              businessId,
              cargoVersion: 1,
              packingVersion: 1,
              hold: held,
            },
          },
          request.method() === 'GET' ? 200 : 201,
        );
      }
      if (request.method() !== 'GET') {
        writes.push(path);
        if (routingRecovery) {
          if (path.endsWith('/unfinished-schedule')) {
            const data = request.postDataJSON();
            expect(data.expectedTripVersion).toBe(tripVersion);
            expect(data.reason.length).toBeGreaterThanOrEqual(20);
            tripVersion++;
            savedSchedule = {
              planned_start_at: data.plannedStartAt,
              planned_end_at: data.plannedEndAt,
            };
            return reply({
              data: { id: tripId, version: tripVersion, ...savedSchedule },
            });
          }
          if (path === '/api/v1/trips') {
            if (created)
              return reply(
                {
                  error: {
                    code: 'REQUEST_CLOSED',
                    message: 'Request already used',
                  },
                },
                409,
              );
            const payload = request.postDataJSON();
            if (holdJourney && held.state === 'ACTIVE')
              expect(payload.capacityHoldId).toBe(held.id);
            if (holdJourney && held.state !== 'ACTIVE')
              expect(payload.capacityHoldId).toBeUndefined();
            savedSchedule = {
              planned_start_at: payload.plannedStartAt,
              planned_end_at: payload.plannedEndAt,
            };
            created = true;
            return reply({ data: draftTrip() }, 201);
          }
          if (path.endsWith('/route/road')) {
            if (!providerAvailable)
              return reply(
                {
                  error: {
                    code: 'ROUTE_GEOMETRY_TOO_LARGE',
                    message:
                      'The provider road geometry exceeds the safe leg size.',
                  },
                },
                503,
              );
            return reply(
              { data: { id: tripId, source: 'ROAD_PROVIDER' } },
              201,
            );
          }
          if (path.endsWith('/assign'))
            return reply(
              {
                data: {
                  id: '77777777-7777-4777-8777-777777777777',
                  trip_id: tripId,
                  owner_business_id: businessId,
                  driver_id: driverId,
                  vehicle_id: vehicleId,
                  status: 'PENDING_ACK',
                },
              },
              201,
            );
        }
        return reply(
          { error: { message: 'No writes expected in validation journey' } },
          500,
        );
      }
      if (path.endsWith('/dispatch-state')) {
        if (resolutionFailed)
          return reply(
            {
              error: {
                code: 'UNAVAILABLE',
                message: 'Dispatch lookup unavailable',
              },
            },
            503,
          );
        return reply({
          data: {
            requestId,
            businessId,
            mode:
              scenario === 'assigned' ? 'ASSIGNED' : created ? 'RESUME' : 'NEW',
            reason:
              scenario === 'assigned'
                ? 'Dispatch has already advanced. Open the recorded assignment.'
                : null,
            assignmentId:
              scenario === 'assigned'
                ? '77777777-7777-4777-8777-777777777777'
                : null,
            trip: created
              ? {
                  id: tripId,
                  publicRef: 'TRIP-recovered',
                  version: tripVersion,
                  status: draftTrip().status,
                  plannedStartAt: savedSchedule.planned_start_at,
                  plannedEndAt: savedSchedule.planned_end_at,
                  plannedVehicleId: null,
                  routeSaved: false,
                  requestIds: [requestId],
                }
              : null,
          },
        });
      }
      if (path === '/api/v1/trips')
        return reply({ data: created ? [draftTrip()] : [] });
      if (path === `/api/v1/trips/${tripId}`)
        return reply({ data: draftTrip() });
      if (path.endsWith('/get-session'))
        return reply({
          session: {
            id: 'session',
            userId: 'actor',
            expiresAt: '2030-12-11T00:00:00Z',
          },
          user: {
            id: 'actor',
            email: 'dispatch@example.test',
            name: 'Dispatcher',
            emailVerified: true,
          },
        });
      if (path === '/api/v1/me')
        return reply({
          data: {
            userId: 'actor',
            email: 'dispatch@example.test',
            profile: { display_name: 'Dispatcher', status: 'ACTIVE' },
            businesses: [],
          },
        });
      if (path === '/api/v1/app-context/fleet')
        return reply({
          data: {
            app: 'fleet',
            userId: 'actor',
            displayName: 'Dispatcher',
            state: 'READY',
            context: {
              businessId,
              businessName: 'Dispatch Fleet',
              capabilities: ['FLEET_OPERATOR'],
            },
            choices: [],
          },
        });
      if (path === `/api/v1/transport-requests/${requestId}`)
        return reply({
          data: {
            id: requestId,
            consignment_id: cargoId,
            owner_business_id: businessId,
            status: 'ACCEPTED',
            weight_kg: 1000,
            volume_m3: 2,
            origin: gate(vehicleId, 'Ahmedabad'),
            destination: gate(driverId, 'Surat'),
            created_at: '2026-12-11T00:00:00Z',
          },
        });
      if (
        path === `/api/v1/vehicles/${vehicleId}` ||
        path === '/api/v1/vehicles'
      ) {
        const vehicle = {
          id: vehicleId,
          owner_business_id: businessId,
          registration_number: 'GJ01QA1234',
          status: 'AVAILABLE',
          verification_status: 'VERIFIED',
          payload_kg: 5000,
          volume_m3: 20,
          body_type: 'CLOSED',
          associated_driver_id: driverId,
        };
        return reply({
          data: path === '/api/v1/vehicles' ? [vehicle] : vehicle,
        });
      }
      if (path === `/api/v1/drivers/${driverId}`)
        return reply({
          data: {
            id: driverId,
            owner_business_id: businessId,
            full_name: 'Controlled Driver',
            email: 'driver@example.test',
            phone_e164: '+919999999999',
            license_number: 'TEST-LICENSE',
            status: 'ACTIVE',
            duty_status: 'on_duty',
            kyc_status: 'APPROVED',
            standing_vehicle_id: vehicleId,
          },
        });
      if (path === '/api/v1/drivers')
        return reply({
          data: [
            {
              id: driverId,
              owner_business_id: businessId,
              full_name: 'Controlled Driver',
              email: 'driver@example.test',
              phone_e164: '+919999999999',
              license_number: 'TEST-LICENSE',
              status: 'ACTIVE',
              duty_status: 'on_duty',
              kyc_status: 'APPROVED',
              standing_vehicle_id: vehicleId,
            },
          ],
        });
      return reply({ data: [] });
    });
    if (recovering)
      await page.clock.setFixedTime(new Date('2026-12-12T10:05:00Z'));
    await page.goto(
      `/transport-requests/${requestId}/assign-driver?vehicleId=${vehicleId}`,
    );
    if (scenario === 'assigned') {
      await expect(
        page.getByRole('link', { name: 'Open recorded assignment' }),
      ).toBeVisible();
      await expect(page.getByTestId('confirm-assignment-btn')).toHaveCount(0);
      expect(writes).toEqual([]);
      return;
    }
    if (scenario === 'resolutionFailure') {
      await expect(
        page.getByText('Could not load assignment details'),
      ).toBeVisible();
      await expect(page.getByTestId('confirm-assignment-btn')).toHaveCount(0);
      resolutionFailed = false;
      await page.getByRole('button', { name: 'Retry', exact: true }).click();
      await expect(page.getByTestId('confirm-assignment-btn')).toBeVisible();
      expect(writes).toEqual([]);
      return;
    }
    if (recovering) {
      await expect(
        page.getByRole('heading', { name: 'Resume unfinished dispatch' }),
      ).toBeVisible();
      await expect(page.getByTestId('planned-start-input')).toHaveValue(
        '2026-12-12T14:31',
      );
      await page.reload();
      await expect(page.getByTestId('planned-start-input')).toHaveValue(
        '2026-12-12T14:31',
      );
      expect(writes).toEqual([]);
      if (scenario === 'scheduleEdit') {
        await page
          .getByRole('button', { name: 'Edit schedule', exact: true })
          .click();
        await page.getByTestId('planned-start-input').fill('2026-12-12T10:35');
        await page.getByTestId('planned-end-input').fill('2026-12-13T10:35');
        // A background focus does not replace a dirty schedule.
        await page.evaluate(() => window.dispatchEvent(new Event('focus')));
        await expect(page.getByTestId('planned-start-input')).toHaveValue(
          '2026-12-12T10:35',
        );
        await page
          .getByLabel('Reason for schedule change')
          .fill('Business approved a controlled departure adjustment.');
        await page
          .getByRole('button', { name: 'Save schedule change', exact: true })
          .click();
        await expect(
          page.getByText(
            'Schedule change saved. Review the route and dispatch selections before continuing.',
          ),
        ).toBeVisible();
        expect(
          writes.filter((path) => path.endsWith('/unfinished-schedule')),
        ).toHaveLength(1);
        await page.reload();
        await expect(page.getByTestId('planned-start-input')).toHaveValue(
          '2026-12-12T10:35',
        );
      }
      await page.getByLabel(/I reviewed every pickup/).check();
      await page
        .getByLabel('I confirm truck road access and physical cargo fit')
        .check();
      await page.getByTestId('confirm-assignment-btn').click();
      await expect(
        page.getByRole('link', { name: /VIEW ASSIGNMENT DETAILS/ }),
      ).toBeVisible();
      expect(writes.filter((path) => path === '/api/v1/trips')).toHaveLength(0);
      expect(writes.filter((path) => path.endsWith('/assign'))).toHaveLength(1);
      return;
    }
    await expect(
      page.getByText('DISPATCH SCHEDULE & MULTI-CONSIGNMENT (STEP 6)', {
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.getByTestId('planned-start-input')).toBeHidden();
    await expect(page.getByLabel('Review note (optional)')).toHaveValue('');
    await page
      .getByRole('button', { name: 'Edit schedule', exact: true })
      .click();
    const start = page.getByTestId('planned-start-input'),
      end = page.getByTestId('planned-end-input');
    await expect(start).not.toHaveValue('');
    await expect(end).not.toHaveValue('');
    await start.fill('2026-12-12T10:00');
    await end.fill('2026-12-13T10:00');
    await page.getByRole('button', { name: 'Hide schedule editor' }).click();
    await expect(start).toBeHidden();
    await expect(page.getByText(/2026-12-12 10:00/)).toBeVisible();
    await page.getByLabel(/I reviewed every pickup/).check();
    const confirm = page.getByTestId('confirm-assignment-btn');
    await expect(confirm).toBeEnabled();
    await confirm.click();
    await expect(
      page.getByText('Confirm truck road access and physical cargo fit.', {
        exact: true,
      }),
    ).toBeVisible();
    expect(writes).toEqual([]);
    await page
      .getByLabel('I confirm truck road access and physical cargo fit')
      .check();
    await expect(page.getByLabel('Review note (optional)')).toHaveValue('');
    if (holdJourney) {
      const panel = page.getByRole('region', { name: 'Vehicle capacity hold' });
      expect(writes).toEqual([]);
      await panel
        .getByRole('button', { name: 'Reserve vehicle for 15 minutes' })
        .click();
      await expect(panel.getByText(/Hold 88888888/)).toBeVisible();
      expect(writes.filter((p) => p.endsWith('/capacity-hold'))).toHaveLength(
        1,
      );
      await page.setViewportSize({ width: 390, height: 844 });
      expect(
        (
          await new AxeBuilder({ page })
            .include('[aria-label="Vehicle capacity hold"]')
            .analyze()
        ).violations.filter((v) =>
          ['serious', 'critical'].includes(v.impact ?? ''),
        ),
      ).toEqual([]);
      expect(
        await panel.evaluate((el) =>
          Array.from(el.querySelectorAll('*'))
            .filter((e) => e.getBoundingClientRect().right > innerWidth + 1)
            .map((e) => e.tagName),
        ),
      ).toEqual([]);
      if (scenario === 'releaseHold') {
        await panel
          .getByRole('button', { name: 'Release temporary hold' })
          .click();
        await expect(
          panel.getByText(/Capacity is no longer held/),
        ).toBeVisible();
      }
      if (scenario === 'expireHold') {
        held = {
          ...held,
          state: 'EXPIRED',
          expiresAt: new Date(Date.now() - 1000).toISOString(),
        };
        await panel
          .getByRole('button', { name: 'Refresh hold status' })
          .click();
        await expect(
          panel.getByText(/Capacity is no longer held/),
        ).toBeVisible();
      }
      if (scenario === 'capacityHold') {
        await page.reload();
        await page.getByRole('button', { name: 'Use held schedule' }).click();
        await page.getByLabel(/I reviewed every pickup/).check();
        await page
          .getByLabel('I confirm truck road access and physical cargo fit')
          .check();
        expect(writes.filter((p) => p.endsWith('/capacity-hold'))).toHaveLength(
          1,
        );
      }
      providerAvailable = true;
      await expect(confirm).toBeEnabled();
      await confirm.click();
      await expect(
        page.getByRole('link', { name: /VIEW ASSIGNMENT DETAILS/ }),
      ).toBeVisible();
      expect(writes.filter((p) => p === '/api/v1/trips')).toHaveLength(1);
      return;
    }
    if (routingRecovery) {
      await confirm.click();
      await expect(
        page.getByText(/The provider road geometry exceeds the safe leg size/),
      ).toBeVisible();
      await expect(
        page.getByText(new RegExp(`not saved on trip ${tripId}`)),
      ).toBeVisible();
      await expect(confirm).toBeEnabled();
      await expect(
        page.getByLabel('I confirm truck road access and physical cargo fit'),
      ).toBeChecked();
      await expect(start).toHaveValue('2026-12-12T10:00');
      expect(writes.filter((x) => x.endsWith('/assign'))).toHaveLength(0);
      providerAvailable = true;
      await confirm.click();
      await expect(
        page.getByRole('link', { name: /VIEW ASSIGNMENT DETAILS/ }),
      ).toBeVisible();
      expect(writes.filter((x) => x.endsWith('/assign'))).toHaveLength(1);
      return;
    }
    await page.setViewportSize({ width: 390, height: 844 });
    const axe = await new AxeBuilder({ page }).analyze();
    expect(
      axe.violations.filter((v) =>
        ['serious', 'critical'].includes(v.impact ?? ''),
      ),
    ).toEqual([]);
  });
