import {
  readyFleetFixture,
  onboardingFleetFixture,
} from './fixtures/fleet-identity';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import { renderFleetLanguage as render } from './render-fleet-language';
import { MemoryRouter, Routes, Route } from 'react-router';
import { OnboardingPage } from '@/app/(onboarding)/onboarding/view';
import { DashboardPage } from '@/app/(portal)/dashboard/view';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { OtpVerificationPage } from '@/app/(auth)/verify-otp/view';
import { ProtectedRoute } from '@/routes/ProtectedRoute';
import { AuthProvider } from '@/context/AuthContext';
import { httpClient } from '@/api/client/httpClient';
import { ApiError } from '@/api/client/apiError';
import {
  apiOwnerRepository,
  isValidUuid,
} from '@/api/repositories/apiOwner.repository';
import { localStore, STORAGE_KEYS } from '@/data';
import { authService, ownerService, transportRequestService } from '@/services';
import { ROUTES } from '@/routes/paths';

const DashboardWithQuery = () => (
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
  >
    <DashboardPage />
  </QueryClientProvider>
);

describe('Fleet Owner Onboarding Flow & UUID Business Guard', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    localStorage.clear();
    localStore.clear();
    vi.restoreAllMocks();
    apiOwnerRepository.setActiveBusinessId('');
  });

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
    localStorage.clear();
    localStore.clear();
    apiOwnerRepository.setActiveBusinessId('');
  });

  // 1. UUID Validation
  describe('1. UUID Validation (isValidUuid)', () => {
    it('validates canonical UUIDs and rejects mock or malformed strings', () => {
      // Valid canonical UUIDs
      expect(isValidUuid('550e8400-e29b-41d4-a716-446655440000')).toBe(true);
      expect(isValidUuid('a3bb189e-8bf9-3888-9912-ace4e6543002')).toBe(true);
      expect(isValidUuid('A3BB189E-8BF9-3888-9912-ACE4E6543002')).toBe(true);

      // Invalid / legacy mock IDs
      expect(isValidUuid('biz-001')).toBe(false);
      expect(isValidUuid('biz-002')).toBe(false);
      expect(isValidUuid('MAHALAXMI-01')).toBe(false);
      expect(isValidUuid('')).toBe(false);
      expect(isValidUuid(null)).toBe(false);
      expect(isValidUuid(undefined)).toBe(false);
      expect(isValidUuid('12345')).toBe(false);
      expect(isValidUuid('not-a-uuid-at-all')).toBe(false);
    });
  });

  // 2. API Mode Never Returning biz-001
  describe('2. API Mode Business ID Guard', () => {
    it('never returns biz-001 in API mode when unassigned or empty', () => {
      localStorage.removeItem('fleet_owner_business_id');
      localStorage.removeItem('prayaan_active_business_id');

      const activeId = apiOwnerRepository.getActiveBusinessId();
      expect(activeId).not.toBe('biz-001');
      expect(activeId).toBe('');
    });

    it('rejects stale mock ID in localStorage in API mode', () => {
      localStorage.setItem('fleet_owner_business_id', 'biz-001');

      const activeId = apiOwnerRepository.getActiveBusinessId();
      expect(activeId).not.toBe('biz-001');
      expect(activeId).toBe('');
    });

    it('returns the authentic UUID when a valid UUID is set in API mode', () => {
      const validUuid = '550e8400-e29b-41d4-a716-446655440000';
      localStore.set(STORAGE_KEYS.AUTH_SESSION, {
        userId: 'user-001',
        fleetContext: readyFleetFixture(),
        active: true,
        token: 'test-token',
        phone: '9823044812',
        email: 'owner@vt.in',
        user: {
          userId: 'user-001',
          businesses: [
            {
              id: validUuid,
              kind: 'FLEET_OWNER',
              capabilities: ['FLEET_OPERATOR'],
            },
          ],
        },
      });
      apiOwnerRepository.setActiveBusinessId(validUuid);

      expect(apiOwnerRepository.getActiveBusinessId()).toBe(validUuid);
    });
  });

  // 3. OTP Verification Navigation Flow
  describe('3. Post-OTP Redirect Flow', () => {
    it('redirects newly verified user without a business to /onboarding', async () => {
      const mockSession = {
        fleetContext: onboardingFleetFixture('usr-new-001'),
        phone: '9823044812',
        email: 'newowner@vt.in',
        userId: 'usr-new-001',
        token: 'bearer-test-token',
        active: true,
        signedInAt: new Date().toISOString(),
        user: {
          userId: 'usr-new-001',
          email: 'newowner@vt.in',
          businesses: [], // No registered business
        },
      };

      vi.spyOn(authService, 'verifyOtp').mockResolvedValueOnce({
        success: true,
        data: mockSession as any,
        timestamp: new Date().toISOString(),
      });

      render(
        <MemoryRouter
          initialEntries={[
            {
              pathname: ROUTES.VERIFY_OTP,
              state: { email: 'newowner@vt.in' },
            },
          ]}
        >
          <AuthProvider>
            <Routes>
              <Route
                path={ROUTES.VERIFY_OTP}
                element={<OtpVerificationPage />}
              />
              <Route
                path={ROUTES.ONBOARDING}
                element={
                  <div data-testid="onboarding-page">Onboarding View</div>
                }
              />
              <Route
                path={ROUTES.DASHBOARD}
                element={<div data-testid="dashboard-page">Dashboard View</div>}
              />
            </Routes>
          </AuthProvider>
        </MemoryRouter>,
      );

      // Fill in 6-digit OTP
      for (let i = 0; i < 6; i++) {
        const input = screen.getByLabelText(`Digit ${i + 1} of 6`);
        fireEvent.change(input, { target: { value: '1' } });
      }

      // Submit OTP
      const verifyButton = screen.getByRole('button', {
        name: /Verify & (Continue|Confirm)/i,
      });
      fireEvent.click(verifyButton);

      // Verify modal appears with "COMPLETE ONBOARDING" CTA
      await waitFor(() => {
        expect(screen.getByText(/OTP Verified/i)).toBeInTheDocument();
      });

      const proceedButton = screen.getByRole('button', {
        name: /COMPLETE ONBOARDING/i,
      });
      fireEvent.click(proceedButton);

      await waitFor(() => {
        expect(screen.getByTestId('onboarding-page')).toBeInTheDocument();
      });
    });

    it('redirects existing Fleet Owner user with a valid UUID business to /dashboard', async () => {
      const validUuid = '550e8400-e29b-41d4-a716-446655440000';
      const mockSession = {
        fleetContext: readyFleetFixture('usr-exist-001'),
        phone: '9823044812',
        email: 'existingowner@vt.in',
        userId: 'usr-exist-001',
        token: 'bearer-test-token',
        active: true,
        signedInAt: new Date().toISOString(),
        user: {
          userId: 'usr-exist-001',
          email: 'existingowner@vt.in',
          businesses: [
            {
              id: validUuid,
              name: 'Existing Fleet Logistics',
              kind: 'FLEET_OWNER',
              capabilities: ['FLEET_OPERATOR'],
            },
          ],
        },
      };

      vi.spyOn(authService, 'verifyOtp').mockResolvedValueOnce({
        success: true,
        data: mockSession as any,
        timestamp: new Date().toISOString(),
      });

      render(
        <MemoryRouter
          initialEntries={[
            {
              pathname: ROUTES.VERIFY_OTP,
              state: { email: 'existingowner@vt.in' },
            },
          ]}
        >
          <AuthProvider>
            <Routes>
              <Route
                path={ROUTES.VERIFY_OTP}
                element={<OtpVerificationPage />}
              />
              <Route
                path={ROUTES.ONBOARDING}
                element={
                  <div data-testid="onboarding-page">Onboarding View</div>
                }
              />
              <Route
                path={ROUTES.DASHBOARD}
                element={<div data-testid="dashboard-page">Dashboard View</div>}
              />
            </Routes>
          </AuthProvider>
        </MemoryRouter>,
      );

      for (let i = 0; i < 6; i++) {
        const input = screen.getByLabelText(`Digit ${i + 1} of 6`);
        fireEvent.change(input, { target: { value: '1' } });
      }

      const verifyButton = screen.getByRole('button', {
        name: /Verify & (Continue|Confirm)/i,
      });
      fireEvent.click(verifyButton);

      await waitFor(() => {
        expect(screen.getByText(/OTP Verified/i)).toBeInTheDocument();
      });

      const proceedButton = screen.getByRole('button', {
        name: /GO TO DASHBOARD/i,
      });
      fireEvent.click(proceedButton);

      await waitFor(() => {
        expect(screen.getByTestId('dashboard-page')).toBeInTheDocument();
      });
    });
  });

  // 4. Protected Route Guard
  describe('4. Protected Route Guard', () => {
    it('redirects unauthenticated users from /onboarding to /login?redirect=/onboarding', async () => {
      render(
        <MemoryRouter initialEntries={[ROUTES.ONBOARDING]}>
          <AuthProvider>
            <Routes>
              <Route
                path={ROUTES.ONBOARDING}
                element={
                  <ProtectedRoute requireBusiness={false}>
                    <div>Onboarding Protected</div>
                  </ProtectedRoute>
                }
              />
              <Route
                path={ROUTES.LOGIN}
                element={<div data-testid="login-view">Login View</div>}
              />
            </Routes>
          </AuthProvider>
        </MemoryRouter>,
      );

      await waitFor(() => {
        expect(screen.getByTestId('login-view')).toBeInTheDocument();
      });
    });

    it('redirects authenticated user without a business away from dashboard to /onboarding', async () => {
      const sessionWithoutBiz = {
        fleetContext: onboardingFleetFixture('usr-1'),
        phone: '9823044812',
        email: 'user@vt.in',
        userId: 'usr-1',
        token: 'token-1',
        active: true,
        signedInAt: new Date().toISOString(),
        user: { userId: 'usr-1', businesses: [] },
      };
      localStorage.setItem(
        'fleet_owner_session',
        JSON.stringify({ authenticated: true, ...sessionWithoutBiz }),
      );
      localStore.set(STORAGE_KEYS.AUTH_SESSION, sessionWithoutBiz);

      render(
        <MemoryRouter initialEntries={[ROUTES.DASHBOARD]}>
          <AuthProvider>
            <Routes>
              <Route
                path={ROUTES.DASHBOARD}
                element={
                  <ProtectedRoute requireBusiness={true}>
                    <div data-testid="dashboard-content">
                      Dashboard Protected Content
                    </div>
                  </ProtectedRoute>
                }
              />
              <Route
                path={ROUTES.ONBOARDING}
                element={
                  <div data-testid="onboarding-view">Onboarding View</div>
                }
              />
            </Routes>
          </AuthProvider>
        </MemoryRouter>,
      );

      await waitFor(() => {
        expect(screen.getByTestId('onboarding-view')).toBeInTheDocument();
      });
    });
  });

  // 5. Onboarding Page Registration & Error Handling
  describe('5. Onboarding Form Submission', () => {
    it('shows field errors and submits a valid form only once', async () => {
      let rejectRegistration!: (reason?: unknown) => void;
      const createSpy = vi
        .spyOn(ownerService, 'createFleetBusiness')
        .mockImplementation(
          () =>
            new Promise((_resolve, reject) => {
              rejectRegistration = reject;
            }),
        );
      render(
        <MemoryRouter initialEntries={[ROUTES.ONBOARDING]}>
          <AuthProvider>
            <OnboardingPage />
          </AuthProvider>
        </MemoryRouter>,
      );
      const name = screen.getByLabelText(/Company \/ Fleet Name/i);
      const contact = screen.getByLabelText(/Contact Person Name/i);
      const phone = screen.getByLabelText(/Operating Phone/i);
      const city = screen.getByLabelText(/Base Mandi \/ City/i);
      const gstin = screen.getByLabelText(/GSTIN/i);
      const submit = screen.getByRole('button', {
        name: /Register Fleet Business/i,
      });
      fireEvent.change(name, { target: { value: 'A' } });
      fireEvent.change(contact, { target: { value: 'B' } });
      fireEvent.change(phone, { target: { value: '123' } });
      fireEvent.change(city, { target: { value: 'C' } });
      fireEvent.change(gstin, { target: { value: 'BAD' } });
      fireEvent.click(submit);
      expect(
        await screen.findByText(
          'Company / Fleet Name must be at least 3 characters.',
        ),
      ).toBeInTheDocument();
      expect(
        screen.getByText('Enter a valid 10-digit Indian mobile number.'),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          'Contact Person Name must be at least 2 characters if provided.',
        ),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          'Base Mandi / City must be at least 2 characters if provided.',
        ),
      ).toBeInTheDocument();
      expect(
        screen.getByText(/Enter a valid 15-character GSTIN/),
      ).toBeInTheDocument();
      expect(createSpy).not.toHaveBeenCalled();

      fireEvent.change(name, { target: { value: '  Kalinga Express  ' } });
      fireEvent.change(contact, { target: { value: '  Narayan Jena  ' } });
      fireEvent.change(phone, { target: { value: '9823044812' } });
      fireEvent.change(city, { target: { value: '  Bhubaneswar  ' } });
      fireEvent.change(gstin, { target: { value: '21aaacm1234f1z5' } });
      fireEvent.change(screen.getByLabelText(/State/), {
        target: { value: 'Odisha' },
      });
      fireEvent.click(submit);
      fireEvent.click(submit);
      await waitFor(() => expect(createSpy).toHaveBeenCalledTimes(1));
      expect(createSpy).toHaveBeenCalledWith({
        name: 'Kalinga Express',
        contactPersonName: 'Narayan Jena',
        phone: '9823044812',
        city: 'Bhubaneswar',
        state: 'Odisha',
        gstin: '21AAACM1234F1Z5',
      });
      expect(submit).toBeDisabled();
      rejectRegistration(new Error('Onboarding unavailable'));
      expect(await screen.findByRole('alert')).toHaveTextContent(
        'FLEET_ONBOARDING_FAILED',
      );
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Failed to complete fleet business onboarding',
      );
      expect(screen.getByRole('alert')).not.toHaveTextContent(
        'Onboarding unavailable',
      );
      await waitFor(() => expect(submit).not.toBeDisabled());
    });

    it('successfully registers fleet business with verified backend contracts', async () => {
      const createdUuid = '770e8400-e29b-41d4-a716-446655440001';

      // Authenticated user before onboarding (has no business yet)
      const userSession = {
        signedInAt: new Date().toISOString(),
        userId: 'usr-narayan-001',
        fleetContext: onboardingFleetFixture('usr-narayan-001'),
        active: true,
        token: 'test-token-narayan',
        phone: '9823044812',
        email: 'narayan@kalingaexpress.com',
        user: {
          userId: 'usr-narayan-001',
          email: 'narayan@kalingaexpress.com',
          businesses: [],
        },
      };
      localStore.set(STORAGE_KEYS.AUTH_SESSION, userSession);
      localStorage.setItem(
        'fleet_owner_session',
        JSON.stringify({
          authenticated: true,
          email: 'narayan@kalingaexpress.com',
          phone: '9823044812',
          userId: 'usr-narayan-001',
          token: 'test-token-narayan',
          user: {
            userId: 'usr-narayan-001',
            email: 'narayan@kalingaexpress.com',
            businesses: [],
          },
        }),
      );

      let saved = false;
      vi.spyOn(authService, 'resolveSession').mockImplementation(async () => {
        const fresh = {
          ...userSession,
          fleetContext: saved
            ? readyFleetFixture(
                'usr-narayan-001',
                createdUuid,
                'Kalinga Express Carriers',
              )
            : onboardingFleetFixture('usr-narayan-001'),
        };
        localStore.set(STORAGE_KEYS.AUTH_SESSION, fresh);
        return {
          success: true,
          data: fresh,
          timestamp: new Date().toISOString(),
        };
      });
      const patchSpy = vi.spyOn(httpClient, 'patch').mockResolvedValueOnce({
        data: { display_name: 'Narayan Jena' },
      });

      const postSpy = vi
        .spyOn(httpClient, 'post')
        .mockImplementationOnce(async () => {
          saved = true;
          return {
            data: {
              id: createdUuid,
              public_ref: 'BUS-ODISHA-01',
              name: 'Kalinga Express Carriers',
              kind: 'FLEET_OWNER',
              status: 'ACTIVE',
            },
          };
        });

      render(
        <MemoryRouter initialEntries={[ROUTES.ONBOARDING]}>
          <AuthProvider>
            <Routes>
              <Route path={ROUTES.ONBOARDING} element={<OnboardingPage />} />
              <Route
                path={ROUTES.DASHBOARD}
                element={<div data-testid="dashboard-view">Dashboard View</div>}
              />
            </Routes>
          </AuthProvider>
        </MemoryRouter>,
      );

      fireEvent.change(screen.getByLabelText(/Company \/ Fleet Name/i), {
        target: { value: 'Kalinga Express Carriers' },
      });
      fireEvent.change(screen.getByLabelText(/Contact Person Name/i), {
        target: { value: 'Narayan Jena' },
      });
      fireEvent.change(screen.getByLabelText(/Operating Phone/i), {
        target: { value: '9823044812' },
      });
      fireEvent.change(screen.getByLabelText(/Base Mandi \/ City/i), {
        target: { value: 'Bhubaneswar' },
      });

      fireEvent.change(screen.getByLabelText(/State/), {
        target: { value: 'Odisha' },
      });
      fireEvent.click(
        screen.getByRole('button', { name: /Register Fleet Business/i }),
      );

      await waitFor(() => {
        expect(patchSpy).toHaveBeenCalledWith('/api/v1/me/profile', {
          displayName: 'Narayan Jena',
        });
        expect(postSpy).toHaveBeenCalledWith('/api/v1/businesses', {
          name: 'Kalinga Express Carriers',
          kind: 'FLEET_OWNER',
          capabilities: ['FLEET_OPERATOR'],
        });
      });

      // Validates active business UUID was saved
      expect(apiOwnerRepository.getActiveBusinessId()).toBe(createdUuid);
      expect(localStorage.getItem('fleet_owner_business_id')).toBe(createdUuid);
    });

    it('displays the exact admin activation message when backend returns 403 NOT_PROVISIONED', async () => {
      localStore.set(STORAGE_KEYS.AUTH_SESSION, {
        userId: 'user-001',
        phone: '9823044812',
        email: 'owner@example.test',
        active: true,
        token: 'session-cookie',
        signedInAt: new Date().toISOString(),
        fleetContext: onboardingFleetFixture(),
        user: { userId: 'user-001', businesses: [] },
      });
      vi.spyOn(httpClient, 'patch').mockResolvedValueOnce({ data: {} });
      vi.spyOn(httpClient, 'post').mockRejectedValueOnce(
        new ApiError({
          status: 403,
          code: 'NOT_PROVISIONED',
          message: 'Business onboarding not provisioned',
        }),
      );

      render(
        <MemoryRouter initialEntries={[ROUTES.ONBOARDING]}>
          <AuthProvider>
            <Routes>
              <Route path={ROUTES.ONBOARDING} element={<OnboardingPage />} />
            </Routes>
          </AuthProvider>
        </MemoryRouter>,
      );

      fireEvent.change(screen.getByLabelText(/Company \/ Fleet Name/i), {
        target: { value: 'Unprovisioned Transport' },
      });
      fireEvent.change(screen.getByLabelText(/Contact Person Name/i), {
        target: { value: 'Rakesh Sharma' },
      });
      fireEvent.change(screen.getByLabelText(/Operating Phone/i), {
        target: { value: '9823044812' },
      });
      fireEvent.change(screen.getByLabelText(/Base Mandi \/ City/i), {
        target: { value: 'Cuttack' },
      });

      fireEvent.change(screen.getByLabelText(/State/), {
        target: { value: 'Odisha' },
      });
      fireEvent.click(
        screen.getByRole('button', { name: /Register Fleet Business/i }),
      );

      await waitFor(() => {
        expect(
          screen.getByText(
            /Your account is authenticated, but business onboarding requires admin activation for this email\. Contact/i,
          ),
        ).toBeInTheDocument();
        expect(
          screen.getByRole('link', {
            name: /support@(prayaan|vt)\.in/i,
          }),
        ).toBeInTheDocument();
        expect(
          screen.queryByRole('button', { name: /Switch to Local Demo Mode/i }),
        ).not.toBeInTheDocument();
      });
    });
  });

  // 6. Dashboard API Guard
  describe('6. Dashboard API Guard', () => {
    it('does not trigger dashboard API fan-out when in API mode without a valid UUID', async () => {
      apiOwnerRepository.setActiveBusinessId('');
      localStorage.removeItem('fleet_owner_business_id');

      const listRequestsSpy = vi.spyOn(transportRequestService, 'listRequests');
      const getBusinessSpy = vi.spyOn(ownerService, 'getBusinessWorkspace');

      render(
        <MemoryRouter initialEntries={[ROUTES.DASHBOARD]}>
          <AuthProvider>
            <Routes>
              <Route path={ROUTES.DASHBOARD} element={<DashboardWithQuery />} />
              <Route
                path={ROUTES.ONBOARDING}
                element={
                  <div data-testid="onboarding-redirect">
                    Onboarding Redirect
                  </div>
                }
              />
            </Routes>
          </AuthProvider>
        </MemoryRouter>,
      );

      await waitFor(() => {
        expect(screen.getByTestId('onboarding-redirect')).toBeInTheDocument();
      });

      expect(listRequestsSpy).not.toHaveBeenCalled();
      expect(getBusinessSpy).not.toHaveBeenCalled();
    });
  });

  // 8. Session Ownership & Cross-Session Stale Business UUID (Regression Tests)
  describe('8. Session Ownership & Cross-Session Stale Business UUID (Regression)', () => {
    const UUID_A = '11111111-1111-4111-a111-111111111111';
    const UUID_B = '22222222-2222-4222-a222-222222222222';
    const UUID_X = '33333333-3333-4333-a333-333333333333';
    const UUID_Y = '44444444-4444-4444-a444-444444444444';
    const UUID_Z = '55555555-5555-4555-a555-555555555555';

    // A. User A has business UUID-A and localStorage contains UUID-A. User B logs in with businesses: []. Expected: getActiveBusinessId() returns empty string, never UUID-A.
    it('Scenario A: User A has business UUID-A and localStorage contains UUID-A. User B logs in with businesses: []. getActiveBusinessId() returns empty string, never UUID-A', () => {
      // User A left their UUID in localStorage
      localStorage.setItem('fleet_owner_business_id', UUID_A);
      localStorage.setItem('prayaan_active_business_id', UUID_A);

      // User B logs in with businesses: []
      localStore.set(STORAGE_KEYS.AUTH_SESSION, {
        userId: 'user-b',
        fleetContext: onboardingFleetFixture('user-b'),
        active: true,
        token: 'token-user-b',
        phone: '9876543210',
        email: 'userb@vt.in',
        user: {
          userId: 'user-b',
          email: 'userb@vt.in',
          businesses: [],
        },
      });

      const activeBizId = apiOwnerRepository.getActiveBusinessId();
      expect(activeBizId).not.toBe(UUID_A);
      expect(activeBizId).toBe('');
      // Stale stored ID must be cleared from storage
      expect(localStorage.getItem('fleet_owner_business_id')).toBeNull();
    });

    // B. User A has UUID-A in localStorage. User B logs in with UUID-B in their session. Expected: only UUID-B can be selected.
    it('Scenario B: User A has UUID-A in localStorage. User B logs in with UUID-B in their session. only UUID-B can be selected', () => {
      localStorage.setItem('fleet_owner_business_id', UUID_A);
      localStorage.setItem('prayaan_active_business_id', UUID_A);

      // User B logs in with business UUID-B
      localStore.set(STORAGE_KEYS.AUTH_SESSION, {
        userId: 'user-b',
        fleetContext: readyFleetFixture('user-b', UUID_B),
        active: true,
        token: 'token-user-b',
        phone: '9876543210',
        email: 'userb@vt.in',
        user: {
          userId: 'user-b',
          email: 'userb@vt.in',
          businesses: [
            {
              id: UUID_B,
              name: 'User B Logistics',
              kind: 'FLEET_OWNER',
              capabilities: ['FLEET_OPERATOR'],
            },
          ],
        },
      });

      const activeBizId = apiOwnerRepository.getActiveBusinessId();
      expect(activeBizId).not.toBe(UUID_A);
      expect(activeBizId).toBe(UUID_B);
      // Stale UUID-A must be replaced with UUID-B in storage
      expect(localStorage.getItem('fleet_owner_business_id')).toBe(UUID_B);
    });

    // C. Stored UUID is valid syntactically but does not belong to the authenticated user's businesses. Expected: reject it.
    it("Scenario C: Stored UUID is valid syntactically but does not belong to the authenticated user's businesses. Expected: reject it", () => {
      // Syntactically valid UUID-X that does not belong to User Y
      localStorage.setItem('fleet_owner_business_id', UUID_X);
      localStorage.setItem('prayaan_active_business_id', UUID_X);

      // User Y authenticated with UUID-Y
      localStore.set(STORAGE_KEYS.AUTH_SESSION, {
        userId: 'user-y',
        fleetContext: readyFleetFixture('user-y', UUID_Y),
        active: true,
        token: 'token-user-y',
        phone: '9823044812',
        email: 'usery@vt.in',
        user: {
          userId: 'user-y',
          email: 'usery@vt.in',
          businesses: [
            {
              id: UUID_Y,
              name: 'User Y Fleet',
              kind: 'FLEET_OWNER',
              capabilities: ['FLEET_OPERATOR'],
            },
          ],
        },
      });

      const activeBizId = apiOwnerRepository.getActiveBusinessId();
      expect(activeBizId).not.toBe(UUID_X);
      expect(activeBizId).toBe(UUID_Y);
      // Stored UUID-X was rejected and replaced with UUID-Y
      expect(localStorage.getItem('fleet_owner_business_id')).toBe(UUID_Y);
    });

    // D. Stored UUID belongs to the current authenticated user's businesses. Expected: accept it.
    it("Scenario D: Stored UUID belongs to the current authenticated user's businesses. Expected: accept it", () => {
      localStorage.setItem('fleet_owner_business_id', UUID_Z);

      // User has UUID-Z among their businesses
      localStore.set(STORAGE_KEYS.AUTH_SESSION, {
        userId: 'user-z',
        fleetContext: readyFleetFixture('user-z', UUID_Z),
        active: true,
        token: 'token-user-z',
        phone: '9823044812',
        email: 'userz@vt.in',
        user: {
          userId: 'user-z',
          email: 'userz@vt.in',
          businesses: [
            {
              id: UUID_Y,
              name: 'First Fleet',
              kind: 'FLEET_OWNER',
              capabilities: ['FLEET_OPERATOR'],
            },
            {
              id: UUID_Z,
              name: 'Selected Fleet',
              kind: 'FLEET_OWNER',
              capabilities: ['FLEET_OPERATOR'],
            },
          ],
        },
      });

      const activeBizId = apiOwnerRepository.getActiveBusinessId();
      expect(activeBizId).toBe(UUID_Z);
      expect(localStorage.getItem('fleet_owner_business_id')).toBe(UUID_Z);
    });

    // E. API mode with no authenticated session. Expected: no stored UUID is returned.
    it('Scenario E: API mode with no authenticated session. Expected: no stored UUID is returned', () => {
      localStorage.clear();
      localStore.clear();

      // Even if a stored UUID was left in localStorage
      localStorage.setItem('fleet_owner_business_id', UUID_A);

      const activeBizId = apiOwnerRepository.getActiveBusinessId();
      expect(activeBizId).toBe('');
      expect(activeBizId).not.toBe(UUID_A);
    });
  });
});
