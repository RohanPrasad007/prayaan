import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
const m = vi.hoisted(() => ({
  map: vi.fn(),
  tileLayer: vi.fn(),
  polyline: vi.fn(),
  marker: vi.fn(),
  clear: vi.fn(),
  remove: vi.fn(),
  fit: vi.fn(),
  invalidate: vi.fn(),
  observe: vi.fn(),
  disconnect: vi.fn(),
  events: {} as Record<string, (v: any) => void>,
  popups: [] as HTMLElement[],
}));
vi.mock('leaflet', () => ({
  map: m.map,
  tileLayer: m.tileLayer,
  polyline: m.polyline,
  marker: m.marker,
  divIcon: (v: unknown) => v,
  layerGroup: () => ({
    addTo() {
      return this;
    },
    clearLayers: m.clear,
  }),
  latLngBounds: (p: unknown) => p,
}));
import { InteractiveRoadMap } from './InteractiveRoadMap';
import { routeMapModel, endpointStops } from './road-map-model';
import { roadSegments } from './road-provenance';
import { VtLanguageProvider } from '@vt/i18n/react';
import { LanguageSelector } from '@vt/ui/components/language-selector';
const model = () =>
  routeMapModel(
    roadSegments([
      {
        id: 'leg',
        source: 'ROAD_PROVIDER',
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
      },
    ]),
    endpointStops(
      {
        latitude: 19,
        longitude: 72,
        address: '<img src=x onerror=alert(1)>',
        city: 'Bhiwandi',
      },
      { latitude: 20, longitude: 73, address: 'Delivery gate', city: 'Sachin' },
    ),
  );
beforeEach(() => {
  vi.clearAllMocks();
  m.events = {};
  m.popups = [];
  const state = {
    setView() {
      return this;
    },
    fitBounds: m.fit,
    invalidateSize: m.invalidate,
    remove: m.remove,
  };
  m.map.mockReturnValue(state);
  m.tileLayer.mockReturnValue({
    on(name: string, handler: (v: any) => void) {
      m.events[name] = handler;
      return this;
    },
    addTo() {
      return this;
    },
  });
  m.polyline.mockReturnValue({
    addTo() {
      return this;
    },
  });
  m.marker.mockImplementation(() => ({
    bindPopup(p: HTMLElement) {
      m.popups.push(p);
      return this;
    },
    addTo() {
      return this;
    },
  }));
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = m.observe;
      disconnect = m.disconnect;
    },
  );
});
it('changes map popup language without rebuilding layers, refitting or changing original addresses', async () => {
  const saved = model();
  render(
    <VtLanguageProvider
      storage={{ getItem: async () => null, setItem: async () => {} }}
    >
      <LanguageSelector />
      <InteractiveRoadMap model={saved} />
    </VtLanguageProvider>,
  );
  await waitFor(() => expect(m.marker).toHaveBeenCalledTimes(2));
  const fits = m.fit.mock.calls.length,
    clears = m.clear.mock.calls.length;
  expect(m.popups[0].textContent).toContain('Pickup');
  fireEvent.change(screen.getByTestId('vt-language-selector'), {
    target: { value: 'kn' },
  });
  await waitFor(() => expect(m.popups[0].textContent).not.toContain('Pickup'));
  expect(m.popups[0].textContent).toContain('<img');
  expect(m.popups[0].querySelector('img')).toBeNull();
  expect(m.marker).toHaveBeenCalledTimes(2);
  expect(m.fit).toHaveBeenCalledTimes(fits);
  expect(m.clear).toHaveBeenCalledTimes(clears);
});

it('fits independent saved lines and numbered markers, keeps labels as text and cleans up on unmount', async () => {
  const view = render(<InteractiveRoadMap model={model()} />);
  await waitFor(() => expect(m.marker).toHaveBeenCalledTimes(2));
  expect(m.polyline).toHaveBeenCalledWith(
    [
      [19, 72],
      [20, 73],
    ],
    expect.anything(),
  );
  expect(m.popups[0].querySelector('img')).toBeNull();
  expect(m.popups[0].textContent).toContain('<img');
  expect(m.fit).toHaveBeenCalledWith(
    expect.any(Array),
    expect.objectContaining({ padding: [32, 32], maxZoom: 15 }),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Fit route' }));
  expect(m.invalidate).toHaveBeenCalled();
  view.rerender(
    <InteractiveRoadMap model={routeMapModel([], endpointStops({}, {}))} />,
  );
  await waitFor(() => expect(m.clear).toHaveBeenCalledTimes(2));
  expect(screen.getByRole('button', { name: 'Fit route' })).toBeDisabled();
  view.unmount();
  expect(m.remove).toHaveBeenCalledOnce();
  expect(m.disconnect).toHaveBeenCalledOnce();
});
it('shows tile failure without removing saved lines and clears it when that tile succeeds', async () => {
  render(<InteractiveRoadMap model={model()} />);
  await waitFor(() => expect(m.events.tileerror).toBeTypeOf('function'));
  const { act } = await import('@testing-library/react');
  await act(async () => m.events.tileerror({ tile: { src: 'test-tile' } }));
  expect(screen.getByRole('status')).toHaveTextContent(
    'Street tiles unavailable',
  );
  expect(m.polyline).toHaveBeenCalledTimes(1);
  await act(async () => m.events.tileload({ tile: { src: 'test-tile' } }));
  expect(
    screen.queryByText(/Street tiles unavailable/),
  ).not.toBeInTheDocument();
});
