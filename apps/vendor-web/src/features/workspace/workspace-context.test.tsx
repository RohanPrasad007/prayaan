import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  render,
  screen,
  waitFor,
  cleanup,
  fireEvent,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { WorkspaceProvider, useWorkspace } from './workspace-context';
import { WorkspaceDashboard } from '@/components/dashboard/WorkspaceDashboard';
import { saveVendorMode } from './workspace-preference';
const mocks = vi.hoisted(() => ({
  pathname: '/dashboard/seller',
  tab: '',
  push: vi.fn(),
  replace: vi.fn(),
  userId: 'actor-a',
  businessId: '550e8400-e29b-41d4-a716-446655440001',
  caps: ['BUYER', 'SELLER'],
  listings: vi.fn(),
  orders: vi.fn(),
  allowance: vi.fn(),
  threads: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  usePathname: () => mocks.pathname,
  useSearchParams: () =>
    new URLSearchParams(mocks.tab ? `tab=${mocks.tab}` : ''),
  useRouter: () => ({ push: mocks.push, replace: mocks.replace }),
}));
vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    status: 'authenticated',
    user: {
      id: mocks.userId,
      business: { id: mocks.businessId },
      capabilities: mocks.caps.map((capability) => ({
        capability,
        status: 'ACTIVE',
      })),
    },
  }),
}));
vi.mock('@/services', () => ({
  orderService: {
    getDashboardOrders: async () => ({
      orders: await mocks.orders(),
      unavailableCount: 0,
      hasMore: false,
    }),
  },
  listingService: {
    getMyListings: mocks.listings,
    getPriceEditAllowance: mocks.allowance,
  },
  negotiationService: { getNegotiations: mocks.threads },
}));
function Probe() {
  const ws = useWorkspace();
  return (
    <>
      <output data-testid="shared-mode">{ws.activeWorkspace}</output>
      <button onClick={() => ws.setActiveWorkspace('BUYER')}>
        Choose Buying
      </button>
    </>
  );
}
let client: QueryClient;
beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  mocks.pathname = '/dashboard/seller';
  mocks.tab = '';
  mocks.userId = 'actor-a';
  mocks.businessId = '550e8400-e29b-41d4-a716-446655440001';
  mocks.caps = ['BUYER', 'SELLER'];
  mocks.orders.mockResolvedValue([]);
  mocks.listings.mockResolvedValue([]);
  mocks.allowance.mockResolvedValue({ remainingToday: 2, limit: 2 });
  mocks.threads.mockResolvedValue([]);
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(() => {
  cleanup();
  client.clear();
});
const tree = () => (
  <QueryClientProvider client={client}>
    <WorkspaceProvider>
      <WorkspaceDashboard />
      <Probe />
    </WorkspaceProvider>
  </QueryClientProvider>
);
it('keeps a direct Selling dashboard and shared workspace in agreement over a saved Buying preference', async () => {
  saveVendorMode(mocks.userId, mocks.businessId, 'BUYER', ['BUYER', 'SELLER']);
  render(tree());
  expect(
    await screen.findByRole('heading', { name: 'Seller dashboard' }),
  ).toBeVisible();
  await waitFor(() =>
    expect(screen.getByTestId('shared-mode')).toHaveTextContent('SELLER'),
  );
});

it.each(['seller', 'selling'])(
  'restores explicit %s query before any role-specific query',
  async (tab) => {
    mocks.pathname = '/dashboard';
    mocks.tab = tab;
    saveVendorMode(mocks.userId, mocks.businessId, 'BUYER', [
      'BUYER',
      'SELLER',
    ]);
    render(tree());
    expect(screen.getByTestId('shared-mode')).toHaveTextContent('SELLER');
    await waitFor(() => expect(mocks.listings).toHaveBeenCalledTimes(1));
    expect(screen.getByRole('button', { name: 'Selling' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  },
);
it.each(['buyer', 'buying'])(
  'honours explicit %s over saved Selling',
  async (tab) => {
    mocks.pathname = '/dashboard';
    mocks.tab = tab;
    saveVendorMode(mocks.userId, mocks.businessId, 'SELLER', [
      'BUYER',
      'SELLER',
    ]);
    render(tree());
    expect(screen.getByTestId('shared-mode')).toHaveTextContent('BUYER');
    expect(mocks.listings).not.toHaveBeenCalled();
  },
);
it('rejects a seller URL without Seller capability and does not query seller resources', () => {
  mocks.caps = ['BUYER'];
  render(tree());
  expect(screen.getByTestId('shared-mode')).toHaveTextContent('BUYER');
  expect(mocks.listings).not.toHaveBeenCalled();
  expect(mocks.allowance).not.toHaveBeenCalled();
});
it('uses scoped preference on direct orders and resets at actor/business boundaries', () => {
  mocks.pathname = '/orders';
  saveVendorMode(mocks.userId, mocks.businessId, 'SELLER', ['BUYER', 'SELLER']);
  const view = render(tree());
  expect(screen.getByTestId('shared-mode')).toHaveTextContent('SELLER');
  mocks.businessId = '550e8400-e29b-41d4-a716-446655440002';
  view.rerender(tree());
  expect(screen.getByTestId('shared-mode')).toHaveTextContent('BUYER');
  mocks.userId = 'actor-b';
  mocks.businessId = '550e8400-e29b-41d4-a716-446655440001';
  view.rerender(tree());
  expect(screen.getByTestId('shared-mode')).toHaveTextContent('BUYER');
});
it('keeps explicit clicks and URL back/forward selection in one shared flow', () => {
  const view = render(tree());
  fireEvent.click(screen.getByRole('button', { name: 'Choose Buying' }));
  expect(mocks.push).toHaveBeenCalledWith('/dashboard?tab=buying');
  mocks.pathname = '/dashboard';
  mocks.tab = 'buying';
  view.rerender(tree());
  expect(screen.getByTestId('shared-mode')).toHaveTextContent('BUYER');
  mocks.pathname = '/dashboard/seller';
  mocks.tab = '';
  view.rerender(tree());
  expect(screen.getByTestId('shared-mode')).toHaveTextContent('SELLER');
  mocks.pathname = '/dashboard/buyer';
  view.rerender(tree());
  expect(screen.getByTestId('shared-mode')).toHaveTextContent('BUYER');
});
