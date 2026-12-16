import { expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { renderFleetLanguage as render } from './render-fleet-language';
import { AuthContext, type AuthContextType } from '@/context/AuthContext';
import { ProtectedRoute } from '@/routes/ProtectedRoute';
import { readyFleetFixture } from './fixtures/fleet-identity';
import { createTextI18n, languages } from '@vt/i18n';
import { fleetResources } from '@/i18n/resources';

const actor = 'controlled-actor',
  business = '11111111-1111-4111-8111-111111111111';
function context(overrides: Partial<AuthContextType> = {}): AuthContextType {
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
      fleetContext: readyFleetFixture(actor, business, 'Original_Fleet'),
    },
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
const tree = (state: AuthContextType) => (
  <AuthContext.Provider value={state}>
    <MemoryRouter initialEntries={['/vehicles']}>
      <ProtectedRoute>
        <input
          aria-label="Original private draft"
          defaultValue="Original private value"
        />
      </ProtectedRoute>
    </MemoryRouter>
  </AuthContext.Provider>
);
const choose = (value: string) =>
  fireEvent.change(screen.getByTestId('vt-language-selector'), {
    target: { value },
  });

it('composed access catalogues preserve original business/brand names and keep distinct locales', () => {
  const titles = new Set();
  for (const language of languages) {
    const t = createTextI18n(language, fleetResources).getFixedT(
      language,
      'vtFleetAccess',
    );
    titles.add(t('chooseTitle'));
    expect(t('useBusiness', { business: 'Original_Fleet_Name' })).toContain(
      'Original_Fleet_Name',
    );
    expect(t('chooseHelp', { brand: 'Original_Brand' })).toContain(
      'Original_Brand',
    );
  }
  expect(titles.size).toBe(3);
});

it('throttled private drafts stay mounted and hidden across language switches and return only with confirmed ready context', () => {
  const state = context(),
    view = render(tree(state));
  fireEvent.change(screen.getByLabelText('Original private draft'), {
    target: { value: 'Untouched_private_draft' },
  });
  const throttled = {
    ...state,
    isSessionThrottled: true,
    sessionRetryAt: Date.now() + 60_000,
    error: 'Private English backend failure',
  };
  view.rerender(tree(throttled));
  expect(screen.queryByLabelText('Original private draft')).not.toBeVisible();
  choose('hi');
  expect(screen.getByRole('alert')).toHaveTextContent(
    'FLEET_SESSION_THROTTLED',
  );
  expect(screen.getByRole('alert')).not.toHaveTextContent(
    'Private English backend failure',
  );
  expect(
    screen.getByRole('button', { name: 'फ़्लीट पहचान दोबारा जाँचें' }),
  ).toBeDisabled();
  choose('kn');
  expect(screen.getByRole('main')).toHaveAttribute('lang', 'kn-IN');
  expect(state.resolveSession).not.toHaveBeenCalled();
  expect(state.signOut).not.toHaveBeenCalled();
  view.rerender(tree(state));
  expect(screen.getByLabelText('Original private draft')).toHaveValue(
    'Untouched_private_draft',
  );
  expect(screen.getByLabelText('Original private draft')).toBeVisible();
});

it('authorized multi-business choice translates only presentation and sends the exact selected business ID once', () => {
  const state = context();
  state.session!.fleetContext = {
    app: 'fleet',
    userId: actor,
    displayName: 'Original_operator',
    state: 'AMBIGUOUS',
    context: null,
    choices: [
      {
        businessId: business,
        businessName: 'Original_Fleet_One',
        capabilities: ['FLEET_OPERATOR'],
      },
      {
        businessId: '22222222-2222-4222-8222-222222222222',
        businessName: 'Original_Fleet_Two',
        capabilities: ['FLEET_OPERATOR'],
      },
    ],
  };
  render(tree(state));
  choose('kn');
  expect(
    screen.getByRole('heading', { name: 'ನಿಮ್ಮ ಫ್ಲೀಟ್ ಕಾರ್ಯಸ್ಥಳ ಆರಿಸಿ' }),
  ).toBeInTheDocument();
  expect(
    screen.queryByLabelText('Original private draft'),
  ).not.toBeInTheDocument();
  expect(state.resolveSession).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByRole('button', { name: 'Original_Fleet_Two ಬಳಸಿ' }),
  );
  expect(state.resolveSession).toHaveBeenCalledExactlyOnceWith(
    '22222222-2222-4222-8222-222222222222',
  );
  expect(state.signOut).not.toHaveBeenCalled();
});

it('initialization remains inaccessible to private content while public locale controls and named progress remain available', () => {
  const state = context({ isInitializing: true });
  render(tree(state));
  choose('hi');
  const loading = screen.getByTestId('initial-session-loading-screen');
  expect(loading).toHaveAttribute('lang', 'hi-IN');
  expect(loading).toHaveTextContent('ऐप तैयार हो रहा है');
  expect(
    within(loading).getByRole('progressbar', { name: 'सत्र की जाँच हो रही है' }),
  ).toBeInTheDocument();
  expect(
    screen.queryByLabelText('Original private draft'),
  ).not.toBeInTheDocument();
  expect(state.resolveSession).not.toHaveBeenCalled();
});

it('access denied and malformed identity remain closed with translated recovery and stable non-sensitive diagnostics', () => {
  const state = context();
  state.session!.fleetContext = {
    app: 'fleet',
    userId: actor,
    displayName: 'Original_operator',
    state: 'ACCESS_DENIED',
    context: null,
    choices: [],
  };
  const view = render(tree(state));
  choose('kn');
  expect(screen.getByRole('alert')).toHaveTextContent('FLEET_ACCESS_DENIED');
  expect(screen.getByRole('alert')).toHaveTextContent('FLEET_OPERATOR');
  expect(
    screen.queryByLabelText('Original private draft'),
  ).not.toBeInTheDocument();
  const invalid = context();
  invalid.session!.user = { userId: 'other-account', businesses: [] };
  view.rerender(tree(invalid));
  expect(screen.getByRole('alert')).toHaveTextContent('FLEET_IDENTITY_INVALID');
  expect(
    screen.queryByLabelText('Original private draft'),
  ).not.toBeInTheDocument();
  expect(invalid.resolveSession).not.toHaveBeenCalled();
});
