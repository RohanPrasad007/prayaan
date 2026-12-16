import {
  render,
  screen,
  fireEvent,
  waitFor,
  act,
  cleanup,
  within,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { it, expect, vi, beforeEach, afterEach } from 'vitest';
import { TransportRequestsPage } from './view';
import { transportRequestService } from '@/services/transportRequest.service';
import { assignmentService } from '@/services/assignment.service';
import {
  createSuccessFeedback,
  createErrorFeedback,
} from '@/services/operationFeedback';
import type { TransportRequest } from '@/models';
const scope = vi.hoisted(() => ({ user: 'actor', business: 'fleet' }));
vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ session: { userId: scope.user } }),
}));
vi.mock('@/api/repositories/apiOwner.repository', () => ({
  apiOwnerRepository: { getActiveBusinessId: () => scope.business },
}));
vi.mock('@/components/pooling/PoolInvitations', () => ({
  PoolInvitations: () => null,
}));
vi.mock('@/components/pooling/ActivePooling', () => ({
  ActivePooling: () => null,
}));
const row = {
  id: 'request',
  displayRef: 'TR-Original',
  publicRef: 'TR-Original',
  ownerBusinessId: 'fleet',
  consignmentId: 'cargo',
  status: 'NEW',
  sourceStatus: 'OPEN',
  ownershipKnown: true,
  createdAt: '2026-12-14T00:00:00Z',
  routeSummary: 'Original route',
  origin: { locationName: 'Pickup', windowStart: '' },
  destination: { locationName: 'Drop', windowEnd: '' },
  cargo: {
    commodityName: 'Original cargo',
    weightKg: 12345,
    weightTonnes: 12.345,
    volumeM3: 32.75,
  },
  freightStatus: 'ACCEPTED',
  formattedEstimate: '₹12,345.67',
  consignmentStatus: 'PENDING',
} as TransportRequest;
function mount() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const tree = () => (
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <TransportRequestsPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
  return { client, tree, ...render(tree()) };
}
beforeEach(() => {
  scope.user = 'actor';
  scope.business = 'fleet';
  vi.spyOn(transportRequestService, 'listRequests').mockResolvedValue([row]);
  vi.spyOn(assignmentService, 'listAssignments').mockResolvedValue([]);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
it('confirms acceptance exactly once and preserves actual source facts in the cache', async () => {
  let finish!: (value: any) => void;
  const accept = vi
    .spyOn(transportRequestService, 'safeAcceptRequest')
    .mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
  const { client } = mount();
  fireEvent.click(await screen.findByTestId('accept-request'));
  const confirm = screen.getByRole('button', { name: 'Confirm acceptance' });
  fireEvent.click(confirm);
  fireEvent.click(confirm);
  await waitFor(() => expect(accept).toHaveBeenCalledOnce());
  vi.mocked(transportRequestService.listRequests).mockResolvedValue([
    { ...row, status: 'ACCEPTED', sourceStatus: 'ACCEPTED' },
  ]);
  await act(async () =>
    finish(createSuccessFeedback({ ...row, status: 'ACCEPTED' }, 'Saved')),
  );
  expect(await screen.findByText(/acceptance confirmed/)).toBeInTheDocument();
  expect(
    client.getQueryData<TransportRequest[]>([
      'fleet',
      'transport-requests',
      'actor',
      'fleet',
    ])?.[0].cargo.weightKg,
  ).toBe(12345);
});
it('validates decline, preserves failure draft, and requires refresh before retry', async () => {
  const reject = vi
    .spyOn(transportRequestService, 'safeRejectRequest')
    .mockResolvedValue(createErrorFeedback('Request changed.'));
  mount();
  fireEvent.click(await screen.findByTestId('decline-request'));
  fireEvent.click(screen.getByRole('button', { name: 'Confirm decline' }));
  expect(
    await screen.findByText('Enter a reason of 3–500 characters.'),
  ).toBeInTheDocument();
  expect(reject).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Decline reason (3–500 characters)'), {
    target: { value: 'No suitable vehicle' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm decline' }));
  await screen.findByRole('alert');
  expect(
    screen.getByLabelText('Decline reason (3–500 characters)'),
  ).toHaveValue('No suitable vehicle');
  expect(
    screen.getByRole('button', { name: 'Confirm decline' }),
  ).toBeDisabled();
  fireEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', {
      name: 'Refresh requests',
    }),
  );
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: 'Confirm decline' }),
    ).toBeEnabled(),
  );
  expect(
    screen.getByLabelText('Decline reason (3–500 characters)'),
  ).toHaveValue('No suitable vehicle');
});
it('cancels without a mutation and keeps queue filters on refresh', async () => {
  const reject = vi.spyOn(transportRequestService, 'safeRejectRequest');
  mount();
  fireEvent.click(await screen.findByTestId('decline-request'));
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(reject).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Search reference, route or cargo'), {
    target: { value: 'Original' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Refresh requests' }));
  await waitFor(() =>
    expect(transportRequestService.listRequests).toHaveBeenCalledTimes(2),
  );
  expect(screen.getByLabelText('Search reference, route or cargo')).toHaveValue(
    'Original',
  );
});
it('retires the pending mutation callback and decline draft on actor/business replacement', async () => {
  let finish!: (value: any) => void;
  vi.spyOn(transportRequestService, 'safeRejectRequest').mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const { rerender, tree } = mount();
  fireEvent.click(await screen.findByTestId('decline-request'));
  fireEvent.change(screen.getByLabelText('Decline reason (3–500 characters)'), {
    target: { value: 'No suitable vehicle' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm decline' }));
  await waitFor(() =>
    expect(transportRequestService.safeRejectRequest).toHaveBeenCalledOnce(),
  );
  scope.user = 'other';
  scope.business = 'second';
  vi.mocked(transportRequestService.listRequests).mockResolvedValue([]);
  rerender(tree());
  await screen.findByText('No requests returned');
  await act(async () =>
    finish(createSuccessFeedback({ ...row, status: 'REJECTED' }, 'Saved')),
  );
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.queryByText(/decline confirmed/)).not.toBeInTheDocument();
});
it('keeps readable requests when assignment checks fail and does not offer decline on open pool records', async () => {
  vi.mocked(assignmentService.listAssignments).mockRejectedValue(
    Error('Offline'),
  );
  vi.mocked(transportRequestService.listRequests).mockResolvedValue([
    { ...row, ownerBusinessId: '' },
  ]);
  mount();
  expect(await screen.findByText('TR-Original')).toBeInTheDocument();
  expect(screen.queryByTestId('decline-request')).not.toBeInTheDocument();
  expect(
    screen.getByText('Unclaimed pool requests cannot be declined.'),
  ).toBeInTheDocument();
});
