import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import type { DriverAssignment } from '@/models';
import { AssignmentsPage } from './view';

const mocks = vi.hoisted(() => ({
  userId: 'user-one',
  businessId: 'business-one',
  listAssignments: vi.fn(),
}));

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ session: { user: { userId: mocks.userId } } }),
}));
vi.mock('@/api/repositories/apiOwner.repository', () => ({
  apiOwnerRepository: { getActiveBusinessId: () => mocks.businessId },
}));
vi.mock('@/services/assignment.service', () => ({
  assignmentService: { listAssignments: mocks.listAssignments },
}));

const assignment = {
  id: 'assignment-one',
  publicRef: 'ASN-001',
  tripId: 'trip-one',
  transportRequestId: 'request-one',
  transportRequestRef: 'TR-001',
  ownerBusinessId: 'business-one',
  vehicleId: 'vehicle-one',
  vehicleRegistration: 'MH-01-AB-1234',
  driverId: 'driver-one',
  driverName: 'Driver One',
  category: 'ACTIVE',
  status: 'IN_PROGRESS',
  milestoneDescription: 'In transit',
  lastUpdateDisplay: '',
  assignedBy: 'dispatcher-one',
  assignedAt: '2026-12-04T06:00:00.000Z',
  acknowledgementDueAt: '2026-12-04T07:00:00.000Z',
  createdAt: '2026-12-04T06:00:00.000Z',
} satisfies DriverAssignment;

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const result = render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <AssignmentsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { ...result, client };
}

beforeEach(() => {
  mocks.userId = 'user-one';
  mocks.businessId = 'business-one';
  mocks.listAssignments.mockReset();
});
afterEach(cleanup);

it('shows a retryable read error instead of an empty assignments list', async () => {
  mocks.listAssignments
    .mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValueOnce([assignment]);
  renderPage();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Assignments could not be loaded',
  );
  expect(screen.queryByText('No assignments found')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByText('ASN-001')).toBeInTheDocument();
  expect(screen.queryByText('09:41')).not.toBeInTheDocument();
});

it('does not display the previous business assignments after a switch', async () => {
  let resolveSecond!: (value: DriverAssignment[]) => void;
  mocks.listAssignments
    .mockResolvedValueOnce([assignment])
    .mockImplementationOnce(
      () =>
        new Promise<DriverAssignment[]>((resolve) => {
          resolveSecond = resolve;
        }),
    );
  const { rerender, client } = renderPage();
  expect(await screen.findByText('ASN-001')).toBeInTheDocument();
  mocks.businessId = 'business-two';
  rerender(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <AssignmentsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  expect(screen.queryByText('ASN-001')).not.toBeInTheDocument();
  resolveSecond([]);
  await waitFor(() =>
    expect(screen.getByText('No assignments found')).toBeInTheDocument(),
  );
});
