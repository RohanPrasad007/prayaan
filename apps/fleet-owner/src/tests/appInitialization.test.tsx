import { renderFleetLanguage as render } from './render-fleet-language';
import { BRAND_CONFIG } from '@/config/brand';
import { readyFleetFixture } from './fixtures/fleet-identity';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { ProtectedRoute } from '@/routes/ProtectedRoute';
import { InitialSessionLoadingScreen } from '@/components/auth/InitialSessionLoadingScreen';
import { authService } from '@/services/auth.service';
import { AuthSession } from '@/repositories/auth.repository';
import { apiAuthRepository } from '@/api/repositories/apiAuth.repository';
import { localStore, STORAGE_KEYS } from '@/data';

describe('PRD 1.1 — Build Application Initialization', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  describe('1. Acceptance Criteria: Deliverable & Visible Loading State', () => {
    it('renders InitialSessionLoadingScreen with brand marks, status role, and loading bar', () => {
      render(
        <InitialSessionLoadingScreen
          message="INITIALIZING APPLICATION"
          subMessage="Resolving local session & verifying workspace security..."
        />,
      );

      // Verify accessible status role and busy state
      const statusContainer = screen.getByRole('status');
      expect(statusContainer).toBeInTheDocument();
      expect(statusContainer).toHaveAttribute('aria-busy', 'true');
      expect(statusContainer).toHaveAttribute(
        'data-testid',
        'initial-session-loading-screen',
      );

      // Verify branding and titles
      expect(screen.getByText(BRAND_CONFIG.name)).toBeInTheDocument();
      expect(
        screen.getByText('FLEET OWNER PORTAL · INITIALIZATION'),
      ).toBeInTheDocument();
      expect(screen.getByText('INITIALIZING APPLICATION')).toBeInTheDocument();
      expect(
        screen.getByText(
          'Resolving local session & verifying workspace security...',
        ),
      ).toBeInTheDocument();

      // Verify loading progress bar is visible
      expect(screen.getByText('RESOLVING SESSION')).toBeInTheDocument();
      expect(
        screen.getByText('Local Persistence Verified'),
      ).toBeInTheDocument();
    });

    it('displays visible loading screen during active session resolution before deciding route access', async () => {
      // Mock resolveSession to introduce a perceptible delay
      vi.spyOn(authService, 'resolveSession').mockImplementation(async () => {
        await new Promise((resolve) => setTimeout(resolve, 60));
        return {
          success: true,
          data: {
            userId: 'user-001',
            fleetContext: readyFleetFixture(),
            phone: '98230 44812',
            token: 'token-mock-delayed',
            active: true,
            signedInAt: new Date().toISOString(),
            user: {
              userId: 'user-001',
              email: 'owner@prayaan.in',
              businesses: [
                {
                  id: '550e8400-e29b-41d4-a716-446655440000',
                  kind: 'FLEET_OWNER',
                  capabilities: ['FLEET_OPERATOR'],
                },
              ],
            } as any,
          },
          timestamp: new Date().toISOString(),
        };
      });

      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/dashboard']}>
            <Routes>
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <div data-testid="dashboard-content">
                      WELCOME TO DASHBOARD
                    </div>
                  </ProtectedRoute>
                }
              />
            </Routes>
          </MemoryRouter>
        </AuthProvider>,
      );

      // Immediately upon mount, visible loading screen must be present
      expect(
        screen.getByTestId('initial-session-loading-screen'),
      ).toBeInTheDocument();
      expect(screen.queryByTestId('dashboard-content')).not.toBeInTheDocument();

      // Once resolution completes, dashboard is revealed
      await waitFor(() => {
        expect(screen.getByTestId('dashboard-content')).toBeInTheDocument();
      });
      expect(
        screen.queryByTestId('initial-session-loading-screen'),
      ).not.toBeInTheDocument();
    });
  });

  describe('2. Acceptance Criteria: Existing Local Session Is Resolved', () => {
    it('successfully resolves an existing valid local session in localStore', async () => {
      const validSession: AuthSession = {
        phone: '98230 44812',
        token: 'token-valid-existing-12345',
        active: true,
        signedInAt: new Date().toISOString(),
      };
      localStore.set<AuthSession>(STORAGE_KEYS.AUTH_SESSION, validSession);

      const res = await authService.resolveSession();
      expect(res.success).toBe(true);
      expect(res.data).not.toBeNull();
      expect(res.data?.phone).toBe('98230 44812');
      expect(res.data?.token).toBe('token-valid-existing-12345');
      expect(res.data?.active).toBe(true);
      expect(authService.isAuthenticated()).toBe(true);
    });

    it('resolves legacy browser localStorage session seamlessly', async () => {
      const legacySession = {
        authenticated: true,
        phone: '91234 56789',
        otp: '123456',
        verifiedAt: new Date().toISOString(),
        role: 'Fleet Owner',
      };
      localStorage.setItem(
        'fleet_owner_session',
        JSON.stringify(legacySession),
      );

      const res = await authService.resolveSession();
      expect(res.success).toBe(true);
      expect(res.data?.phone).toBe('91234 56789');
      expect(res.data?.active).toBe(true);
      expect(authService.isAuthenticated()).toBe(true);
    });

    it('authenticates user and renders protected view on app mount when valid session exists', async () => {
      const validSession: AuthSession = {
        phone: '98230 44812',
        token: 'token-live-session',
        active: true,
        signedInAt: new Date().toISOString(),
      };
      localStore.set<AuthSession>(STORAGE_KEYS.AUTH_SESSION, validSession);

      const ConsumerComponent = () => {
        const { isAuthenticated, session } = useAuth();
        return (
          <div>
            <div data-testid="auth-state">
              {isAuthenticated ? 'AUTHENTICATED' : 'ANONYMOUS'}
            </div>
            <div data-testid="auth-phone">{session?.phone}</div>
          </div>
        );
      };

      render(
        <AuthProvider>
          <ConsumerComponent />
        </AuthProvider>,
      );

      await waitFor(() => {
        expect(screen.getByTestId('auth-state')).toHaveTextContent(
          'AUTHENTICATED',
        );
      });
      expect(screen.getByTestId('auth-phone')).toHaveTextContent('98230 44812');
    });
  });

  describe('3. Acceptance Criteria: Invalid Local Session Does NOT Authenticate Owner', () => {
    it('rejects session missing auth token and purges it', async () => {
      const invalidSession = {
        phone: '98230 44812',
        token: '', // Missing / empty token
        active: true,
        signedInAt: new Date().toISOString(),
      };
      localStore.set<any>(STORAGE_KEYS.AUTH_SESSION, invalidSession);

      const res = await authService.resolveSession();
      expect(res.success).toBe(false);
      expect(res.data).toBeNull();
      expect(authService.isAuthenticated()).toBe(false);
      // Ensure bad session was purged from localStore
      expect(localStore.get(STORAGE_KEYS.AUTH_SESSION, null)).toBeNull();
    });

    it('rejects session where active flag is false and purges it', async () => {
      const revokedSession = {
        phone: '98230 44812',
        token: 'token-revoked-token',
        active: false, // Inactive / revoked
        signedInAt: new Date().toISOString(),
      };
      localStore.set<any>(STORAGE_KEYS.AUTH_SESSION, revokedSession);

      const res = await authService.resolveSession();
      expect(res.success).toBe(false);
      expect(res.data).toBeNull();
      expect(authService.isAuthenticated()).toBe(false);
      expect(localStore.get(STORAGE_KEYS.AUTH_SESSION, null)).toBeNull();
    });

    it('rejects session with missing phone and email and purges it', async () => {
      const corruptPhoneSession = {
        phone: '',
        token: 'token-valid-format',
        active: true,
        signedInAt: new Date().toISOString(),
      };
      localStore.set<any>(STORAGE_KEYS.AUTH_SESSION, corruptPhoneSession);

      const res = await authService.resolveSession();
      expect(res.success).toBe(false);
      expect(res.data).toBeNull();
      expect(authService.isAuthenticated()).toBe(false);
      expect(localStore.get(STORAGE_KEYS.AUTH_SESSION, null)).toBeNull();
    });

    it('handles corrupted localStorage JSON gracefully without throwing and clears bad keys', async () => {
      localStorage.setItem(
        'fleet_owner_session',
        '{ corrupt-unparseable json string',
      );

      const res = await authService.resolveSession();
      expect(res.success).toBe(false);
      expect(res.data).toBeNull();
      expect(authService.isAuthenticated()).toBe(false);
      expect(localStorage.getItem('fleet_owner_session')).toBeNull();
    });

    it('redirects unauthenticated or invalid session away from protected routes to login', async () => {
      // Ensure no valid session
      localStore.remove(STORAGE_KEYS.AUTH_SESSION);
      localStorage.clear();

      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/dashboard']}>
            <Routes>
              <Route
                path="/login"
                element={<div data-testid="login-page">PHONE SIGN IN</div>}
              />
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <div data-testid="dashboard-content">
                      DASHBOARD SHOULD NOT BE VISIBLE
                    </div>
                  </ProtectedRoute>
                }
              />
            </Routes>
          </MemoryRouter>
        </AuthProvider>,
      );

      // Must redirect to /login and never reveal dashboard
      await waitFor(() => {
        expect(screen.getByTestId('login-page')).toBeInTheDocument();
      });
      expect(screen.queryByTestId('dashboard-content')).not.toBeInTheDocument();
    });
  });

  describe('4. Sign-Out & Security Invalidation', () => {
    it('revokes session on signOut and subsequent resolveSession confirms unauthenticated', async () => {
      // Seed active session
      localStore.set<AuthSession>(STORAGE_KEYS.AUTH_SESSION, {
        phone: '98230 44812',
        token: 'token-active-to-logout',
        active: true,
        signedInAt: new Date().toISOString(),
      });
      expect(authService.isAuthenticated()).toBe(true);

      // Sign out
      vi.spyOn(apiAuthRepository, 'signOut').mockImplementation(async () => {
        localStore.remove(STORAGE_KEYS.AUTH_SESSION);
      });
      await authService.signOut();
      expect(authService.isAuthenticated()).toBe(false);

      const res = await authService.resolveSession();
      expect(res.success).toBe(false);
      expect(res.data).toBeNull();
    });
  });
});
