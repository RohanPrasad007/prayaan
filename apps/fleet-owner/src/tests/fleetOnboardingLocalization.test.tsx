import { it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { renderFleetLanguage as render } from './render-fleet-language';
import { OnboardingPage } from '@/app/(onboarding)/onboarding/view';
import { ownerService } from '@/services';
import { createTextI18n, languages } from '@vt/i18n';
import { fleetResources } from '@/i18n/resources';
import { onboardingStates } from '@/i18n/onboarding';

const mocks = vi.hoisted(() => ({
  resolve: vi.fn(),
  signOut: vi.fn(),
  navigate: vi.fn(),
}));
vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ resolveSession: mocks.resolve, signOut: mocks.signOut }),
}));
vi.mock('react-router', async () => ({
  ...(await vi.importActual('react-router')),
  useNavigate: () => mocks.navigate,
}));
beforeEach(() => {
  vi.clearAllMocks();
  mocks.resolve.mockResolvedValue(false);
  mocks.signOut.mockResolvedValue(undefined);
});
afterEach(() => vi.restoreAllMocks());
function validFields() {
  fireEvent.change(screen.getByLabelText(/Company \/ Fleet Name/), {
    target: { value: 'Original_Fleet_Name' },
  });
  fireEvent.change(screen.getByLabelText(/Operating Phone/), {
    target: { value: '9823044812' },
  });
  fireEvent.change(screen.getByLabelText('State *'), {
    target: { value: 'Karnataka' },
  });
}
it('never registers another business after confirmed creation when identity refresh fails', async () => {
  const create = vi
    .spyOn(ownerService, 'createFleetBusiness')
    .mockResolvedValue(
      {} as Awaited<ReturnType<typeof ownerService.createFleetBusiness>>,
    );
  render(
    <MemoryRouter>
      <OnboardingPage />
    </MemoryRouter>,
  );
  validFields();
  const submit = screen.getByRole('button', {
    name: /Register Fleet Business/,
  });
  await act(async () => {
    fireEvent.submit(submit.closest('form')!);
  });
  await waitFor(() => expect(mocks.resolve).toHaveBeenCalledTimes(1));
  await act(async () => {
    fireEvent.submit(submit.closest('form')!);
  });
  expect(create).toHaveBeenCalledTimes(1);
  expect(create.mock.calls[0]?.[0].contactPersonName).toBeUndefined();
  expect(submit).toBeDisabled();
  expect(screen.getByLabelText(/Company \/ Fleet Name/)).toHaveValue(
    'Original_Fleet_Name',
  );
  fireEvent.change(screen.getByTestId('vt-language-selector'), {
    target: { value: 'hi' },
  });
  expect(screen.getByRole('status')).toHaveTextContent(
    'आपका फ़्लीट व्यवसाय सहेजा गया है',
  );
  expect(mocks.resolve).toHaveBeenCalledTimes(1);
  mocks.resolve.mockResolvedValueOnce(true);
  await act(async () => {
    fireEvent.click(
      screen.getByRole('button', { name: 'फ़्लीट पहचान दोबारा जाँचें' }),
    );
  });
  expect(create).toHaveBeenCalledTimes(1);
  expect(mocks.resolve).toHaveBeenCalledTimes(2);
  expect(mocks.navigate).toHaveBeenCalledExactlyOnceWith('/service-areas', {
    replace: true,
  });
});

it('actual onboarding catalogues preserve brand and canonical state values across all locales', () => {
  const titles = new Set();
  expect(onboardingStates).toHaveLength(21);
  for (const language of languages) {
    const t = createTextI18n(language, fleetResources).getFixedT(
      language,
      'vtFleetOnboarding',
    );
    titles.add(t('title'));
    expect(t('footer', { brand: 'Original_System_Title' })).toContain(
      'Original_System_Title',
    );
    for (const state of onboardingStates)
      expect(t(`states.${state}`)).not.toBe(`states.${state}`);
  }
  expect(titles.size).toBe(3);
});

