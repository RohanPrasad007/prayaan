import { beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import IssuesPage from './page';

const businessId = '550e8400-e29b-41d4-a716-446655440001';
const consignmentId = '550e8400-e29b-41d4-a716-446655440002';
const orderId = '550e8400-e29b-41d4-a716-446655440003';
const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  report: vi.fn(),
  getOrders: vi.fn(),
  getOrderById: vi.fn(),
}));
vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    status: 'authenticated',
    user: { id: 'user-1', business: { id: businessId } },
  }),
}));
vi.mock('@/features/workspace/workspace-context', () => ({
  useWorkspace: () => ({ activeBusinessId: businessId }),
}));
vi.mock('@/services', () => ({
  orderService: {
    getOrders: mocks.getOrders,
    getOrderById: mocks.getOrderById,
  },
}));
vi.mock('@/services/api/order-dispute-api.service', () => ({
  orderDisputeApiService: {
    list: mocks.list,
    report: mocks.report,
  },
}));

function renderIssues() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <IssuesPage />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  mocks.list.mockReset().mockResolvedValue([]);
  mocks.report.mockReset().mockResolvedValue({ id: 'new-dispute' });
  mocks.getOrders.mockReset().mockResolvedValue([]);
  mocks.getOrderById.mockReset();
});

it('shows a retryable connected read error without reading browser dispute records', async () => {
  mocks.list
    .mockRejectedValueOnce(new Error('API unavailable'))
    .mockResolvedValueOnce([]);
  renderIssues();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Could not load order issues',
  );
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(
    await screen.findByText(
      'No order issues have been reported for this business.',
    ),
  ).toBeInTheDocument();
});

it('reports a selected API order consignment with the active business', async () => {
  mocks.getOrders.mockResolvedValue([
    {
      orderId,
      orderReference: 'ORD-001',
      consignments: [{ consignmentId: `csg-${orderId}` }],
    },
  ]);
  mocks.getOrderById.mockResolvedValue({
    orderId,
    orderReference: 'ORD-001',
    buyerId: businessId,
    consignments: [{ consignmentId }],
  });
  renderIssues();
  fireEvent.click(screen.getByRole('button', { name: 'Report an issue' }));
  await screen.findByRole('option', { name: 'ORD-001' });
  fireEvent.change(await screen.findByLabelText('Order'), {
    target: { value: orderId },
  });
  expect(
    await screen.findByText(`ORD-001 · ${consignmentId}`),
  ).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Order consignment'), {
    target: { value: consignmentId },
  });
  fireEvent.change(screen.getByLabelText('Title'), {
    target: { value: 'Damaged crates' },
  });
  fireEvent.change(screen.getByLabelText('What happened?'), {
    target: { value: 'Several crates arrived damaged.' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Submit report' }));
  await waitFor(() =>
    expect(mocks.report).toHaveBeenCalledWith(
      expect.objectContaining({
        businessId,
        orderId,
        consignmentId,
        title: 'Damaged crates',
        desiredOutcome: 'INVESTIGATION',
      }),
      expect.anything(),
    ),
  );
  expect(mocks.getOrderById).toHaveBeenCalledWith(orderId);
});

it('does not offer consignments from another active membership', async () => {
  mocks.getOrders.mockResolvedValue([{ orderId, orderReference: 'ORD-002' }]);
  mocks.getOrderById.mockResolvedValue({
    orderId,
    orderReference: 'ORD-002',
    buyerId: 'another-business',
    consignments: [{ consignmentId, supplierId: 'different-seller' }],
  });
  renderIssues();
  fireEvent.click(screen.getByRole('button', { name: 'Report an issue' }));
  await screen.findByRole('option', { name: 'ORD-002' });
  fireEvent.change(await screen.findByLabelText('Order'), {
    target: { value: orderId },
  });
  await screen.findByText('No consignments are available for this business.');
  expect(
    screen.queryByText(`ORD-002 · ${consignmentId}`),
  ).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Submit report' })).toBeDisabled();
});
