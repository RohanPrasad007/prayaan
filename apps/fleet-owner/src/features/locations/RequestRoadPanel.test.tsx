import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
vi.mock('@/api/client/httpClient', () => ({ httpClient: { get: vi.fn() } }));
import { httpClient } from '@/api/client/httpClient';
import { RequestRoadPanel } from './RequestRoadPanel';
it('reads only on explicit request and clears the map/consent when its business or cargo changes', async () => {
  vi.mocked(httpClient.get).mockResolvedValue({
    status: 'AVAILABLE',
    distanceM: 1000,
    durationSeconds: 100,
    provider: 'GEOAPIFY',
    profile: 'drive',
    observedAt: '2026-12-12T12:00:00Z',
    geometry: {
      type: 'LineString',
      coordinates: [
        [72, 19],
        [73, 20],
      ],
    },
  });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const renderPanel = (businessId: string, consignmentId = 'cargo-a') => (
    <QueryClientProvider client={client}>
      <RequestRoadPanel
        userId="user"
        businessId={businessId}
        consignmentId={consignmentId}
        origin={{ city: 'Pickup', latitude: 19, longitude: 72 }}
        destination={{ city: 'Delivery', latitude: 20, longitude: 73 }}
      />
    </QueryClientProvider>
  );
  const view = render(renderPanel('a'));
  expect(httpClient.get).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByRole('button', {
      name: 'Calculate / refresh directed road reference',
    }),
  );
  await screen.findByRole('region', { name: 'Interactive road route map' });
  expect(
    screen.getByRole('list', { name: 'Ordered route stops' }),
  ).toHaveTextContent('Pickup');
  expect(httpClient.get).toHaveBeenCalledWith(
    '/api/v1/consignments/cargo-a/road-route',
  );
  view.rerender(renderPanel('b'));
  await waitFor(() =>
    expect(
      screen.queryByRole('region', { name: 'Interactive road route map' }),
    ).toBeNull(),
  );
  expect(httpClient.get).toHaveBeenCalledTimes(1);
  view.rerender(renderPanel('b', 'cargo-b'));
  expect(httpClient.get).toHaveBeenCalledTimes(1);
});
