import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LanguageSelector } from '@vt/ui/components/language-selector';
import { FleetLanguageProvider } from '@/app/language-provider';
import { ProfilePage } from '@/app/(portal)/profile/view';
import { ownerService, subscriptionService } from '@/services';
import { httpClient } from '@/api/client/httpClient';
import { profileStatusKey } from '@/i18n/profile';

const state = vi.hoisted(() => ({
  user: 'actor-a',
  business: '11111111-1111-4111-8111-111111111111',
  signOut: vi.fn(async () => {}),
  navigate: vi.fn(),
}));
vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ session: { userId: state.user }, signOut: state.signOut }),
}));
vi.mock('@/api/repositories/apiOwner.repository', () => ({
  apiOwnerRepository: { getActiveBusinessId: () => state.business },
}));
vi.mock('@/lib/navigation', () => ({
  useNavigate: () => state.navigate,
  Link: ({ to, children }: any) => <a href={to}>{children}</a>,
}));
function mount() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  render(
    <FleetLanguageProvider>
      <QueryClientProvider client={client}>
        <LanguageSelector />
        <ProfilePage />
      </QueryClientProvider>
    </FleetLanguageProvider>,
  );
  return client;
}
async function language(value: string) {
  await act(async () => {
    fireEvent.change(screen.getByTestId('vt-language-selector'), {
      target: { value },
    });
  });
}
beforeEach(() => {
  state.user = 'actor-a';
  state.business = '11111111-1111-4111-8111-111111111111';
  state.signOut.mockReset();
  state.signOut.mockResolvedValue();
  state.navigate.mockReset();
  vi.spyOn(ownerService, 'getBusinessWorkspace').mockResolvedValue({
    name: 'Original_Fleet_Services',
    publicRef: 'Original_ref_123',
    status: 'ACTIVE',
  } as any);
  vi.spyOn(ownerService, 'getOwnerProfile').mockResolvedValue({
    displayName: 'Original owner name',
    email: 'owner@example.test',
    phoneE164: '+919876543210',
  } as any);
  vi.spyOn(subscriptionService, 'getCurrentSubscription').mockResolvedValue({
    status: 'ACTIVE',
  } as any);
  vi.spyOn(httpClient, 'get').mockResolvedValue({
    data: [],
    metrics: {
      sampleCount: 2,
      overallMean: '4.50',
      communicationMean: '4.00',
      timelinessMean: '5.00',
      status: 'LIMITED_SAMPLE',
      notice: 'Original server policy',
    },
  });
});
afterEach(() => vi.restoreAllMocks());

it('translates the complete profile/ratings surface without altering original records, score precision or Query state', async () => {
  const client = mount();
  await screen.findByText('Original_Fleet_Services');
  await screen.findByText('4.50 / 5 · 2 published reviews');
  const calls = vi.mocked(httpClient.get).mock.calls.length;
  await language('hi');
  await language('kn');
  expect(screen.getByTestId('profile-page')).toHaveAttribute('lang', 'kn-IN');
  expect(
    screen.getByRole('region', { name: 'ಫ್ಲೀಟ್ ರೇಟಿಂಗ್‌ಗಳು' }),
  ).toHaveTextContent('4.50 / 5');
  expect(
    screen.getByRole('region', { name: 'ಫ್ಲೀಟ್ ರೇಟಿಂಗ್‌ಗಳು' }),
  ).toHaveTextContent('ಐದಕ್ಕಿಂತ ಕಡಿಮೆ');
  for (const value of [
    'Original_Fleet_Services',
    'Original_ref_123',
    'Original owner name',
    'owner@example.test',
    '+919876543210',
  ])
    expect(screen.getByText(value, { exact: false })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'ಬಿಲ್ಲಿಂಗ್ ನೋಡಿ' })).toHaveAttribute(
    'href',
    '/subscription/billing',
  );
  expect(ownerService.getOwnerProfile).toHaveBeenCalledOnce();
  expect(ownerService.getBusinessWorkspace).toHaveBeenCalledOnce();
  expect(subscriptionService.getCurrentSubscription).toHaveBeenCalledOnce();
  expect(httpClient.get).toHaveBeenCalledTimes(calls);
  expect(
    client.getQueryData(['fleet', 'ratings', state.user, state.business]),
  ).toMatchObject({
    metrics: { overallMean: '4.50', notice: 'Original server policy' },
  });
  expect(state.signOut).not.toHaveBeenCalled();
});

