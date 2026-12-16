import { expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router';
import { renderFleetLanguage as render } from './render-fleet-language';
import { AuthContext, type AuthContextType } from '@/context/AuthContext';
import {
  FleetOnboardingBoundary,
  useOnboardingCompletion,
} from '@/components/auth/FleetOnboardingBoundary';
import {
  onboardingFleetFixture,
  readyFleetFixture,
} from './fixtures/fleet-identity';

const createdId = '11111111-1111-4111-8111-111111111111';
function value(actor = 'actor-a', business?: string): AuthContextType {
  return {
    isInitializing: false,
    isAuthenticated: true,
    isExpired: false,
    session: {
      userId: actor,
      user: { userId: actor, businesses: [] },
      phone: '',
      active: true,
      token: 'session-cookie',
      signedInAt: 'controlled',
      fleetContext: business
        ? readyFleetFixture(actor, business)
        : onboardingFleetFixture(actor),
    },
    error: null,
    canRetrySession: false,
    isSigningOut: false,
    signOutError: null,
    resolveSession: vi.fn(async () => true),
    setSession: vi.fn(),
    signOut: vi.fn(async () => {}),
  };
}
function Reporter() {
  const report = useOnboardingCompletion();
  return (
    <button onClick={() => report(createdId)}>
      Controlled creation completed
    </button>
  );
}
function tree(state: AuthContextType) {
  return (
    <AuthContext.Provider value={state}>
      <MemoryRouter initialEntries={['/onboarding']}>
        <Routes>
          <Route
            path="/onboarding"
            element={
              <FleetOnboardingBoundary>
                <Reporter />
              </FleetOnboardingBoundary>
            }
          />
          <Route path="/dashboard" element={<p>Existing dashboard</p>} />
          <Route
            path="/service-areas"
            element={<p>Created business setup</p>}
          />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  );
}

it.each([
  { actor: 'actor-a', business: createdId, target: 'Created business setup' },
  {
    actor: 'actor-a',
    business: '22222222-2222-4222-8222-222222222222',
    target: 'Existing dashboard',
  },
  { actor: 'actor-b', business: createdId, target: 'Existing dashboard' },
])(
  'only the exact created business and actor use the setup destination: $actor / $business',
  ({ actor, business, target }) => {
    const first = value();
    const view = render(tree(first));
    fireEvent.click(
      screen.getByRole('button', { name: 'Controlled creation completed' }),
    );
    expect(first.resolveSession).not.toHaveBeenCalled();
    view.rerender(tree(value(actor, business)));
    expect(screen.getByText(target)).toBeInTheDocument();
  },
);
