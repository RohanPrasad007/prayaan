import { Suspense } from 'react';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import IssueDetailPage from './page';

const businessId = '550e8400-e29b-41d4-a716-446655440001';
const disputeId = '550e8400-e29b-41d4-a716-446655440002';
const mocks = vi.hoisted(() => ({ detail: vi.fn(), reply: vi.fn() }));
vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    status: 'authenticated',
    user: { id: 'user-1', business: { id: businessId } },
  }),
}));
vi.mock('@/features/workspace/workspace-context', () => ({
  useWorkspace: () => ({ activeBusinessId: businessId }),
}));
vi.mock('@/services/api/order-dispute-api.service', () => ({
  orderDisputeApiService: {
    detail: mocks.detail,
    reply: mocks.reply,
  },
}));

it('retries a connected detail failure and sends a reply through the API', async () => {
  const issue = {
    id: disputeId,
    order_id: '550e8400-e29b-41d4-a716-446655440003',
    order_public_ref: 'ORD-001',
    buyer_business_id: businessId,
    seller_business_id: '550e8400-e29b-41d4-a716-446655440004',
    category: 'OTHER',
    status: 'OPEN',
    title: 'Damaged crates',
    description: 'Several crates arrived damaged.',
    desired_outcome: 'INVESTIGATION',
    triage_due_at: '2026-12-04T12:00:00Z',
    updates: [],
  };
  mocks.detail
    .mockReset()
    .mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValueOnce(issue)
    .mockResolvedValueOnce({
      ...issue,
      updates: [
        {
          id: 'update-1',
          author_business_id: businessId,
          created_at: '2026-12-02T12:00:00Z',
          message: 'Please investigate.',
        },
      ],
    });
  mocks.reply.mockReset().mockResolvedValue(undefined);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  await act(async () => {
    render(
      <QueryClientProvider client={client}>
        <Suspense fallback={<div>Loading route</div>}>
          <IssueDetailPage params={Promise.resolve({ id: disputeId })} />
        </Suspense>
      </QueryClientProvider>,
    );
  });
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Could not load order issue',
  );
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(
    await screen.findByRole('heading', { name: 'Damaged crates' }),
  ).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Reply'), {
    target: { value: 'Please investigate.' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Send reply' }));
  await waitFor(() =>
    expect(mocks.reply).toHaveBeenCalledWith(disputeId, {
      businessId,
      message: 'Please investigate.',
    }),
  );
  expect(await screen.findByText('Please investigate.')).toBeInTheDocument();
  client.clear();
});
