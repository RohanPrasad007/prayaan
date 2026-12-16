import { renderFleetLanguage as render } from './render-fleet-language';
import React from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import {
  AuthContext,
  AuthProvider,
  useAuth,
  type AuthContextType,
} from '@/context/AuthContext';
import { Header } from '@/components/navigation/Header';
import { ProtectedRoute } from '@/routes/ProtectedRoute';
import { authService } from '@/services/auth.service';
import { ownerService } from '@/services/owner.service';
import {
  readyFleetFixture,
  onboardingFleetFixture,
} from './fixtures/fleet-identity';
import type { AuthSession } from '@/repositories/auth.repository';

const fleetId = '11111111-1111-4111-8111-111111111111';
const session = (actor = 'actor', name = 'Verified Fleet'): AuthSession => ({
  userId: actor,
  phone: '',
  email: 'operator@example.test',
  active: true,
  token: 'session-cookie',
  signedInAt: new Date().toISOString(),
  user: {
    userId: actor,
    businesses: [
      { id: '22222222-2222-4222-8222-222222222222', name: 'Vendor First' },
    ],
  },
  fleetContext: readyFleetFixture(actor, fleetId, name),
});
function value(overrides: Partial<AuthContextType> = {}): AuthContextType {
  return {
    isInitializing: false,
    isAuthenticated: true,
    isExpired: false,
    session: session(),
    error: null,
    canRetrySession: false,
    isSigningOut: false,
    signOutError: null,
    resolveSession: vi.fn(async () => true),
    setSession: vi.fn(),
    signOut: vi.fn(async () => {}),
    ...overrides,
  };
}
function renderScope(
  current: AuthContextType,
  children: React.ReactNode = (
    <ProtectedRoute>
      <div>Private Fleet content</div>
    </ProtectedRoute>
  ),
) {
  return render(
    <AuthContext.Provider value={current}>
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route path="/dashboard" element={children} />
          <Route
            path="/onboarding"
            element={<div>Fleet onboarding form</div>}
          />
          <Route path="/login" element={<div>Fleet sign-in form</div>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}
beforeEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});
it('hides private content during logout and never restores it after failure or focus', async () => {
  vi.spyOn(authService, 'resolveSession').mockResolvedValue({
    success: true,
    data: session(),
    timestamp: new Date().toISOString(),
  });
  let reject!: (error: Error) => void;
  const pending = new Promise<void>((_resolve, fail) => {
    reject = fail;
  });
  vi.spyOn(authService, 'signOut').mockReturnValue(pending);
  function Controls() {
    const auth = useAuth();
    return (
      <>
        <button
          onClick={() => {
            void auth.signOut().catch(() => {});
          }}
        >
          Exit Fleet
        </button>
        <ProtectedRoute>
          <Header />
          <span>Private content</span>
        </ProtectedRoute>
      </>
    );
  }
  render(
    <AuthProvider>
      <MemoryRouter>
        <Controls />
      </MemoryRouter>
    </AuthProvider>,
  );
  await screen.findByText('Private content');
  fireEvent.click(screen.getByRole('button', { name: 'Exit Fleet' }));
  expect(screen.queryByText('Private content')).not.toBeInTheDocument();
  await act(async () => {
    reject(new Error('Revocation failed'));
    await pending.catch(() => {});
  });
  fireEvent(window, new Event('focus'));
  expect(screen.queryByText('Private content')).not.toBeInTheDocument();
  expect(authService.resolveSession).toHaveBeenCalledOnce();
  expect(screen.getByRole('alert')).toHaveTextContent(
    'FLEET_SIGN_OUT_UNCONFIRMED',
  );
  expect(screen.getByRole('alert')).not.toHaveTextContent('Revocation failed');
  expect(
    screen.getByRole('button', { name: 'Retry Fleet identity' }),
  ).toBeDisabled();
});
it('Header displays only the verified projection and never a first membership or asynchronous name fallback', () => {
  const read = vi.spyOn(ownerService, 'getBusinessWorkspace');
  renderScope(value(), <Header />);
  expect(screen.getByText('Fleet · Verified Fleet')).toBeInTheDocument();
  expect(screen.queryByText('Vendor First')).not.toBeInTheDocument();
  expect(read).not.toHaveBeenCalled();
});
it('Header discards another actor context instead of flashing its business', () => {
  renderScope(
    value({ session: { ...session(), userId: 'other' } }),
    <Header />,
  );
  expect(screen.getByText('Fleet identity unavailable')).toBeInTheDocument();
  expect(screen.queryByText('Fleet · Verified Fleet')).not.toBeInTheDocument();
});
it('explicit denied access cannot render private content or trigger onboarding', () => {
  renderScope(
    value({
      session: {
        ...session(),
        fleetContext: {
          ...onboardingFleetFixture('actor'),
          state: 'ACCESS_DENIED',
        },
      },
    }),
  );
  expect(screen.getByRole('alert')).toHaveTextContent(
    'no active Fleet membership',
  );
  expect(screen.queryByText('Private Fleet content')).not.toBeInTheDocument();
  expect(screen.queryByText('Fleet onboarding form')).not.toBeInTheDocument();
});
it('only explicit zero-context onboarding redirects to the onboarding form', async () => {
  renderScope(
    value({
      session: { ...session(), fleetContext: onboardingFleetFixture('actor') },
    }),
  );
  await waitFor(() =>
    expect(screen.getByText('Fleet onboarding form')).toBeInTheDocument(),
  );
});
it('ambiguity requires an authorized one-time choice and asks the server to resolve it', () => {
  const current = value();
  current.session = {
    ...session(),
    fleetContext: {
      ...onboardingFleetFixture('actor'),
      state: 'AMBIGUOUS',
      choices: [
        readyFleetFixture('actor', fleetId, 'First Fleet').context!,
        readyFleetFixture(
          'actor',
          '22222222-2222-4222-8222-222222222222',
          'Second Fleet',
        ).context!,
      ],
    },
  };
  renderScope(current);
  expect(screen.queryByText('Private Fleet content')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Use Second Fleet' }));
  expect(current.resolveSession).toHaveBeenCalledWith(
    '22222222-2222-4222-8222-222222222222',
  );
});
it('a resolver outage has retry guidance and never becomes onboarding or cached private content', () => {
  const current = value({
    isAuthenticated: false,
    session: null,
    error: 'Resolver unavailable',
    canRetrySession: true,
  });
  renderScope(current);
  fireEvent.click(screen.getByRole('button', { name: 'Retry Fleet identity' }));
  expect(current.resolveSession).toHaveBeenCalled();
  expect(screen.queryByText('Fleet onboarding form')).not.toBeInTheDocument();
  expect(screen.queryByText('Private Fleet content')).not.toBeInTheDocument();
});
it('a malformed capability projection fails closed even with a plausible membership list', () => {
  const current = value();
  current.session = {
    ...session(),
    fleetContext: {
      ...readyFleetFixture('actor'),
      context: { ...readyFleetFixture('actor').context!, capabilities: [] },
    },
  };
  renderScope(current);
  expect(screen.getByRole('alert')).toHaveTextContent('Fleet identity');
  expect(screen.queryByText('Private Fleet content')).not.toBeInTheDocument();
});
it('a late restore cannot overwrite a newly verified account or its Header', async () => {
  let finish!: (value: unknown) => void;
  const pending = new Promise((resolve) => {
    finish = resolve;
  });
  vi.spyOn(authService, 'resolveSession').mockReturnValue(
    pending as ReturnType<typeof authService.resolveSession>,
  );
  const boundary = vi.fn();
  function Controls() {
    const auth = useAuth();
    return (
      <>
        <button
          onClick={() => auth.setSession(session('account-b', 'New Fleet'))}
        >
          Use newly verified account
        </button>
        <ProtectedRoute>
          <Header />
          <div>Private Fleet content</div>
        </ProtectedRoute>
      </>
    );
  }
  render(
    <AuthProvider onSessionBoundary={boundary}>
      <MemoryRouter>
        <Controls />
      </MemoryRouter>
    </AuthProvider>,
  );
  expect(screen.queryByText('Private Fleet content')).not.toBeInTheDocument();
  fireEvent.click(
    screen.getByRole('button', { name: 'Use newly verified account' }),
  );
  expect(screen.getByText('Fleet · New Fleet')).toBeInTheDocument();
  await act(async () => {
    finish({
      success: true,
      data: session('account-a', 'Old Fleet'),
      timestamp: new Date().toISOString(),
    });
    await pending;
  });
  expect(screen.getByText('Fleet · New Fleet')).toBeInTheDocument();
  expect(screen.queryByText('Fleet · Old Fleet')).not.toBeInTheDocument();
  expect(boundary).toHaveBeenCalledTimes(2);
});
