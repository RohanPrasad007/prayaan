import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CapacityHoldPanel } from './CapacityHoldPanel';
import { httpClient } from '@/api/client/httpClient';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
const start = '2026-12-15T10:00:00.000Z',
  end = '2026-12-15T18:00:00.000Z';
const props = {
  requestId: 'request-a',
  businessId: 'fleet-a',
  userId: 'owner-a',
  vehicleId: 'vehicle-a',
  start,
  end,
  stops: [
    { kind: 'PICKUP' as const, address: { city: 'A' } },
    { kind: 'DROP' as const, address: { city: 'B' } },
  ],
  legs: [{ consignmentIds: ['cargo-a'] }],
  reviewed: true,
  pooling: false,
  disabled: false,
  onChange: vi.fn(),
};
let state: any;
const live = () => ({
  id: 'hold-a',
  vehicleId: 'vehicle-a',
  plannedStartAt: start,
  plannedEndAt: end,
  expiresAt: new Date(Date.now() + 900000).toISOString(),
  checkedAt: new Date().toISOString(),
  state: 'ACTIVE',
  tripId: null,
  cargoVersion: 2,
  packingVersion: 1,
});
beforeEach(() => {
  vi.restoreAllMocks();
  props.onChange.mockReset();
  state = {
    requestId: 'request-a',
    businessId: 'fleet-a',
    cargoVersion: 2,
    packingVersion: 1,
    hold: null,
  };
  vi.spyOn(apiOwnerRepository, 'getActiveBusinessId').mockReturnValue(
    'fleet-a',
  );
  vi.spyOn(httpClient, 'get').mockImplementation(async () =>
    structuredClone(state),
  );
  vi.spyOn(httpClient, 'post').mockImplementation(async (path) => {
    state.hold = path.endsWith('/release')
      ? { ...state.hold, state: 'RELEASED' }
      : live();
    return structuredClone(state);
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
function show(
  overrides: Partial<Parameters<typeof CapacityHoldPanel>[0]> = {},
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <CapacityHoldPanel {...props} {...overrides} />
    </QueryClientProvider>,
  );
}
it('reads without reserving, explicitly reserves exact reviewed vehicle/window, and passes the live hold to booking', async () => {
  show();
  await screen.findByText(/No capacity is reserved yet/);
  expect(httpClient.post).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByRole('button', { name: 'Reserve vehicle for 15 minutes' }),
  );
  await screen.findByText(/Reservation saved/);
  expect(httpClient.post).toHaveBeenCalledWith(
    '/api/v1/transport-requests/request-a/capacity-hold',
    expect.objectContaining({
      businessId: 'fleet-a',
      vehicleId: 'vehicle-a',
      plannedStartAt: start,
      plannedEndAt: end,
      cargoVersion: 2,
      packingVersion: 1,
      operatorReviewConfirmed: true,
    }),
    expect.objectContaining({ idempotencyKey: expect.any(String) }),
  );
  await waitFor(() =>
    expect(props.onChange).toHaveBeenLastCalledWith({
      id: 'hold-a',
      blocked: false,
    }),
  );
});
it.each(['EXPIRED', 'STALE', 'RELEASED'])(
  'shows %s without claiming held capacity or hiding the request',
  async (status) => {
    state.hold = { ...live(), state: status };
    show();
    await screen.findByText(/Capacity is no longer held/);
    expect(props.onChange).toHaveBeenLastCalledWith({
      id: undefined,
      blocked: status === 'STALE',
    });
    const reserve = screen.getByRole('button', {
      name: 'Reserve vehicle for 15 minutes',
    });
    if (status === 'STALE') expect(reserve).toBeDisabled();
    else expect(reserve).toBeEnabled();
  },
);
it('restores an active hold after reload without reissuing, and releases it explicitly', async () => {
  state.hold = live();
  show();
  await screen.findByText(/Hold hold-a/);
  expect(httpClient.post).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByRole('button', { name: 'Release temporary hold' }),
  );
  await screen.findByText(/Temporary hold released/);
  expect(httpClient.post).toHaveBeenCalledWith(
    expect.stringContaining('/release'),
    { businessId: 'fleet-a', holdId: 'hold-a' },
    expect.any(Object),
  );
});
it('blocks another vehicle/window or combined dispatch until the old hold is explicitly released', async () => {
  state.hold = live();
  show({ vehicleId: 'vehicle-b', pooling: true });
  await screen.findByText(/does not match the selected vehicle/);
  expect(props.onChange).toHaveBeenLastCalledWith({
    id: undefined,
    blocked: true,
  });
  expect(
    screen.getByRole('button', { name: 'Reserve vehicle for 15 minutes' }),
  ).toBeDisabled();
});
it('requires physical-fit review and usable packing before any reserve action', async () => {
  state.packingVersion = null;
  show({ reviewed: false });
  await screen.findByText(/No capacity is reserved yet/);
  expect(
    screen.getByRole('button', { name: 'Reserve vehicle for 15 minutes' }),
  ).toBeDisabled();
});
it('recovers a lost successful response by reading the existing hold without another reservation', async () => {
  vi.mocked(httpClient.post).mockImplementationOnce(async () => {
    state.hold = live();
    throw Error('Connection lost');
  });
  show();
  await screen.findByText(/No capacity is reserved yet/);
  fireEvent.click(
    screen.getByRole('button', { name: 'Reserve vehicle for 15 minutes' }),
  );
  await screen.findByText(/Connection lost/);
  await screen.findByText(/Hold hold-a/);
  expect(httpClient.post).toHaveBeenCalledTimes(1);
  await waitFor(() =>
    expect(props.onChange).toHaveBeenLastCalledWith({
      id: 'hold-a',
      blocked: false,
    }),
  );
});
it('rejects a wrong-business read without exposing a hold or enabling dispatch', async () => {
  state.businessId = 'fleet-b';
  show();
  await screen.findByRole('alert');
  expect(screen.queryByText(/Hold hold-a/)).not.toBeInTheDocument();
  expect(props.onChange).toHaveBeenLastCalledWith({
    id: undefined,
    blocked: true,
  });
});

it('shows a consumed hold as an existing booking rather than expired capacity', async () => {
  state.hold = { ...live(), state: 'CONSUMED', tripId: 'trip-a' };
  show();
  await screen.findByText(/Capacity was booked on trip trip-a/);
  expect(
    screen.queryByText(/Capacity is no longer held/),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Reserve vehicle for 15 minutes' }),
  ).toBeDisabled();
  expect(props.onChange).toHaveBeenLastCalledWith({
    id: undefined,
    blocked: true,
  });
});
it('uses the server remaining duration rather than extending TTL when browser and server clocks differ', async () => {
  state.hold = {
    ...live(),
    checkedAt: new Date(Date.now() + 3600000).toISOString(),
    expiresAt: new Date(Date.now() + 4500000).toISOString(),
  };
  show();
  const text = await screen.findByText(/Hold hold-a/);
  const seconds = Number(text.textContent?.match(/\((\d+) seconds\)/)?.[1]);
  expect(seconds).toBeLessThanOrEqual(900);
  expect(seconds).toBeGreaterThan(880);
});

it('offers explicit saved-window recovery after reload without changing the draft or reserving again', async () => {
  state.hold = live();
  const restore = vi.fn();
  show({ start: '2026-12-15T11:00:00.000Z', onRestoreWindow: restore });
  await screen.findByText(/does not match the selected vehicle/);
  expect(restore).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Use held schedule' }));
  expect(restore).toHaveBeenCalledWith({ start, end });
  expect(httpClient.post).not.toHaveBeenCalled();
});

it('permits combined unheld dispatch after explicit release, without advertising reserved capacity', async () => {
  state.hold = { ...live(), state: 'RELEASED' };
  show({ pooling: true });
  await screen.findByText(/Capacity is no longer held/);
  expect(props.onChange).toHaveBeenLastCalledWith({
    id: undefined,
    blocked: false,
  });
  expect(
    screen.queryByText(/does not match the selected vehicle/),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Reserve vehicle for 15 minutes' }),
  ).toBeDisabled();
});
