import { expect, type Page } from '@playwright/test';
const fleet = '11111111-1111-4111-8111-111111111111',
  second = '22222222-2222-4222-8222-222222222222';
type State = 'READY' | 'AMBIGUOUS' | 'ONBOARDING_REQUIRED' | 'ACCESS_DENIED';
export async function fixture(page: Page, initial: State = 'READY') {
  await page.clock.install();
  const dashboardCapturedAt = new Date(Date.now() - 12 * 60_000).toISOString();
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
    contextReads: number;
    createGate?: Promise<void>;
    businessCreates: Record<string, unknown>[];
    profileUpdates: Record<string, unknown>[];
    failAfterCreate: boolean;
    created: boolean;
    dashboardReadFails?: boolean;
    dashboardData?: boolean;
    dashboardGpsFails?: boolean;
    ratingCount?: number;
    ratingsFail?: boolean;
    inbox?: { read: boolean; failRead: boolean; writes: string[] };
  } = {
    actor: 'actor-a',
    business: fleet,
    name: 'Verified Fleet A',
    projection: initial,
    fail: false,
    authenticated: true,
    logoutFails: false,
    sessionReads: 0,
    contextReads: 0,
    businessCreates: [],
    profileUpdates: [],
    failAfterCreate: false,
    created: false,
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
    if (path === '/api/v1/me/profile' && request.method() === 'PATCH') {
      const body = request.postDataJSON();
      state.profileUpdates.push(body);
      return reply({ data: { display_name: body.displayName } });
    }
    if (path === '/api/v1/businesses' && request.method() === 'POST') {
      const body = request.postDataJSON();
      state.businessCreates.push(body);
      if (state.createGate) await state.createGate;
      state.created = true;
      state.business = second;
      state.name = String(body.name);
      state.projection = 'READY';
      return reply({
        data: {
          id: second,
          name: body.name,
          kind: 'FLEET_OWNER',
          status: 'ACTIVE',
        },
      });
    }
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
      state.contextReads++;
      if (state.fail || (state.created && state.failAfterCreate))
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
    if (
      state.inbox &&
      path.startsWith(
        `/api/v1/fleet-businesses/${state.business}/notifications`,
      )
    ) {
      const inbox = state.inbox;
      const record = {
        id: 'original-alert',
        auth_user_id: state.actor,
        kind: 'DRIVER_SOS',
        title:
          'OriginalUnbrokenNotificationReference_123456789012345678901234567890',
        message: 'Original source incident statement',
        created_at: '2026-12-13T23:00:00Z',
        status: inbox.read ? 'READ' : 'UNREAD',
        action_url: '/transport-requests',
      };
      if (request.method() !== 'GET') {
        inbox.writes.push(path);
        if (inbox.failRead)
          return reply(
            { error: { message: 'Private inbox upstream detail' } },
            503,
          );
        inbox.read = true;
        return reply({ data: { ...record, status: 'READ' } });
      }
      return reply({
        data: [record],
        unreadCount: inbox.read ? 0 : 1,
        pageInfo: {
          nextCursor: url.searchParams.get('cursor') ? null : 'older-original',
        },
      });
    }
    if (path === `/api/v1/businesses/${state.business}/reviews`) {
      if (state.ratingsFail)
        return reply(
          { error: { message: 'Private ratings upstream detail' } },
          503,
        );
      const count = state.ratingCount ?? 0;
      return reply({
        data: [],
        metrics: {
          sampleCount: count,
          overallMean: count ? '4.50' : null,
          communicationMean: count ? '4.00' : null,
          timelinessMean: count ? '5.00' : null,
          status: !count
            ? 'NO_RATINGS'
            : count < 5
              ? 'LIMITED_SAMPLE'
              : 'OBSERVED',
          notice:
            'Verified completed-consignment reviews only; unrated transactions are not treated as positive ratings.',
        },
      });
    }
    if (state.dashboardData) {
      const tripId = '33333333-3333-4333-8333-333333333333';
      if (path === '/api/v1/assignments')
        return reply({
          data: [
            {
              id: '44444444-4444-4444-8444-444444444444',
              public_ref: 'ASN-Original-001',
              trip_id: tripId,
              owner_business_id: state.business,
              vehicle_id: '55555555-5555-4555-8555-555555555555',
              vehicle_registration: 'KA 01 AB 1234',
              driver_name: 'Original Driver',
              status: 'ACKNOWLEDGED',
              category: 'ACTIVE',
            },
          ],
        });
      if (path === '/api/v1/vehicles')
        return reply({
          data: [
            {
              id: '55555555-5555-4555-8555-555555555555',
              owner_business_id: state.business,
              registration_number: 'KA 01 AB 1234',
              status: 'AVAILABLE',
              verification_status: 'PENDING_REVIEW',
            },
          ],
        });
      if (path === `/api/v1/trips/${tripId}`)
        return reply({
          data: {
            id: tripId,
            owner_business_id: state.business,
            status: 'IN_PROGRESS',
            version: 3,
            consignments: [{ id: 'cargo', status: 'IN_TRANSIT' }],
            events: [{ kind: 'TRIP_STARTED' }],
            stops: [
              {
                id: 'pickup',
                sequence: 0,
                kind: 'PICKUP',
                address: { label: 'Original pickup gate' },
              },
              {
                id: 'drop',
                sequence: 1,
                kind: 'DROP',
                address: { label: 'Original delivery gate' },
              },
            ],
          },
        });
      if (path === `/api/v1/trips/${tripId}/location`)
        return state.dashboardGpsFails
          ? reply(
              {
                error: {
                  code: 'GPS_UNAVAILABLE',
                  message: 'Private GPS service detail',
                },
              },
              503,
            )
          : reply({
              data: {
                tripId,
                stale: true,
                latest: { captured_at: dashboardCapturedAt },
              },
            });
    }
    if (state.dashboardReadFails && path === '/api/v1/transport-requests')
      return reply(
        {
          error: {
            message: 'Private original server detail',
            code: 'DASHBOARD_READ_FAILED',
          },
        },
        503,
      );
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
