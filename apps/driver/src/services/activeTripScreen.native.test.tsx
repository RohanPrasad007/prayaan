import React from 'react';
import { Linking } from 'react-native';
import {
  render,
  screen,
  fireEvent,
  waitFor,
} from '@testing-library/react-native';
import ActiveTripScreen from '../../app/(app)/trip/active';
import NavigationScreen from '../../app/(app)/trip/navigation';
import { tripRepository } from '@/src/repositories';
import { getPoolExecution } from './api/poolExecution';
jest.mock('@/src/services/serverGps', () => ({
  readServerGps: jest.fn(async () => null),
}));
const mockPush = jest.fn();
let mockRouteParams: { tripId?: string } = { tripId: 'trip' };
const mockAssertCurrent = jest.fn(),
  mockIsCurrent = jest.fn(() => true);
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock(
  'lucide-react-native',
  () => new Proxy({}, { get: () => () => null }),
);
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockRouteParams,
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }),
  useFocusEffect: (effect: any) => {
    require('react').useEffect(effect, [effect]);
  },
}));
jest.mock('@/src/hooks/useMeasurementSession', () => ({
  useMeasurementSession: () => ({
    assertCurrent: mockAssertCurrent,
    isCurrent: mockIsCurrent,
  }),
}));
jest.mock('@/src/stores/useAuthStore', () => ({
  useAuthStore: (select: any) =>
    select({ driver: { driverId: 'driver', kycStatus: 'approved' } }),
}));
jest.mock('@/src/components/trip/OpenStreetMap', () => ({
  OpenStreetMap: () => null,
}));
jest.mock('@/src/components/trip/TripIncidentHistory', () => ({
  TripIncidentHistory: () => null,
}));
jest.mock('@/src/components/trip/TripGuidance', () => ({
  TripGuidance: () => null,
}));
jest.mock('@/src/services/locationService', () => ({
  LocationService: {
    checkPermission: jest.fn(async () => true),
    calculateFreshness: () => ({ label: 'Fresh', category: 'FRESH' }),
  },
}));
jest.mock('@/src/services/api/poolExecution', () => ({
  getPoolExecution: jest.fn(),
}));
jest.mock('@/src/repositories', () => ({
  tripRepository: {
    getTripById: jest.fn(),
    getTripEvents: jest.fn(),
    updateTripStatus: jest.fn(),
  },
}));
jest.mock('@/src/components', () => {
  const { View, Text, Pressable } = require('react-native');
  return {
    ScreenWrapper: ({ children, header }: any) => (
      <View>
        {header}
        {children}
      </View>
    ),
    Header: ({ title }: any) => <Text>{title}</Text>,
    Card: ({ children }: any) => <View>{children}</View>,
    Badge: () => null,
    LoadingIndicator: () => null,
    ErrorState: ({ message }: any) => <Text>{message}</Text>,
    Button: ({ title, onPress, disabled }: any) => (
      <Pressable
        accessibilityLabel={title}
        onPress={onPress}
        disabled={disabled}
      >
        <Text>{title}</Text>
      </Pressable>
    ),
  };
});
const trip = {
  tripId: 'trip',
  driverId: 'driver',
  status: 'in_transit',
  hasPooledRoute: true,
  routeVersion: 3,
  milestones: [],
  origin: { city: 'Mumbai' },
  destination: { city: 'Ahmedabad' },
  consignments: [{ id: 'a' }, { id: 'b' }],
};
const execution = {
  tripVersion: 3,
  tripStatus: 'IN_PROGRESS',
  nextStop: {
    id: 'drop-b',
    kind: 'DROP',
    address: {
      name: 'Controlled drop gate',
      address: 'Controlled drop gate',
      city: 'Vadodara',
      latitude: 22.3072,
      longitude: 73.1812,
    },
    dropConsignmentIds: ['b'],
    pickupConsignmentIds: [],
  },
  consignments: [
    { id: 'a', status: 'IN_TRANSIT' },
    { id: 'b', status: 'IN_TRANSIT' },
  ],
};
beforeEach(() => {
  jest.clearAllMocks();
  mockRouteParams = { tripId: 'trip' };
  (tripRepository.getTripById as jest.Mock).mockResolvedValue({
    success: true,
    data: trip,
  });
  (tripRepository.getTripEvents as jest.Mock).mockResolvedValue({
    success: true,
    data: [],
  });
  (getPoolExecution as jest.Mock).mockResolvedValue(execution);
});
afterEach(() => jest.restoreAllMocks());
it.each(['Navigate to current stop'])(
  'hands the actual trip from %s into current-stop navigation',
  async (label) => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const active = await render(<ActiveTripScreen />);
    await screen.findByText('Controlled drop gate');
    await fireEvent.press(screen.getByText(label));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/(app)/trip/navigation',
      params: { tripId: 'trip' },
    });
    mockRouteParams = mockPush.mock.calls.at(-1)?.[0]?.params ?? {};
    await active.unmount();
    await render(<NavigationScreen />);
    await screen.findByText('Current-stop navigation');
    await screen.findByText('DROP');
    expect(
      screen.queryByText('Open navigation from an assigned trip.'),
    ).toBeNull();
    expect(screen.getByLabelText('Open in Google Maps')).toBeEnabled();
    await fireEvent.press(screen.getByLabelText('Open in Google Maps'));
    await waitFor(() =>
      expect(open).toHaveBeenCalledWith(
        expect.stringContaining('destination=22.3072,73.1812'),
      ),
    );
    expect(tripRepository.getTripById).toHaveBeenCalledWith('trip');
  },
);
it('opens only the server current delivery with its cargo and pool mode', async () => {
  await render(<ActiveTripScreen />);
  await screen.findByText('Controlled drop gate');
  await fireEvent.press(screen.getByLabelText('Prepare this delivery'));
  await waitFor(() =>
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/(app)/trip/evidence',
      params: { tripId: 'trip', consignmentId: 'b', poolMode: '1' },
    }),
  );
  expect(tripRepository.updateTripStatus).not.toHaveBeenCalled();
});
it('refreshes the next stop before navigating rather than using stale cargo selection', async () => {
  await render(<ActiveTripScreen />);
  await screen.findByText('Controlled drop gate');
  (getPoolExecution as jest.Mock).mockResolvedValue({
    ...execution,
    nextStop: {
      ...execution.nextStop,
      id: 'drop-a',
      dropConsignmentIds: ['a'],
      address: { city: 'Ahmedabad' },
    },
  });
  await fireEvent.press(screen.getByLabelText('Prepare this delivery'));
  await waitFor(() =>
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/(app)/trip/evidence',
      params: { tripId: 'trip', consignmentId: 'a', poolMode: '1' },
    }),
  );
});
it('removes redundant direct workflow shortcuts from Active Trip', async () => {
  await render(<ActiveTripScreen />);
  await screen.findByText('Controlled drop gate');
  for (const label of [
    'Corridor Screens',
    'Navigation Handoff Sheet',
    '1. Pickup Gate & Checklist',
    '2. Loaded Weight & Depart',
    '3. Unloading & Delivery Proof',
    '4. Buyer Delivery OTP',
  ])
    expect(screen.queryByText(label)).toBeNull();
});
it.each([true, false])(
  'keeps documents, reporting and SOS reachable when pooled=%s',
  async (hasPooledRoute) => {
    (tripRepository.getTripById as jest.Mock).mockResolvedValue({
      success: true,
      data: { ...trip, hasPooledRoute },
    });
    await render(<ActiveTripScreen />);
    await fireEvent.press(
      await screen.findByText('Documents & trip details +'),
    );
    for (const [label, pathname] of [
      ['E-Way Bill Availability', '/(app)/trip/eway-bill'],
      ['Report Incident / Dispute', '/(app)/incident/report'],
      ['Emergency SOS Escalation', '/(app)/sos'],
    ]) {
      const button = await screen.findByLabelText(label);
      expect(button).toBeEnabled();
      await fireEvent.press(button);
      expect(mockPush).toHaveBeenLastCalledWith({
        pathname,
        params: { tripId: 'trip' },
      });
    }
    expect(tripRepository.updateTripStatus).not.toHaveBeenCalled();
  },
);
it('does not guess a cargo when route refresh fails', async () => {
  await render(<ActiveTripScreen />);
  await screen.findByText('Controlled drop gate');
  (getPoolExecution as jest.Mock).mockRejectedValue(
    new Error('Route unavailable'),
  );
  await fireEvent.press(screen.getByLabelText('Prepare this delivery'));
  await screen.findByText('Route unavailable');
  expect(mockPush).not.toHaveBeenCalled();
});
it('retains the single-order delivery action', async () => {
  (tripRepository.getTripById as jest.Mock).mockResolvedValue({
    success: true,
    data: {
      ...trip,
      status: 'at_delivery',
      hasPooledRoute: false,
      consignments: [{ id: 'a' }],
    },
  });
  await render(<ActiveTripScreen />);
  await fireEvent.press(
    await screen.findByLabelText('Record delivery evidence'),
  );
  expect(mockPush).toHaveBeenCalledWith({
    pathname: '/(app)/trip/evidence',
    params: { tripId: 'trip', consignmentId: 'a' },
  });
  expect(getPoolExecution).not.toHaveBeenCalled();
});
