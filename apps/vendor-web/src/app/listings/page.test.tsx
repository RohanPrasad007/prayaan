import { cloneElement, type ReactElement } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ListingsPage from './page';
const state = vi.hoisted(() => ({
  businessId: '550e8400-e29b-41d4-a716-446655440001',
  list: vi.fn(),
  allowance: vi.fn(),
  subscription: vi.fn(),
  create: vi.fn(),
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    status: 'authenticated',
    user: { id: 'user', business: { id: state.businessId, name: 'QA Seller' } },
  }),
}));
vi.mock('@/features/workspace/workspace-context', () => ({
  useWorkspace: () => ({
    activeBusinessId: state.businessId,
    hasCapability: () => true,
  }),
}));
vi.mock('@/services', () => ({
  listingService: {
    getMyListings: state.list,
    getPriceEditAllowance: state.allowance,
  },
  subscriptionService: { getCurrentSubscription: state.subscription },
}));
vi.mock('@/features/listings/components/create-listing-dialog', () => ({
  CreateListingDialog: ({
    trigger,
  }: {
    trigger: ReactElement<{ onClick?: () => void }>;
  }) => cloneElement(trigger, { onClick: state.create }),
}));
const lot = {
  id: 'lot',
  sellerId: '550e8400-e29b-41d4-a716-446655440001',
  title: 'Premium Rice',
  commodity: 'Rice',
  originLocation: 'Surat',
  unit: 'KG',
  availableQuantity: 2000,
  minimumOrderQuantity: 100,
  sellerAskingPricePerUnit: 10,
  status: 'active',
  publicationStatus: 'PUBLISHED',
  images: [],
  packagingType: '',
  createdAt: '2026-12-14',
  packingProfiles: [],
};
function mount() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const tree = () => (
    <QueryClientProvider client={client}>
      <ListingsPage />
    </QueryClientProvider>
  );
  return { ...render(tree()), tree, client };
}
beforeEach(() => {
  vi.resetAllMocks();
  state.businessId = lot.sellerId;
  state.list.mockResolvedValue([lot]);
  state.allowance.mockResolvedValue({
    usedToday: 1,
    remainingToday: 4,
    limit: 5,
  });
  state.subscription.mockResolvedValue({
    status: 'active',
    entitlementActive: true,
  });
});
it('retains inventory when account checks fail and disables only affected controls', async () => {
  state.allowance.mockRejectedValue(Error('quota offline'));
  state.subscription.mockRejectedValue(Error('subscription offline'));
  mount();
  expect(
    await screen.findAllByRole('heading', { name: 'Premium Rice' }),
  ).toHaveLength(2);
  expect(
    await screen.findByText(/Inventory is still available/),
  ).toBeInTheDocument();
  expect(
    screen.getAllByRole('link', { name: 'Preview Premium Rice as Buyer' }),
  ).toHaveLength(2);
  expect(
    screen.getByRole('button', { name: 'Retry account checks' }),
  ).toBeEnabled();
  expect(
    screen
      .getAllByRole('button', {
        name: 'Price allowance unavailable',
        hidden: true,
      })
      .every((b) => b.hasAttribute('disabled')),
  ).toBe(true);
});
it('keeps a search miss distinct from a new Seller and clears the filter', async () => {
  mount();
  await screen.findAllByRole('heading', { name: 'Premium Rice' });
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search listings' }), {
    target: { value: 'missing product' },
  });
  expect(
    screen.getByRole('heading', { name: 'No listings match these filters' }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole('heading', { name: 'Create your first listing' }),
  ).not.toBeInTheDocument();
  const empty = screen
    .getByRole('heading', { name: 'No listings match these filters' })
    .closest('section')!;
  fireEvent.click(within(empty).getByRole('button', { name: 'Clear filters' }));
  expect(
    await screen.findAllByRole('heading', { name: 'Premium Rice' }),
  ).toHaveLength(2);
});
it('opens only the owned create trigger from the genuine empty state', async () => {
  state.list.mockResolvedValue([]);
  mount();
  const empty = (
    await screen.findByRole('heading', { name: 'Create your first listing' })
  ).closest('section')!;
  fireEvent.click(within(empty).getByRole('button', { name: 'Add listing' }));
  expect(state.create).toHaveBeenCalledOnce();
});
it('retires old inventory and search drafts during a business switch', async () => {
  const view = mount();
  await screen.findAllByRole('heading', { name: 'Premium Rice' });
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search listings' }), {
    target: { value: 'Rice' },
  });
  state.businessId = '550e8400-e29b-41d4-a716-446655440002';
  state.list.mockImplementation(() => new Promise(() => {}));
  view.rerender(view.tree());
  expect(
    screen.queryByRole('heading', { name: 'Premium Rice' }),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole('searchbox', { name: 'Search listings' }),
  ).toHaveValue('');
});
