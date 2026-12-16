import { FleetLanguageProvider } from '@/app/language-provider';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, it, expect, vi } from 'vitest';
import { ProfilePage } from './view';
import { httpClient } from '@/api/client/httpClient';
const scope = vi.hoisted(() => ({ user: 'user-a', business: 'business-a' }));
vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ session: { userId: scope.user }, signOut: vi.fn() }),
}));
vi.mock('@/api/repositories/apiOwner.repository', () => ({
  apiOwnerRepository: { getActiveBusinessId: () => scope.business },
}));
vi.mock('@/lib/navigation', () => ({
  useNavigate: () => vi.fn(),
  Link: ({ children, to }: any) => <a href={to}>{children}</a>,
}));
vi.mock('@/services', () => ({
  ownerService: {
    getBusinessWorkspace: async () => ({
      name: 'Fleet business',
      publicRef: 'BUS-1',
      status: 'ACTIVE',
    }),
    getOwnerProfile: async () => ({
      displayName: 'Owner',
      email: 'owner@example.test',
    }),
  },
  subscriptionService: {
    getCurrentSubscription: async () => ({ status: 'ACTIVE' }),
  },
}));
function mount() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrap = (node: React.ReactNode) => (
    <FleetLanguageProvider>
      <QueryClientProvider client={client}>{node}</QueryClientProvider>
    </FleetLanguageProvider>
  );
  return { ...render(wrap(<ProfilePage />)), wrap, client };
}
beforeEach(() => {
  scope.user = 'user-a';
  scope.business = 'business-a';
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
it('renders ratings in the real connected ProfilePage with an empty history', async () => {
  vi.spyOn(httpClient, 'get').mockResolvedValue({
    data: [],
    metrics: {
      sampleCount: 0,
      status: 'NO_RATINGS',
      notice: 'No inferred positive score',
    },
  });
  mount();
  expect(
    await screen.findByRole('region', { name: 'Fleet ratings' }),
  ).toBeInTheDocument();
  expect(await screen.findByText(/No ratings yet/)).toBeInTheDocument();
  expect(screen.getByText('SIGN OUT')).toBeInTheDocument();
});
it('shows populated scoped ratings and replaces them after the account/business changes', async () => {
  const get = vi.spyOn(httpClient, 'get').mockResolvedValue({
    data: [],
    metrics: {
      sampleCount: 2,
      overallMean: '4.50',
      communicationMean: '4',
      timelinessMean: '5',
      status: 'LIMITED_SAMPLE',
      notice: 'Limited data',
    },
  });
  const view = mount();
  expect(
    await screen.findByText('4.50 / 5 · 2 published reviews'),
  ).toBeInTheDocument();
  scope.user = 'user-b';
  scope.business = 'business-b';
  get.mockResolvedValue({
    data: [],
    metrics: { sampleCount: 0, status: 'NO_RATINGS', notice: 'No data' },
  });
  view.rerender(view.wrap(<ProfilePage />));
  expect(await screen.findByText(/No ratings yet/)).toBeInTheDocument();
  expect(
    screen.queryByText('4.50 / 5 · 2 published reviews'),
  ).not.toBeInTheDocument();
  expect(get).toHaveBeenLastCalledWith(
    '/api/v1/businesses/business-b/reviews',
    { preserveEnvelope: true },
  );
});
it('keeps profile usable when ratings fail and retries the ratings request', async () => {
  const get = vi
    .spyOn(httpClient, 'get')
    .mockRejectedValueOnce(new Error('Offline'));
  mount();
  expect(await screen.findByText(/Could not load ratings/)).toBeInTheDocument();
  expect(screen.getByText('Owner')).toBeInTheDocument();
  get.mockResolvedValue({
    data: [],
    metrics: { sampleCount: 0, status: 'NO_RATINGS', notice: 'No data' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Retry ratings' }));
  expect(await screen.findByText(/No ratings yet/)).toBeInTheDocument();
});
