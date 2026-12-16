import React from 'react';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import Home from '../../../app/(app)/(tabs)/index';
import { useAuthStore } from '@/src/stores/useAuthStore';
import { useDriverLanguage } from '@/src/i18n/driverLanguage';
import {
  driverRepository,
  tripRepository,
  shipmentRepository,
  notificationRepository,
} from '@/src/repositories';
import { getPoolExecution } from '@/src/services/api/poolExecution';

const mockPush = jest.fn();
const mockDuty = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn() }),
  useFocusEffect: (effect: () => void) =>
    jest.requireActual('react').useEffect(effect, [effect]),
}));
jest.mock('@/src/stores/useAuthStore', () => ({
  useAuthStore: require('zustand').create(() => ({})),
}));
jest.mock('@/src/repositories', () => ({
  driverRepository: { getDriverProfile: jest.fn() },
  tripRepository: { getActiveTrip: jest.fn() },
  shipmentRepository: { getAssignedShipments: jest.fn() },
  notificationRepository: { getNotifications: jest.fn() },
}));
jest.mock('@/src/services/api/poolExecution', () => ({
  getPoolExecution: jest.fn(),
}));
jest.mock('@/src/components', () => {
  const { View, Text, Pressable } = jest.requireActual('react-native');
  const Frame = ({ children, header, title, label }: any) => (
    <View>
      {header}
      {title && <Text>{title}</Text>}
      {label && <Text>{label}</Text>}
      {children}
    </View>
  );
  return {
    ScreenWrapper: Frame,
    Header: Frame,
    Card: Frame,
    LoadingIndicator: Frame,
    Button: ({ title, onPress, disabled, loading }: any) => (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        disabled={disabled || loading}
        onPress={onPress}
      >
        <Text>{title}</Text>
      </Pressable>
    ),
  };
});
const success = (data: any) => ({ success: true as const, data });
const profile = (extra = {}) => ({
  driverId: 'driver-1',
  fullName: 'Rohan Driver',
  dutyStatus: 'off_duty',
  kycStatus: 'approved',
  fleetOwnerName: 'QA Fleet',
  ...extra,
});
const address = (city: string) => ({
  city,
  name: `${city} gate`,
  addressLine: `${city} gate`,
  latitude: 21,
  longitude: 73,
});
const trip = (extra = {}) => ({
  tripId: 'trip-exact',
  driverId: 'driver-1',
  origin: address('Bhiwandi'),
  destination: address('Changodar'),
  status: 'in_transit',
  routeVersion: 8,
  ...extra,
});
const shipment = (extra = {}) => ({
  shipmentId: 'cargo-exact',
  publicRef: 'CON-EXACT',
  assignedDriverId: 'driver-1',
  tripId: 'trip-exact',
  origin: address('Sachin'),
  destination: address('Vadodara'),
  status: 'allocated',
  assignmentStatus: 'acknowledged',
  ...extra,
});
const mocks = {
  profile: driverRepository.getDriverProfile as jest.Mock,
  trip: tripRepository.getActiveTrip as jest.Mock,
  shipments: shipmentRepository.getAssignedShipments as jest.Mock,
  alerts: notificationRepository.getNotifications as jest.Mock,
  pool: getPoolExecution as jest.Mock,
};
beforeEach(() => {
  jest.clearAllMocks();
  useDriverLanguage.setState({
    language: 'en',
    hydrated: true,
    saveError: false,
  });
  useAuthStore.setState(
    { driver: profile(), updateDutyStatus: mockDuty, error: null } as any,
    true,
  );
  mocks.profile.mockResolvedValue(success(profile()));
  mocks.trip.mockResolvedValue(success(null));
  mocks.shipments.mockResolvedValue(success([]));
  mocks.alerts.mockResolvedValue(success([]));
  mockDuty.mockResolvedValue(true);
});
it('shows empty work only after successful reads and does not claim failed alerts are clear', async () => {
  mocks.alerts.mockRejectedValue(new Error('offline'));
  await render(<Home />);
  await screen.findByText('No Work Currently Assigned');
  expect(screen.getByText('Alerts unavailable')).toBeTruthy();
  expect(mockDuty).not.toHaveBeenCalled();
});
it.each(['trip', 'shipments'] as const)(
  'blocks false empty state when %s read fails',
  async (key) => {
    mocks[key].mockResolvedValue({
      success: false,
      error: { message: 'Offline' },
    });
    await render(<Home />);
    await screen.findByText('Could not load your work');
    expect(screen.queryByText('No Work Currently Assigned')).toBeNull();
  },
);
it('resumes the exact pooled trip and shows its next Sachin gate rather than the original pickup', async () => {
  mocks.trip.mockResolvedValue(success(trip({ hasPooledRoute: true })));
  const stop = {
    id: 'sachin-stop',
    kind: 'PICKUP',
    address: { city: 'Sachin', address: 'Sachin Gate 2' },
    completed: false,
  };
  mocks.pool.mockResolvedValue({
    tripVersion: 8,
    stops: [stop],
    nextStop: stop,
  });
  await render(<Home />);
  await screen.findByText('Sachin Gate 2');
  expect(
    screen.queryByText(
      'Follow this trip’s delivery instructions. Confirm arrival only at the correct destination.',
    ),
  ).toBeNull();
  expect(
    screen.getByText(
      'Open the route and follow the next stop’s pickup or delivery steps.',
    ),
  ).toBeTruthy();
  await fireEvent.press(
    screen.getByRole('button', { name: 'Review pooled route' }),
  );
  expect(mockPush).toHaveBeenCalledWith({
    pathname: '/(app)/trip/pooled',
    params: { tripId: 'trip-exact' },
  });
  expect(mocks.pool).toHaveBeenCalledWith('trip-exact');
});
it('marks stale pooled route unknown instead of displaying an invented stop', async () => {
  mocks.trip.mockResolvedValue(success(trip({ hasPooledRoute: true })));
  mocks.pool.mockResolvedValue({ tripVersion: 7, stops: [], nextStop: null });
  await render(<Home />);
  await screen.findByText(
    'Next stop unavailable. Open the route to check current stops.',
  );
  expect(screen.queryByText('No pending route stops')).toBeNull();
});
it('passes both exact trip and consignment into a single pickup action', async () => {
  mocks.shipments.mockResolvedValue(success([shipment()]));
  await render(<Home />);
  await screen.findByText('CON-EXACT');
  await fireEvent.press(
    screen.getByRole('button', { name: 'View pickup steps' }),
  );
  expect(mockPush).toHaveBeenCalledWith({
    pathname: '/(app)/trip/pickup',
    params: { tripId: 'trip-exact', consignmentId: 'cargo-exact' },
  });
});
it('does not treat completed work as current or block off duty', async () => {
  mocks.profile.mockResolvedValue(success(profile({ dutyStatus: 'active' })));
  mocks.trip.mockResolvedValue(success(trip({ status: 'delivered' })));
  mocks.shipments.mockResolvedValue(
    success([shipment({ status: 'delivered', assignmentStatus: 'completed' })]),
  );
  await render(<Home />);
  await screen.findByText('No Work Currently Assigned');
  await fireEvent.press(screen.getByRole('button', { name: 'Availability' }));
  expect(screen.getByRole('button', { name: 'Go off duty' })).toBeEnabled();
});
it('requires server readback before showing duty saved', async () => {
  await render(<Home />);
  await screen.findByText('No Work Currently Assigned');
  await fireEvent.press(screen.getByRole('button', { name: 'Availability' }));
  mocks.profile.mockResolvedValue(success(profile({ dutyStatus: 'active' })));
  await fireEvent.press(screen.getByRole('button', { name: 'Go on duty' }));
  await screen.findByText('Status saved on server');
  expect(mockDuty).toHaveBeenCalledWith('active');
  expect(mocks.profile).toHaveBeenCalledTimes(2);
});
it('does not announce success when accepted duty does not match readback; explicit refresh clears the error', async () => {
  await render(<Home />);
  await screen.findByText('No Work Currently Assigned');
  await fireEvent.press(screen.getByRole('button', { name: 'Availability' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Go on duty' }));
  const message =
    'Could not confirm the new status. Refresh work before changing availability again.';
  await waitFor(() =>
    expect(screen.getAllByText(message).length).toBeGreaterThan(0),
  );
  expect(screen.queryByText('Status saved on server')).toBeNull();
  await fireEvent.press(
    screen.getAllByRole('button', { name: 'Refresh work' })[0],
  );
  await waitFor(() => expect(screen.queryAllByText(message)).toHaveLength(0));
});
it('locks on-duty for pending KYC and off-duty while a live trip remains', async () => {
  mocks.profile.mockResolvedValue(success(profile({ kycStatus: 'pending' })));
  mocks.trip.mockResolvedValue(success(trip()));
  await render(<Home />);
  await screen.findByText('Bhiwandi → Changodar');
  await fireEvent.press(screen.getByRole('button', { name: 'Availability' }));
  expect(screen.getByRole('button', { name: 'Go on duty' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Go off duty' })).toBeDisabled();
});
it('rejects mismatched current assignment ownership', async () => {
  mocks.shipments.mockResolvedValue(
    success([shipment({ assignedDriverId: 'other-driver' })]),
  );
  await render(<Home />);
  await screen.findByText(
    'Assignment ownership is unavailable. Refresh your work list.',
  );
  expect(screen.queryByText('CON-EXACT')).toBeNull();
});
it('retires old account reads when the signed-in driver changes', async () => {
  let resolve!: (value: any) => void;
  mocks.profile.mockReturnValueOnce(
    new Promise((r) => {
      resolve = r;
    }),
  );
  await render(<Home />);
  mocks.profile.mockResolvedValue(
    success(profile({ driverId: 'driver-2', fullName: 'Second Driver' })),
  );
  await act(() =>
    useAuthStore.setState({
      driver: profile({ driverId: 'driver-2', fullName: 'Second Driver' }),
    } as any),
  );
  await screen.findByText('Second Driver');
  await act(() => resolve(success(profile())));
  expect(screen.queryByText('Rohan Driver')).toBeNull();
});
it('keeps rejected duty changes uncertain until refresh without an optimistic success', async () => {
  mockDuty.mockResolvedValue(false);
  await render(<Home />);
  await screen.findByText('No Work Currently Assigned');
  await fireEvent.press(screen.getByRole('button', { name: 'Availability' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Go on duty' }));
  await waitFor(() =>
    expect(
      screen.getAllByText(
        'Could not confirm the new status. Refresh work before changing availability again.',
      ).length,
    ).toBeGreaterThan(0),
  );
  expect(screen.queryByText('Status saved on server')).toBeNull();
  expect(screen.getByRole('button', { name: 'Go on duty' })).toBeDisabled();
});
it('retains last checked profile but pauses work after a failed refresh and recovers on retry', async () => {
  mocks.trip.mockResolvedValue(success(trip()));
  await render(<Home />);
  await screen.findByText('Resume trip');
  mocks.trip.mockRejectedValueOnce(new Error('Connection lost'));
  await fireEvent.press(screen.getByRole('button', { name: 'Refresh work' }));
  await screen.findByText('Showing the last successful work check.');
  expect(screen.queryByText('Resume trip')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Refresh work' }));
  await screen.findByText('Resume trip');
});
it('disables work and duty mutations for a server-suspended driver', async () => {
  mocks.profile.mockResolvedValue(
    success(profile({ dutyStatus: 'suspended' })),
  );
  mocks.trip.mockResolvedValue(success(trip()));
  await render(<Home />);
  await screen.findByText('Resume trip');
  expect(screen.getByRole('button', { name: 'Resume trip' })).toBeDisabled();
  await fireEvent.press(screen.getByRole('button', { name: 'Availability' }));
  expect(screen.getByRole('button', { name: 'Go on duty' })).toBeDisabled();
  expect(mockDuty).not.toHaveBeenCalled();
});