it('language changes preserve an in-flight registration, raw state and normalized original payload without resolving or writing again', async () => {
  let reject!: (reason: unknown) => void;
  const create = vi.spyOn(ownerService, 'createFleetBusiness').mockReturnValue(
    new Promise((_resolve, fail) => {
      reject = fail;
    }),
  );
  render(
    <MemoryRouter>
      <OnboardingPage />
    </MemoryRouter>,
  );
  validFields();
  fireEvent.change(screen.getByLabelText('Contact Person Name'), {
    target: { value: '  Original_Contact  ' },
  });
  fireEvent.change(screen.getByLabelText('Base Mandi / City'), {
    target: { value: '  Original_City  ' },
  });
  fireEvent.change(screen.getByLabelText(/GSTIN/), {
    target: { value: '21aaacm1234f1z5' },
  });
  await act(async () => {
    fireEvent.submit(
      screen
        .getByRole('button', { name: /Register Fleet Business/ })
        .closest('form')!,
    );
  });
  fireEvent.change(screen.getByTestId('vt-language-selector'), {
    target: { value: 'kn' },
  });
  expect(
    screen.getByRole('heading', { name: 'ಫ್ಲೀಟ್ ವ್ಯವಹಾರ ನೋಂದಣಿ' }),
  ).toBeInTheDocument();
  expect(screen.getByLabelText(/ಕಂಪನಿ \/ ಫ್ಲೀಟ್ ಹೆಸರು/)).toHaveValue(
    'Original_Fleet_Name',
  );
  expect(screen.getByLabelText(/ರಾಜ್ಯ/)).toHaveValue('Karnataka');
  expect(screen.getByRole('option', { name: 'ಕರ್ನಾಟಕ' })).toHaveValue(
    'Karnataka',
  );
  expect(screen.getByLabelText(/GSTIN/)).toHaveValue('21aaacm1234f1z5');
  expect(create).toHaveBeenCalledExactlyOnceWith({
    name: 'Original_Fleet_Name',
    contactPersonName: 'Original_Contact',
    phone: '9823044812',
    city: 'Original_City',
    state: 'Karnataka',
    gstin: '21AAACM1234F1Z5',
  });
  expect(mocks.resolve).not.toHaveBeenCalled();
  await act(async () => {
    reject(
      Object.assign(new Error('Private English failure'), {
        code: 'SERVER_ERROR',
      }),
    );
  });
  expect(screen.getByRole('alert')).toHaveTextContent('SERVER_ERROR');
  expect(screen.getByRole('alert')).not.toHaveTextContent(
    'Private English failure',
  );
  expect(screen.getByLabelText(/ಕಂಪನಿ \/ ಫ್ಲೀಟ್ ಹೆಸರು/)).toHaveValue(
    'Original_Fleet_Name',
  );
});

it('validation errors switch languages without sending a registration or changing canonical selections', async () => {
  const create = vi.spyOn(ownerService, 'createFleetBusiness');
  render(
    <MemoryRouter>
      <OnboardingPage />
    </MemoryRouter>,
  );
  await act(async () => {
    fireEvent.submit(
      screen
        .getByRole('button', { name: /Register Fleet Business/ })
        .closest('form')!,
    );
  });
  fireEvent.change(screen.getByTestId('vt-language-selector'), {
    target: { value: 'hi' },
  });
  expect(
    screen.getByText('कंपनी / फ़्लीट का नाम कम से कम 3 अक्षरों का होना चाहिए।'),
  ).toBeInTheDocument();
  expect(
    screen.getByLabelText(/कंपनी \/ फ़्लीट का नाम/),
  ).toHaveAccessibleDescription(
    'कंपनी / फ़्लीट का नाम कम से कम 3 अक्षरों का होना चाहिए।',
  );
  fireEvent.change(screen.getByTestId('vt-language-selector'), {
    target: { value: 'kn' },
  });
  expect(screen.getByText('ರಾಜ್ಯ ಅಗತ್ಯ.')).toBeInTheDocument();
  expect(create).not.toHaveBeenCalled();
  expect(mocks.resolve).not.toHaveBeenCalled();
});

it.each(['FORBIDDEN', 'NOT_PROVISIONED'])(
  'uses %s protocol evidence without guessing activation from a 403 or server prose',
  async (code) => {
    vi.spyOn(ownerService, 'createFleetBusiness').mockRejectedValue(
      Object.assign(new Error('Private not provisioned backend prose'), {
        code,
        status: 403,
      }),
    );
    render(
      <MemoryRouter>
        <OnboardingPage />
      </MemoryRouter>,
    );
    validFields();
    await act(async () => {
      fireEvent.submit(
        screen
          .getByRole('button', { name: /Register Fleet Business/ })
          .closest('form')!,
      );
    });
    expect(Boolean(screen.queryByText('Admin Activation Required'))).toBe(
      code === 'NOT_PROVISIONED',
    );
    expect(screen.getByRole('alert')).toHaveTextContent(code);
    expect(screen.getByRole('alert')).not.toHaveTextContent(
      'Private not provisioned',
    );
    expect(mocks.resolve).not.toHaveBeenCalled();
  },
);

it('failed sign-out has localized recovery without exposing an unhandled server message', async () => {
  mocks.signOut.mockRejectedValue(new Error('Private revocation failure'));
  render(
    <MemoryRouter>
      <OnboardingPage />
    </MemoryRouter>,
  );
  fireEvent.change(screen.getByTestId('vt-language-selector'), {
    target: { value: 'kn' },
  });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'ಸೈನ್ ಔಟ್ ಮಾಡಿ' }));
  });
  expect(screen.getByRole('alert')).toHaveTextContent(
    'ಸರ್ವರ್ ಸೈನ್ ಔಟ್ ದೃಢಪಡಿಸಲಾಗಲಿಲ್ಲ',
  );
  expect(screen.getByRole('alert')).not.toHaveTextContent(
    'Private revocation failure',
  );
  expect(screen.getByRole('alert')).toHaveTextContent(
    'FLEET_SIGN_OUT_UNCONFIRMED',
  );
  expect(mocks.navigate).not.toHaveBeenCalled();
});
