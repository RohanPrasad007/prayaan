import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, expect, it, vi } from 'vitest';
import { ConnectedIssuesPage } from './connected-issues-page';

const businessId = '11111111-1111-4111-8111-111111111111';
const orderId = '22222222-2222-4222-8222-222222222222';
const consignmentId = '33333333-3333-4333-8333-333333333333';
const mocks = vi.hoisted(() => ({ list: vi.fn(), report: vi.fn(), getOrders: vi.fn(), getOrderById: vi.fn() }));
vi.mock('@/features/auth/auth-context', () => ({ useAuth: () => ({
  status: 'authenticated', user: { id: 'actor-1', business: { id: businessId } },
}) }));
vi.mock('@/features/workspace/workspace-context', () => ({ useWorkspace: () => ({ activeBusinessId: businessId }) }));
vi.mock('@/services', () => ({ orderService: { getOrders: mocks.getOrders, getOrderById: mocks.getOrderById } }));
vi.mock('@/services/api/order-dispute-api.service', () => ({ orderDisputeApiService: {
  list: mocks.list, report: mocks.report,
} }));

beforeEach(() => {
  Object.values(mocks).forEach((mock) => mock.mockReset());
  mocks.list.mockResolvedValue([]);
  mocks.getOrders.mockResolvedValue([{ orderId, orderReference: 'ORD-TEST' }]);
  mocks.getOrderById.mockResolvedValue({ orderId, orderReference: 'ORD-TEST', buyerId: businessId,
    consignments: [{ consignmentId, supplierId: 'seller-1' }] });
  mocks.report.mockResolvedValue({ id: 'dispute-1' });
});

it('submits a validated issue for a consignment in the selected business', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(<QueryClientProvider client={client}><ConnectedIssuesPage /></QueryClientProvider>);
  fireEvent.click(screen.getByRole('button', { name: 'Report an issue' }));
  await screen.findByRole('option', { name: 'ORD-TEST' });
  fireEvent.change(screen.getByLabelText('Order'), { target: { value: orderId } });
  await screen.findByRole('option', { name: `ORD-TEST · ${consignmentId}` });
  fireEvent.change(screen.getByLabelText('Order consignment'), { target: { value: consignmentId } });
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: '  Damaged bags  ' } });
  fireEvent.change(screen.getByLabelText('What happened?'), { target: { value: '  Three bags arrived torn.  ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Submit report' }));
  await waitFor(() => expect(mocks.report.mock.calls[0]?.[0]).toEqual(expect.objectContaining({
    businessId, orderId, consignmentId, title: 'Damaged bags',
    description: 'Three bags arrived torn.', category: 'OTHER', desiredOutcome: 'INVESTIGATION',
  })));
  await waitFor(() => expect(screen.queryByText('New consignment issue')).not.toBeInTheDocument());
});

it('keeps an invalid report local and shows field errors', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><ConnectedIssuesPage /></QueryClientProvider>);
  fireEvent.click(screen.getByRole('button', { name: 'Report an issue' }));
  await screen.findByRole('option', { name: 'ORD-TEST' });
  fireEvent.change(screen.getByLabelText('Order'), { target: { value: orderId } });
  await screen.findByRole('option', { name: `ORD-TEST · ${consignmentId}` });
  fireEvent.change(screen.getByLabelText('Order consignment'), { target: { value: consignmentId } });
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'No' } });
  fireEvent.change(screen.getByLabelText('What happened?'), { target: { value: 'Short' } });
  fireEvent.submit(screen.getByRole('button', { name: 'Submit report' }).closest('form')!);
  expect(await screen.findByText('Enter at least three characters.')).toBeInTheDocument();
  expect(screen.getByText('Enter at least ten characters.')).toBeInTheDocument();
  expect(mocks.report).not.toHaveBeenCalled();
});
