import {
  navigationTarget,
  navigationUrl,
  readRoadGeometry,
  validCoordinates,
} from './tripNavigation';
import { roadMapHtml, scriptJson } from './roadMapHtml';
import type { Trip } from '../models/trip';
import type { PoolExecution } from './api/poolExecution';
const address = {
  name: 'Dock',
  addressLine: 'Gate 2',
  city: 'Same city',
  pincode: '',
  contactPerson: '',
  contactPhone: '',
  latitude: 19,
  longitude: 72,
};
const trip = {
  tripId: 'trip',
  status: 'assigned',
  origin: address,
  destination: { ...address, latitude: 20 },
  routeVersion: 4,
} as Trip;
it('uses pickup before departure and delivery after departure, even with identical city labels', () => {
  expect(navigationTarget(trip).address.latitude).toBe(19);
  expect(
    navigationTarget({ ...trip, status: 'in_transit' }).address.latitude,
  ).toBe(20);
  expect(() => navigationTarget({ ...trip, status: 'delivered' })).toThrow();
});
it('uses the backend next pooled pickup/drop and refuses stale or completed stop context', () => {
  const pooled = { ...trip, hasPooledRoute: true };
  const execution: PoolExecution = {
    tripVersion: 4,
    tripStatus: 'IN_PROGRESS',
    stops: [],
    consignments: [],
    nextStop: {
      id: 'stopB',
      kind: 'PICKUP',
      sequence: 1,
      pickupConsignmentIds: ['B'],
      dropConsignmentIds: [],
      address: { ...address, latitude: 21 },
      completed: false,
    },
  };
  expect(navigationTarget(pooled, execution)).toMatchObject({
    kind: 'PICKUP',
    address: { latitude: 21 },
    key: '4:stopB',
  });
  expect(() =>
    navigationTarget(pooled, { ...execution, tripVersion: 3 }),
  ).toThrow('Route changed');
  expect(() =>
    navigationTarget(pooled, { ...execution, nextStop: null }),
  ).toThrow('no current stop');
});
it('uses exact coordinates and never silently navigates to a city if a pair is invalid', () => {
  expect(navigationUrl(address)).toContain('destination=19,72');
  expect(validCoordinates(0, 0)).toBe(true);
  for (const bad of [undefined, NaN, Infinity, 181])
    expect(() => navigationUrl({ ...address, longitude: bad })).toThrow();
});
it('preserves GeoJSON longitude/latitude and sequence, with no synthetic line for missing or invalid geometry', () => {
  const geometry = {
    type: 'LineString',
    coordinates: [
      [72, 19],
      [73, 20],
    ],
  };
  expect(readRoadGeometry([{ sequence: 2, road_geometry: geometry }])).toEqual([
    geometry.coordinates,
  ]);
  expect(
    readRoadGeometry([
      { sequence: 1, road_geometry: geometry },
      { sequence: 2 },
    ]),
  ).toEqual([]);
  expect(
    readRoadGeometry([
      {
        road_geometry: {
          ...geometry,
          coordinates: [
            [72, 100],
            [73, 20],
          ],
        },
      },
    ]),
  ).toEqual([]);
});
it('embeds hostile text as safe data and uses textContent for popups', () => {
  const hostile = '</script><img src=x onerror=alert(1)>';
  expect(scriptJson(hostile)).not.toContain('<');
  const html = roadMapHtml({ ...address, name: hostile }, address, []);
  expect(html).not.toContain(hostile);
  expect(html).toContain('label.textContent');
  expect(html).toContain('lines=[]');
  expect(html).toContain('fix=null');
  expect(html).not.toContain('originCoord, truckCoord');
});
it('does not render simulated GPS and uses real accuracy metres without exaggerating the radius', () => {
  const fix = {
    tripId: 'trip',
    latitude: 19,
    longitude: 72,
    accuracyMeters: 8,
    capturedAt: '2026-12-10T12:00:00Z',
  };
  expect(
    roadMapHtml(address, address, [], { ...fix, isSimulated: true }),
  ).toContain('fix=null');
  expect(roadMapHtml(address, address, [], fix)).toContain(
    'radius:fix.accuracyMeters',
  );
});

it('keeps all 4077 directed road points and refuses unsafe per-leg and total sizes', () => {
  const points = Array.from({ length: 4077 }, (_, i) => [
    73 + 0.1 * Math.sin((i / 4076) * Math.PI),
    19 + (3 * i) / 4076,
  ]);
  const leg = {
    sequence: 0,
    road_geometry: { type: 'LineString', coordinates: points },
  };
  expect(readRoadGeometry([leg])).toEqual([points]);
  const large = {
    ...leg,
    road_geometry: {
      ...leg.road_geometry,
      coordinates: Array(20001).fill([73, 19]),
    },
  };
  expect(readRoadGeometry([large])).toEqual([]);
  const medium = {
    ...leg,
    road_geometry: {
      ...leg.road_geometry,
      coordinates: Array(17000).fill([73, 19]),
    },
  };
  expect(readRoadGeometry([medium, medium, medium])).toEqual([]);
  expect(
    readRoadGeometry([
      {
        ...leg,
        road_geometry: {
          type: 'LineString',
          coordinates: [
            [73, 19, 0],
            [74, 20],
          ],
        },
      },
    ]),
  ).toEqual([]);
});
