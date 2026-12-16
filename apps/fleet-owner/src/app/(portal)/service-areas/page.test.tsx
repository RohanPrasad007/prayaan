import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import ServiceAreas from './page';
import { httpClient } from '@/api/client/httpClient';
const scope = vi.hoisted(() => ({
  business: '550e8400-e29b-41d4-a716-446655440000',
  role: 'OWNER',
}));
vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ session: { userId: 'rohan' } }),
}));
vi.mock('@/api/repositories/apiOwner.repository', () => ({
  apiOwnerRepository: { getActiveBusinessId: () => scope.business },
}));
vi.mock('@/features/locations/RoadGeometry', () => ({
  RoadGeometry: () => <div data-testid="road-map" />,
}));
const origin = '550e8400-e29b-41d4-a716-446655440001';
const destination = '550e8400-e29b-41d4-a716-446655440002';
let bases: Record<string, unknown>[];
let corridors: Record<string, unknown>[];
function mount() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, refetchOnWindowFocus: false },
      mutations: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={client}>
      <ServiceAreas />
    </QueryClientProvider>,
  );
}
beforeEach(() => {
  scope.role = 'OWNER';
  bases = [origin, destination].map((id, index) => ({
    id,
    kind: 'OPERATING_BASE',
    confirmation_status: 'USER_CONFIRMED',
    current_version: 2,
    version: 2,
    city: 'Jaipur',
    address_line: `Warehouse Gate ${index + 1}`,
    label: `Gate ${index + 1}`,
    latitude: 26.9,
    longitude: 75.8,
  }));
  corridors = [];
  vi.spyOn(httpClient, 'get').mockImplementation(async (path) => {
    if (path === '/api/v1/me')
      return {
        businesses: [{ id: scope.business, role: scope.role }],
      } as never;
    if (path.endsWith('/locations')) return bases as never;
    if (path === '/api/v1/fleet/corridors') return corridors as never;
    throw Error('Road provider unavailable');
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
async function fillCorridor() {
  await screen.findByText('Add a directed corridor');
  fireEvent.click(screen.getByText('Add a directed corridor'));
  fireEvent.change(screen.getByLabelText(/Origin operating base/), {
    target: { value: origin },
  });
  fireEvent.change(screen.getByLabelText(/Destination operating base/), {
    target: { value: destination },
  });
  fireEvent.click(screen.getByLabelText(/I reviewed the exact gates/));
}
it('keeps same-city gates distinct and saves exact versions/direction/radius after review', async () => {
  const post = vi
    .spyOn(httpClient, 'post')
    .mockResolvedValue({ id: 'corridor', version: 1 });
  mount();
  await fillCorridor();
  expect(
    screen.getByRole('navigation', { name: 'Operating area sections' }),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Save corridor' }));
  await waitFor(() =>
    expect(post).toHaveBeenCalledWith('/api/v1/fleet/corridors', {
      fleetBusinessId: scope.business,
      origin: { locationId: origin, version: 2 },
      destination: { locationId: destination, version: 2 },
      radiusM: 50000,
    }),
  );
});
it('invalidates explicit review when a base version changes on refresh', async () => {
  const post = vi.spyOn(httpClient, 'post');
  mount();
  await fillCorridor();
  expect(screen.getByRole('checkbox')).toBeChecked();
  bases = bases.map((base) => ({ ...base, current_version: 3 }));
  fireEvent.click(
    screen.getByRole('button', { name: 'Reload current versions' }),
  );
  await waitFor(() => expect(screen.getByRole('checkbox')).not.toBeChecked());
  expect(
    screen.getByRole('button', { name: 'Save corridor', hidden: true }),
  ).toBeDisabled();
  expect(post).not.toHaveBeenCalled();
});
it('shows a changed snapshot warning and provider failure without inventing a route', async () => {
  corridors = [
    {
      id: 'corridor-a',
      version: 1,
      origin_city: 'Jaipur',
      destination_city: 'Mumbai',
      radius_m: 50000,
      origin_location_id: origin,
      destination_location_id: destination,
      origin_location_version: 1,
      destination_location_version: 2,
      origin_current_version: 2,
      destination_current_version: 2,
      origin_location: {
        address: 'Old booked gate',
        latitude: 26.9,
        longitude: 75.8,
      },
      destination_location: {
        address: 'Booked destination',
        latitude: 19.2,
        longitude: 73.1,
      },
    },
  ];
  mount();
  expect(
    (await screen.findAllByText(/A saved base has changed/)).length,
  ).toBeGreaterThan(0);
  fireEvent.click(
    screen.getByRole('button', { name: 'Load directed road geometry' }),
  );
  expect(
    await screen.findByRole('button', { name: 'Retry road calculation' }),
  ).toBeInTheDocument();
  await waitFor(() =>
    expect(screen.getAllByRole('alert').length).toBeGreaterThan(0),
  );
  expect(screen.queryByTestId('road-map')).not.toBeInTheDocument();
  expect(screen.getByText('Jaipur → Mumbai')).toBeInTheDocument();
});
it('keeps non-owner controls read-only and missing data visibly loading', async () => {
  scope.role = 'MEMBER';
  mount();
  expect(
    screen.getByText('Loading current operating bases…'),
  ).toBeInTheDocument();
  expect(
    await screen.findByText(
      'Read-only until active owner membership is confirmed.',
    ),
  ).toBeInTheDocument();
  await screen.findByText(/Gate 1 · version/);
  expect(
    screen.queryByRole('button', { name: 'Add operating base' }),
  ).not.toBeInTheDocument();
  expect(screen.queryByText('Add a directed corridor')).not.toBeInTheDocument();
});

it.each(['0', '201', '1.5'])(
  'does not save out-of-range/nonwhole endpoint radius %s',
  async (radius) => {
    const post = vi.spyOn(httpClient, 'post');
    mount();
    await fillCorridor();
    fireEvent.change(
      screen.getByLabelText('Straight-line endpoint coverage radius (km)'),
      { target: { value: radius } },
    );
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Save corridor' }));
    await waitFor(() => expect(post).not.toHaveBeenCalled());
  },
);
it('requires distinct confirmed gates and preserves a failed-save draft', async () => {
  const post = vi
    .spyOn(httpClient, 'post')
    .mockRejectedValue(new Error('Save not confirmed'));
  mount();
  await fillCorridor();
  fireEvent.change(screen.getByLabelText(/Destination operating base/), {
    target: { value: origin },
  });
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(screen.getByRole('button', { name: 'Save corridor' }));
  expect(
    await screen.findByText('Choose distinct operating gates.'),
  ).toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText(/Destination operating base/), {
    target: { value: destination },
  });
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(screen.getByRole('button', { name: 'Save corridor' }));
  await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
  await screen.findByRole('alert');
  expect(screen.getByLabelText(/Origin operating base/)).toHaveValue(origin);
  expect(screen.getByLabelText(/Destination operating base/)).toHaveValue(
    destination,
  );
});

it('keeps corridor removal explicit and version scoped without altering bookings', async () => {
  corridors = [
    {
      id: 'corridor-a',
      version: 7,
      origin_city: 'Jaipur',
      destination_city: 'Mumbai',
      radius_m: 50000,
      origin_location_version: null,
      destination_location_version: null,
      origin_current_version: null,
      destination_current_version: null,
      origin_location: null,
      destination_location: null,
    },
  ];
  const remove = vi
    .spyOn(httpClient, 'delete')
    .mockResolvedValue({ removed: true });
  mount();
  fireEvent.click(
    await screen.findByRole('button', { name: 'Remove corridor' }),
  );
  await screen.findByRole('alertdialog');
  expect(remove).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Keep corridor' }));
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Remove corridor' }));
  fireEvent.click(
    await screen.findByRole('button', { name: 'Confirm corridor removal' }),
  );
  await waitFor(() =>
    expect(remove).toHaveBeenCalledWith('/api/v1/fleet/corridors/corridor-a', {
      params: { businessId: scope.business, expectedVersion: 7 },
    }),
  );
});
