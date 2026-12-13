import { afterEach, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  OperatingBaseEditor,
  type OperatingBase,
} from '@/features/locations/OperatingBaseEditor';
import { DispatchStopEditor } from '@/features/locations/DispatchStopEditor';
import { RoadGeometry } from '@/features/locations/RoadGeometry';
import { roadSegments } from '@/features/locations/road-provenance';
import { httpClient } from '@/api/client/httpClient';
import { correctedGateStops } from '@/features/locations/corrected-trip-plan';
const gate = (id: string, longitude = 75.8) => ({
  sourceLocationId: id,
  sourceLocationVersion: 2,
  confirmationStatus: 'USER_CONFIRMED',
  latitude: 26.9,
  longitude,
  address: `Warehouse ${id}`,
  city: 'Jaipur',
  pincode: '302001',
});
afterEach(() => vi.restoreAllMocks());
function withQuery(component: React.ReactNode) {
  return render(
    <QueryClientProvider
      client={
        new QueryClient({
          defaultOptions: {
            queries: { retry: false },
            mutations: { retry: false },
          },
        })
      }
    >
      {component}
    </QueryClientProvider>,
  );
}
it('keeps same-PIN gates distinct and recomputes cargo on each ordered leg', async () => {
  const change = vi.fn();
  render(
    <DispatchStopEditor
      cargo={[
        { id: 'cargo-a', origin: gate('a'), destination: gate('b') },
        { id: 'cargo-b', origin: gate('c'), destination: gate('d') },
      ]}
      onChange={change}
    />,
  );
  expect(screen.getAllByText(/gate [abcd] · version 2/i)).toHaveLength(4);
  fireEvent.click(screen.getByLabelText(/I reviewed every pickup/));
  await waitFor(() =>
    expect(change).toHaveBeenLastCalledWith(
      expect.objectContaining({
        legs: [
          { consignmentIds: ['cargo-a'] },
          { consignmentIds: ['cargo-a', 'cargo-b'] },
          { consignmentIds: ['cargo-b'] },
        ],
      }),
    ),
  );
  fireEvent.click(screen.getByLabelText('Move stop 3 earlier'));
  fireEvent.click(screen.getByLabelText('Move stop 2 earlier'));
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Every pickup must come before',
  );
  await waitFor(() => expect(change).toHaveBeenLastCalledWith(null));
});
it('blocks missing or tampered gate coordinates instead of plotting a PIN centroid', () => {
  expect(() =>
    correctedGateStops([
      {
        id: 'cargo',
        origin: { ...gate('a'), latitude: NaN },
        destination: gate('b'),
      },
    ]),
  ).toThrow('explicitly confirmed');
  expect(() =>
    correctedGateStops([
      {
        id: 'cargo',
        origin: { ...gate('a'), latitude: 75.8, longitude: 26.9 },
        destination: gate('b'),
      },
    ]),
  ).toThrow('explicitly confirmed');
  render(
    <DispatchStopEditor
      cargo={[
        { id: 'cargo', origin: { city: 'Jaipur' }, destination: gate('b') },
      ]}
      onChange={vi.fn()}
    />,
  );
  expect(screen.getByRole('checkbox')).toBeDisabled();
});
const providerLeg = {
  source: 'ROAD_PROVIDER',
  distance_m: 12345,
  duration_seconds: 1200,
  road_provider: 'GEOAPIFY',
  road_profile: 'drive',
  road_observed_at: '2026-12-10T11:00:00Z',
  route_version: 4,
  road_geometry: {
    type: 'LineString',
    coordinates: [
      [75.8, 26.9],
      [75.85, 26.91],
      [75.9, 26.95],
    ],
  },
};
it('shows exact provider distance, version and geometry without joining missing legs', () => {
  const view = render(
    <RoadGeometry segments={roadSegments([providerLeg])} version={7} />,
  );
  expect(
    screen.getByText(/12.35 km directed road distance/),
  ).toBeInTheDocument();
  expect(screen.getByText(/route version 4/)).toBeInTheDocument();
  expect(
    screen.getByRole('region', { name: 'Interactive road route map' }),
  ).toBeInTheDocument();
  view.rerender(
    <RoadGeometry
      segments={roadSegments([
        providerLeg,
        { ...providerLeg, source: 'DEMO', sequence: 1, distance_m: 999999 },
      ])}
    />,
  );
  expect(
    screen.getByText(/No authoritative journey total/),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('region', { name: 'Interactive road route map' }),
  ).toBeInTheDocument();
});
it('discards non-finite geometry and unknown road sources', () => {
  const rows = roadSegments([
    {
      ...providerLeg,
      road_geometry: {
        type: 'LineString',
        coordinates: [
          [75.8, 26.9],
          [NaN, 26.95],
        ],
      },
    },
    { ...providerLeg, road_provider: 'INVENTED', sequence: 1 },
  ]);
  expect(rows[0].geometry).toBeUndefined();
  render(<RoadGeometry segments={rows} />);
  expect(screen.queryByRole('img')).not.toBeInTheDocument();
  expect(screen.getByText(/Geometry unavailable/)).toBeInTheDocument();
});
const base: OperatingBase = {
  id: 'base-a',
  kind: 'OPERATING_BASE',
  current_version: 2,
  version: 2,
  confirmation_status: 'USER_CONFIRMED',
  label: 'Gate A',
  city: 'Jaipur',
  address_line: 'Warehouse Gate A',
  pin_code: '302001',
  latitude: 26.9,
  longitude: 75.8,
};
it('retries a failed confirmation without creating another revision or draft', async () => {
  const patch = vi
    .spyOn(httpClient, 'patch')
    .mockResolvedValue({ location_id: 'base-a', version: 3 });
  const post = vi
    .spyOn(httpClient, 'post')
    .mockRejectedValueOnce(new Error('Confirmation network interrupted'))
    .mockResolvedValueOnce({ version: 4 });
  const saved = vi.fn().mockResolvedValue(undefined),
    cancel = vi.fn();
  withQuery(
    <OperatingBaseEditor
      businessId="business-a"
      base={base}
      onSaved={saved}
      onCancel={cancel}
    />,
  );
  fireEvent.click(screen.getByLabelText(/I checked the exact operating gate/));
  fireEvent.click(
    screen.getByRole('button', { name: 'Save and confirm operational base' }),
  );
  await screen.findByText('Confirmation network interrupted');
  expect(patch).toHaveBeenCalledTimes(1);
  expect(saved).toHaveBeenCalled();
  const firstKey = post.mock.calls[0][2];
  fireEvent.click(
    screen.getByRole('button', { name: 'Save and confirm operational base' }),
  );
  await waitFor(() => expect(cancel).toHaveBeenCalledTimes(1));
  expect(patch).toHaveBeenCalledTimes(1);
  expect(post.mock.calls[1][2]).toEqual(firstKey);
  expect(post.mock.calls[1][1]).toEqual({
    expectedVersion: 3,
    pinConfirmed: true,
  });
});
it('clears pin confirmation after editing and never calls a provider automatically', async () => {
  const get = vi.spyOn(httpClient, 'get'),
    patch = vi.spyOn(httpClient, 'patch');
  withQuery(
    <OperatingBaseEditor
      businessId="business-a"
      base={base}
      onSaved={vi.fn().mockResolvedValue(undefined)}
      onCancel={vi.fn()}
    />,
  );
  fireEvent.click(screen.getByLabelText(/I checked the exact operating gate/));
  expect(
    screen.getByRole('button', { name: 'Save and confirm operational base' }),
  ).toBeEnabled();
  fireEvent.change(screen.getByLabelText('Gate longitude'), {
    target: { value: '26.9' },
  });
  expect(screen.getByRole('checkbox')).not.toBeChecked();
  fireEvent.click(screen.getByLabelText(/I checked the exact operating gate/));
  fireEvent.click(
    screen.getByRole('button', { name: 'Save and confirm operational base' }),
  );
  expect(await screen.findByText('Use longitude 67–99')).toBeInTheDocument();
  expect(patch).not.toHaveBeenCalled();
  expect(get).not.toHaveBeenCalled();
});
it('uses a stable create key after a lost create response, then confirms the returned version', async () => {
  const post = vi
    .spyOn(httpClient, 'post')
    .mockRejectedValueOnce(new Error('Create response lost'))
    .mockResolvedValueOnce({ id: 'base-b', location: { version: 1 } })
    .mockResolvedValueOnce({ version: 2 });
  withQuery(
    <OperatingBaseEditor
      businessId="business-a"
      base={undefined}
      onSaved={vi.fn().mockResolvedValue(undefined)}
      onCancel={vi.fn()}
    />,
  );
  for (const [label, value] of [
    ['Base / gate name', 'Gate B'],
    ['City', 'Jaipur'],
    ['Exact operating gate address', 'Warehouse Gate B'],
    ['Gate latitude', '26.91'],
    ['Gate longitude', '75.81'],
  ])
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  fireEvent.click(screen.getByLabelText(/I checked the exact operating gate/));
  fireEvent.click(
    screen.getByRole('button', { name: 'Save and confirm operational base' }),
  );
  await screen.findByText('Create response lost');
  fireEvent.click(
    screen.getByRole('button', { name: 'Save and confirm operational base' }),
  );
  await waitFor(() => expect(post).toHaveBeenCalledTimes(3));
  expect(post.mock.calls[0][2]).toEqual(post.mock.calls[1][2]);
  expect(post.mock.calls[2][0]).toBe(
    '/api/v1/businesses/business-a/locations/base-b/confirm',
  );
});

it('preserves a long provider line and refuses unsafe aggregate road shapes', () => {
  const points = Array.from({ length: 4077 }, (_, i) => [
    73 + 0.01 * Math.sin((i / 4076) * Math.PI),
    19 + (3 * i) / 4076,
  ]);
  const row = {
    id: 'long-leg',
    sequence: 0,
    road_geometry: { type: 'LineString', coordinates: points },
  };
  expect(roadSegments([row])[0].geometry?.coordinates).toEqual(points);
  const large = {
    ...row,
    road_geometry: {
      type: 'LineString',
      coordinates: Array(17000).fill([73, 19]),
    },
  };
  expect(
    roadSegments([large, large, large]).every(
      (leg) => leg.geometry === undefined,
    ),
  ).toBe(true);
});