it('keeps an in-flight profile read through language changes without duplicating it', async () => {
  let finish!: (value: any) => void;
  vi.mocked(ownerService.getOwnerProfile).mockReturnValue(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  mount();
  await screen.findByTestId('profile-page-loading');
  await language('kn');
  expect(screen.getByRole('status')).toHaveAccessibleName(
    'ಮಾಲೀಕರ ಪ್ರೊಫೈಲ್ ಮತ್ತು ಕಾರ್ಯಸ್ಥಳ ಲೋಡ್ ಆಗುತ್ತಿವೆ...',
  );
  expect(ownerService.getOwnerProfile).toHaveBeenCalledOnce();
  await act(async () => {
    finish({ displayName: 'Original delayed owner' });
  });
  await screen.findByText('Original delayed owner');
});

it('keeps stale profile recovery explicit and hides arbitrary server error text', async () => {
  const client = mount();
  await screen.findByText('Original owner name');
  vi.mocked(ownerService.getOwnerProfile).mockRejectedValueOnce(
    new Error('Private original upstream detail'),
  );
  await act(async () => {
    await client.invalidateQueries({
      queryKey: ['fleet', 'profile', state.user, state.business],
    });
  });
  const alert = await screen.findByRole('alert');
  expect(alert).toHaveTextContent('Previous details are shown');
  expect(alert).toHaveTextContent('FLEET_PROFILE_UNAVAILABLE');
  expect(alert).not.toHaveTextContent('Private original upstream detail');
  await language('kn');
  expect(ownerService.getOwnerProfile).toHaveBeenCalledTimes(2);
  expect(screen.getByText('Original owner name')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ' }));
  await waitFor(() =>
    expect(ownerService.getOwnerProfile).toHaveBeenCalledTimes(3),
  );
  await waitFor(() =>
    expect(screen.queryByRole('alert')).not.toBeInTheDocument(),
  );
});

it('does not repeat a pending logout on language change or rapid click; failed logout is not logged or called successful', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  let reject!: (error: Error) => void;
  state.signOut.mockReturnValueOnce(
    new Promise<void>((_resolve, fail) => {
      reject = fail;
    }),
  );
  mount();
  await screen.findByText('Original owner name');
  fireEvent.click(screen.getByTestId('sign-out-btn'));
  fireEvent.click(screen.getByTestId('sign-out-btn'));
  await language('kn');
  expect(screen.getByTestId('sign-out-btn')).toBeDisabled();
  expect(state.signOut).toHaveBeenCalledOnce();
  await act(async () => {
    reject(new Error('Private revocation failure'));
  });
  expect(screen.getByRole('alert')).toHaveTextContent(
    'FLEET_SIGN_OUT_UNCONFIRMED',
  );
  expect(screen.getByRole('alert')).not.toHaveTextContent(
    'Private revocation failure',
  );
  expect(log).not.toHaveBeenCalled();
  expect(state.navigate).not.toHaveBeenCalled();
  fireEvent.click(screen.getByTestId('sign-out-btn'));
  await waitFor(() => expect(state.signOut).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(state.navigate).toHaveBeenCalledWith('/login'));
});

it('never reads profile or ratings without both actor and business and never maps an unknown status to approval', async () => {
  state.business = '';
  mount();
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Select a fleet business',
  );
  await language('hi');
  expect(ownerService.getOwnerProfile).not.toHaveBeenCalled();
  expect(httpClient.get).not.toHaveBeenCalled();
  expect(profileStatusKey('ACTIVE')).toBe('ACTIVE');
  expect(profileStatusKey('toString')).toBeUndefined();
  expect(profileStatusKey('UNRECOGNIZED')).toBeUndefined();
});
