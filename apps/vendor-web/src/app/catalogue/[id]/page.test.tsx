import { Suspense } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, expect, it, vi } from 'vitest';
import ProductDetailPage from './page';
vi.mock('@/features/reviews/business-reviews', () => ({
  BusinessReviews: () => null,
}));
import { vendorQueryKeys } from '@/features/query/keys';

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
}));

const lotId = '550e8400-e29b-41d4-a716-446655440001';
const businessId = '550e8400-e29b-41d4-a716-446655440002';
const mocks = vi.hoisted(() => ({
  getProductById: vi.fn(),
  authStatus: 'authenticated',
}));
vi.mock('@/services', () => ({
  catalogueService: { getProductById: mocks.getProductById },
}));
vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    status: mocks.authStatus,
    user:
      mocks.authStatus === 'authenticated'
        ? { id: 'user-1', business: { id: businessId } }
        : null,
  }),
}));
vi.mock('@/features/workspace/workspace-context', () => ({
  useWorkspace: () => ({ activeBusinessId: businessId }),
}));
vi.mock('@/features/catalogue/components/benchmark-comparison-card', () => ({
  BenchmarkComparisonCard: () => null,
}));
vi.mock('@/features/catalogue/components/product-procurement-card', () => ({
  ProductProcurementCard: () => <div>Procurement controls</div>,
}));

const product = {
  id: lotId,
  sellerId: 'seller-1',
  sellerBusinessName: 'Mandi Seller',
  title: 'Wheat lot',
  commodity: 'Wheat',
  originLocation: 'Pune',
  unit: 'quintal',
  availableQuantity: 20,
  minimumOrderQuantity: 1,
  sellerAskingPricePerUnit: 100,
  status: 'active',
  packagingType: 'Bag',
  images: [],
  createdAt: '2026-12-01T00:00:00Z',
};

async function renderDetail(withCachedProduct = false) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  if (withCachedProduct)
    client.setQueryData(
      vendorQueryKeys.catalogueProduct('user-1', businessId, lotId),
      product,
    );
  await act(async () => {
    render(
      <QueryClientProvider client={client}>
        <Suspense fallback={<p>Loading route</p>}>
          <ProductDetailPage params={Promise.resolve({ id: lotId })} />
        </Suspense>
      </QueryClientProvider>,
    );
  });
  return client;
}

beforeEach(() => {
  mocks.getProductById.mockReset();
  mocks.authStatus = 'authenticated';
});

it('shows a retryable connected API failure and loads the real lot on retry', async () => {
  mocks.getProductById
    .mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValue(product);
  const client = await renderDetail();
  expect(
    await screen.findByRole('heading', { name: 'Lot unavailable' }),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(
    await screen.findByRole('heading', { name: 'Wheat lot' }),
  ).toBeInTheDocument();
  expect(mocks.getProductById).toHaveBeenCalledWith(lotId);
  client.clear();
});

it('keeps an API 404 as lot not found', async () => {
  mocks.getProductById.mockRejectedValue(
    Object.assign(new Error('Missing'), { status: 404 }),
  );
  const client = await renderDetail();
  expect(
    await screen.findByRole('heading', { name: 'Lot Not Found' }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Retry' }),
  ).not.toBeInTheDocument();
  client.clear();
});

it('hides cached procurement controls when the server now returns 404', async () => {
  mocks.getProductById.mockRejectedValue(
    Object.assign(new Error('Archived'), { status: 404 }),
  );
  const client = await renderDetail(true);
  expect(
    await screen.findByRole('heading', { name: 'Lot Not Found' }),
  ).toBeInTheDocument();
  expect(screen.queryByText('Procurement controls')).not.toBeInTheDocument();
  client.clear();
});

it('does not offer procurement from cached data after a failed refresh', async () => {
  mocks.getProductById.mockRejectedValue(new Error('Offline'));
  const client = await renderDetail(true);
  expect(
    await screen.findByRole('heading', { name: 'Lot unavailable' }),
  ).toBeInTheDocument();
  expect(screen.queryByText('Procurement controls')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  client.clear();
});

it('offers sign-in without querying the API when no session exists', async () => {
  mocks.authStatus = 'unauthenticated';
  const client = await renderDetail();
  expect(screen.getByRole('link', { name: 'Go to sign in' })).toHaveAttribute(
    'href',
    '/login',
  );
  expect(mocks.getProductById).not.toHaveBeenCalled();
  client.clear();
});

it('does not invent pooling eligibility, dispatch readiness or supplier verification', async () => {
  mocks.getProductById.mockResolvedValue({
    ...product,
    description: 'Rice - 50 kg test bags',
  });
  const client = await renderDetail();
  expect(await screen.findByText('Rice - 50 kg test bags')).toBeInTheDocument();
  expect(
    await screen.findByText('Shared transport subject to route check'),
  ).toBeInTheDocument();
  expect(screen.getByText('Seller confirmation required')).toBeInTheDocument();
  expect(screen.queryByText(/Delhi–Jaipur/)).not.toBeInTheDocument();
  expect(screen.queryByText('Verified Mandi Partner')).not.toBeInTheDocument();
  client.clear();
});
