import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  render,
  screen,
  cleanup,
  fireEvent,
  waitFor,
  within,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { TransportRequestDetailPage } from './view';
import { transportRequestService } from '@/services/transportRequest.service';
import { mapTransportRequestFromDb } from '@/api/mappers/transportRequest.mapper';
import { apiAssignmentRepository } from '@/api/repositories/apiAssignment.repository';
import { ApiError } from '@/api/client/apiError';
const scope = vi.hoisted(() => ({ business: 'fleet', actor: 'owner' }));
vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ session: { userId: scope.actor } }),
}));
vi.mock('@/api/repositories/apiOwner.repository', () => ({
  apiOwnerRepository: { getActiveBusinessId: () => scope.business },
}));
vi.mock('@/features/bank/FreightBankPayments', () => ({
  FreightBankInstructions: () => null,
}));
vi.mock('@/features/locations/RequestRoadPanel', () => ({
  RequestRoadPanel: () => null,
}));
vi.mock('@/features/vehicle-fit/VehicleFitPanel', () => ({
  RequestVehicleFit: () => null,
}));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
beforeEach(() => {
  scope.business = 'fleet';
  scope.actor = 'owner';
  vi.spyOn(apiAssignmentRepository, 'resolveDispatch').mockResolvedValue({
    requestId: 'request',
    businessId: 'fleet',
    trip: null,
    assignmentId: null,
    mode: 'NEW',
    reason: null,
  });
});
it('connects the API status and exact paise to request detail and pricing navigation', async () => {
  const request = mapTransportRequestFromDb({
    id: 'request',
    owner_business_id: 'fleet',
    consignment_id: 'cargo',
    created_at: '2026-12-11T00:00:00Z',
    status: 'OPEN',
    freight_status: 'ACCEPTED',
    freight_amount_minor: '12345',
    freight_estimate: { amount_minor: '12345', source: 'PLATFORM_TARIFF' },
  });
  vi.spyOn(transportRequestService, 'getRequestById').mockResolvedValue(
    request,
  );
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter initialEntries={['/requests/request']}>
        <Routes>
          <Route
            path="/requests/:id"
            element={<TransportRequestDetailPage />}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  expect(await screen.findByTestId('estimate-total-amount')).toHaveTextContent(
    '₹123.45',
  );
  expect(
    screen.getByRole('heading', { name: 'Accepted freight' }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('link', { name: 'View VT freight pricing' }),
  ).toHaveAttribute('href', '/quotes');
  expect(screen.queryByText('Estimated Total')).not.toBeInTheDocument();
});

function record(extra: Record<string, unknown> = {}) {
  return mapTransportRequestFromDb({
    id: 'request',
    public_ref: 'TR-ONE',
    owner_business_id: 'fleet',
    created_at: '2026-12-14T00:00:00Z',
    consignment_id: 'cargo',
    status: 'ACCEPTED',
    is_cargo_ready: false,
    consignment_status: 'PENDING',
    origin: { locationName: 'Original gate' },
    weight_kg: 12345,
    volume_m3: 32.75,
    freight_status: 'ACCEPTED',
    freight_amount_minor: '12345',
    ...extra,
  });
}
function mount() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const tree = (
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/requests/request']}>
        <Routes>
          <Route
            path="/requests/:id"
            element={<TransportRequestDetailPage />}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
  return { ...render(tree), client, tree };
}
it('allows early planning while showing separate Seller readiness and no pickup action', async () => {
  vi.spyOn(transportRequestService, 'getRequestById').mockResolvedValue(
    record(),
  );
  mount();
  expect(
    await screen.findByRole('link', { name: 'Select vehicle' }),
  ).toHaveAttribute('href', '/transport-requests/request/select-vehicle');
  expect(screen.getAllByText('Seller preparing cargo').length).toBeGreaterThan(
    0,
  );
  expect(screen.getByText(/Planning does not authorize pickup/)).toBeVisible();
  expect(
    screen.queryByRole('button', { name: /pickup/i }),
  ).not.toBeInTheDocument();
});
const trip = {
  id: 'trip',
  publicRef: 'TRIP-RECOVER',
  version: 7,
  status: 'PLANNED',
  plannedStartAt: '2026-12-15T04:30:00Z',
  plannedEndAt: '2026-12-16T12:00:00Z',
  plannedVehicleId: null,
  routeSaved: true,
  requestIds: ['request'],
};
it.each(['RESUME', 'ASSIGNED', 'CLOSED', 'BLOCKED'] as const)(
  'uses server %s recovery without a second create action',
  async (mode) => {
    vi.spyOn(transportRequestService, 'getRequestById').mockResolvedValue(
      record(),
    );
    vi.mocked(apiAssignmentRepository.resolveDispatch).mockResolvedValue({
      requestId: 'request',
      businessId: 'fleet',
      mode,
      trip,
      assignmentId: mode === 'ASSIGNED' ? 'assignment' : null,
      reason: 'Source reason',
    });
    mount();
    await screen.findByText(/TRIP-RECOVER/);
    expect(
      screen.queryByRole('button', { name: 'Accept request' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Select vehicle' }),
    ).not.toBeInTheDocument();
    if (mode === 'RESUME')
      expect(
        screen.getByRole('link', { name: 'Resume existing plan' }),
      ).toHaveAttribute('href', '/transport-requests/request/select-vehicle');
    if (mode === 'ASSIGNED')
      expect(
        screen.getByRole('link', { name: 'Open active assignment' }),
      ).toHaveAttribute('href', '/assignments/assignment');
    if (mode === 'CLOSED' || mode === 'BLOCKED')
      expect(
        screen.queryByTestId('assign-vehicle-btn'),
      ).not.toBeInTheDocument();
  },
);
it.each(['CANCELLED', 'EXPIRED', 'REJECTED', 'UNRECOGNIZED'])(
  'never falls through to acceptance for %s',
  async (status) => {
    vi.spyOn(transportRequestService, 'getRequestById').mockResolvedValue(
      record({ status }),
    );
    mount();
    await screen.findByRole('heading', { name: 'TR-ONE' });
    expect(screen.queryByTestId('accept-request-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('assign-vehicle-btn')).not.toBeInTheDocument();
  },
);
it('blocks stale recovery and stale freight rather than guessing a plan', async () => {
  vi.spyOn(transportRequestService, 'getRequestById').mockResolvedValue(
    record({ freight_status: 'STALE' }),
  );
  vi.mocked(apiAssignmentRepository.resolveDispatch).mockRejectedValue(
    new Error('DISPATCH_AMBIGUOUS'),
  );
  mount();
  await screen.findByText(/Approved current freight is required/);
  expect(screen.queryByTestId('assign-vehicle-btn')).not.toBeInTheDocument();
});
it('preserves cargo after a partial acceptance response, sends one decision and retires the dialog', async () => {
  const read = vi
    .spyOn(transportRequestService, 'getRequestById')
    .mockResolvedValue(record({ status: 'OPEN' }));
  let finish!: (value: never) => void;
  const accept = vi
    .spyOn(transportRequestService, 'safeAcceptRequest')
    .mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
  mount();
  fireEvent.click(await screen.findByTestId('accept-request-btn'));
  fireEvent.click(screen.getByTestId('confirm-accept-btn'));
  fireEvent.click(screen.getByTestId('confirm-accept-btn'));
  await waitFor(() => expect(accept).toHaveBeenCalledTimes(1));
  read.mockImplementation(() => new Promise(() => {}));
  finish({
    success: true,
    data: record({
      status: 'ACCEPTED',
      origin: undefined,
      weight_kg: undefined,
    }),
  } as never);
  await waitFor(() =>
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
  );
  expect(screen.getByText('Original gate')).toBeVisible();
  expect(screen.getByText('12,345 kg')).toBeVisible();
  expect(screen.getByTestId('estimate-total-amount')).toHaveTextContent(
    '₹123.45',
  );
});
it('retains a failed decline reason and requires explicit readback before retry', async () => {
  vi.spyOn(transportRequestService, 'getRequestById').mockResolvedValue(
    record({ status: 'OPEN' }),
  );
  const reject = vi
    .spyOn(transportRequestService, 'safeRejectRequest')
    .mockResolvedValue({ success: false, message: 'Conflict' } as never);
  mount();
  fireEvent.click(await screen.findByTestId('reject-request-btn'));
  fireEvent.change(screen.getByTestId('reject-reason-input'), {
    target: { value: 'Valid decline reason' },
  });
  fireEvent.click(screen.getByTestId('confirm-reject-btn'));
  await waitFor(() =>
    expect(screen.getByTestId('confirm-reject-btn')).toBeDisabled(),
  );
  expect(screen.getByTestId('reject-reason-input')).toHaveValue(
    'Valid decline reason',
  );
  expect(reject).toHaveBeenCalledTimes(1);
  fireEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', {
      name: 'Refresh request and plan',
    }),
  );
  await waitFor(() =>
    expect(screen.getByTestId('confirm-reject-btn')).toBeEnabled(),
  );
});
it('does not turn a mismatched successful response into confirmed acceptance', async () => {
  vi.spyOn(transportRequestService, 'getRequestById').mockResolvedValue(
    record({ status: 'OPEN' }),
  );
  vi.spyOn(transportRequestService, 'safeAcceptRequest').mockResolvedValue({
    success: true,
    message: 'Success message must not be shown',
    data: record({ id: 'foreign', status: 'ACCEPTED' }),
  } as never);
  mount();
  fireEvent.click(await screen.findByTestId('accept-request-btn'));
  fireEvent.click(screen.getByTestId('confirm-accept-btn'));
  await waitFor(() =>
    expect(screen.getByTestId('confirm-accept-btn')).toBeDisabled(),
  );
  expect(
    screen.queryByText('Success message must not be shown'),
  ).not.toBeInTheDocument();
  expect(screen.getByRole('dialog')).toBeVisible();
});
it('offers only acceptance for an eligible unclaimed request', async () => {
  vi.spyOn(transportRequestService, 'getRequestById').mockResolvedValue(
    record({ status: 'OPEN', owner_business_id: null }),
  );
  mount();
  await screen.findByTestId('accept-request-btn');
  expect(screen.queryByTestId('reject-request-btn')).not.toBeInTheDocument();
  expect(screen.queryByTestId('assign-vehicle-btn')).not.toBeInTheDocument();
  expect(apiAssignmentRepository.resolveDispatch).not.toHaveBeenCalled();
});
it.each([
  { owner_business_id: 'foreign' },
  { owner_business_id: undefined },
  { id: 'other' },
])('withholds foreign, unknown and mismatched records (%j)', async (extra) => {
  vi.spyOn(transportRequestService, 'getRequestById').mockResolvedValue(
    record(extra),
  );
  mount();
  await screen.findByText(
    'This request is unavailable in the selected Fleet business.',
  );
  expect(screen.queryByText('Original gate')).not.toBeInTheDocument();
});
it('withholds cached content on explicit permission denial', async () => {
  const read = vi
    .spyOn(transportRequestService, 'getRequestById')
    .mockResolvedValue(record());
  mount();
  await screen.findByRole('link', { name: 'Select vehicle' });
  read.mockRejectedValue(new ApiError({ status: 403, message: 'Forbidden' }));
  fireEvent.click(
    screen.getByRole('button', { name: 'Refresh request and plan' }),
  );
  await screen.findByText(
    'This request is unavailable in the selected Fleet business.',
  );
  expect(screen.queryByText('Original gate')).not.toBeInTheDocument();
});
it('retires the old business dialog and ignores its late decision', async () => {
  vi.spyOn(transportRequestService, 'getRequestById').mockResolvedValue(
    record({ status: 'OPEN' }),
  );
  let finish!: (value: never) => void;
  vi.spyOn(transportRequestService, 'safeAcceptRequest').mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const view = mount();
  fireEvent.click(await screen.findByTestId('accept-request-btn'));
  fireEvent.click(screen.getByTestId('confirm-accept-btn'));
  await waitFor(() => expect(finish).toBeTypeOf('function'));
  scope.business = 'other';
  view.rerender(
    <QueryClientProvider client={view.client}>
      <MemoryRouter initialEntries={['/requests/request']}>
        <Routes>
          <Route
            path="/requests/:id"
            element={<TransportRequestDetailPage />}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  finish({ success: true, data: record({ status: 'ACCEPTED' }) } as never);
  await screen.findByText(
    'This request is unavailable in the selected Fleet business.',
  );
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(
    view.client.getQueryData([
      'fleet',
      'transport-request',
      'owner',
      'fleet',
      'request',
    ]),
  ).toMatchObject({ status: 'NEW' });
});
