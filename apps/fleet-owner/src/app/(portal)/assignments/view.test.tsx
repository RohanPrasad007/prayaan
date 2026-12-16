import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router';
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

function CurrentQuery() {
  const location = useLocation();
  return <p data-testid="current-query">{location.search}</p>;
}
function renderPage(entry = '/assignments') {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const result = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[entry]}>
        <CurrentQuery />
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

it('sorts newest assignments first and uses the exact record with stage-specific actions', async () => {
  mocks.listAssignments.mockResolvedValue([
    assignment,
    {
      ...assignment,
      id: 'waiting',
      publicRef: 'ASN-WAIT',
      createdAt: '2026-12-05T00:00:00Z',
      category: 'AWAITING ACK',
      status: 'AWAITING_ACK',
      routeOriginCity: 'Sachin',
      routeDestinationCity: 'Vadodara',
    },
  ]);
  renderPage();
  await screen.findByText('ASN-WAIT');
  const cards = screen.getAllByRole('article');
  expect(cards[0]).toHaveTextContent('ASN-WAIT');
  expect(cards[0]).toHaveTextContent('Sachin → Vadodara');
  expect(
    screen.getByRole('link', { name: 'Check acknowledgement' }),
  ).toHaveAttribute('href', '/assignments/waiting');
  expect(
    screen.getByRole('link', { name: 'Open assignment progress' }),
  ).toHaveAttribute('href', '/assignments/assignment-one');
});

it('restores filter/page from the URL and preserves unrelated query values when filters change', async () => {
  mocks.listAssignments.mockResolvedValue([
    assignment,
    {
      ...assignment,
      id: 'done',
      publicRef: 'ASN-DONE',
      status: 'COMPLETED',
      category: 'COMPLETED',
    },
  ]);
  renderPage('/assignments?status=COMPLETED&page=1&view=compact');
  await screen.findByText('ASN-DONE');
  expect(screen.queryByText('ASN-001')).not.toBeInTheDocument();
  expect(screen.getByTestId('filter-tab-completed')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  fireEvent.click(screen.getByTestId('filter-tab-active'));
  expect(await screen.findByText('ASN-001')).toBeInTheDocument();
  expect(screen.getByTestId('current-query')).toHaveTextContent(
    'status=ACTIVE&page=1&view=compact',
  );
});

it('keeps bounded counts honest and limits pagination controls for a 100-record snapshot', async () => {
  mocks.listAssignments.mockResolvedValue(
    Array.from({ length: 100 }, (_, i) => ({
      ...assignment,
      id: `assignment-${i}`,
      publicRef: `ASN-${i}`,
    })),
  );
  renderPage('/assignments?page=10');
  await screen.findByText(
    'Latest loaded assignments, newest first. Up to 100 records; counts describe this snapshot.',
  );
  expect(screen.getAllByRole('button', { name: /^Page \d+$/ })).toHaveLength(5);
  expect(screen.getByRole('button', { name: 'Page 10' })).toHaveAttribute(
    'aria-current',
    'page',
  );
});

it('keeps the previous snapshot visible with a stale warning when refresh fails', async () => {
  mocks.listAssignments
    .mockResolvedValueOnce([assignment])
    .mockRejectedValueOnce(new Error('Offline refresh'));
  renderPage();
  await screen.findByText('ASN-001');
  fireEvent.click(screen.getByRole('button', { name: 'Refresh assignments' }));
  await screen.findByRole('alert');
  expect(screen.getByText('ASN-001')).toBeInTheDocument();
  expect(screen.queryByText('No assignments found')).not.toBeInTheDocument();
  expect(mocks.listAssignments).toHaveBeenCalledTimes(2);
});
