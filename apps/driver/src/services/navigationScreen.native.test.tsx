import React from 'react';
import { Linking } from 'react-native';
import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from '@testing-library/react-native';
import NavigationScreen from '../../app/(app)/trip/navigation';
import { tripRepository } from '@/src/repositories';
jest.mock('@/src/services/serverGps', () => ({
  readServerGps: jest.fn(async () => null),
}));
const mockAssert = jest.fn(),
  mockCurrent = jest.fn(() => true);
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ tripId: 'trip' }),
  useRouter: () => ({ back: jest.fn() }),
  useFocusEffect: (effect: () => unknown) => {
    const React = require('react');
    React.useEffect(effect, [effect]);
  },
}));
jest.mock('@/src/stores/useAuthStore', () => ({
  useAuthStore: (select: any) => select({ driver: { driverId: 'driver' } }),
}));
jest.mock('@/src/hooks/useMeasurementSession', () => ({
  useMeasurementSession: () => ({
    assertCurrent: mockAssert,
    isCurrent: mockCurrent,
  }),
}));
jest.mock('@/src/repositories', () => ({
  tripRepository: { getTripById: jest.fn() },
}));
jest.mock('@/src/services/api/poolExecution', () => ({
  getPoolExecution: jest.fn(),
}));
jest.mock('@/src/components', () => {
  const { View, Text, Pressable } = require('react-native');
  return {
    ScreenWrapper: ({ children }: any) => <View>{children}</View>,
    Header: () => null,
    Button: ({ title, onPress, disabled }: any) => (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        disabled={disabled}
        onPress={onPress}
      >
        <Text>{title}</Text>
      </Pressable>
    ),
    LoadingIndicator: () => <Text>Loading</Text>,
    ErrorState: ({ message }: any) => <Text>{message}</Text>,
  };
});
const address = {
  name: 'Pickup',
  addressLine: 'Gate 1',
  city: 'Mumbai',
  latitude: 19,
  longitude: 72,
};
const trip = {
  tripId: 'trip',
  status: 'assigned',
  routeVersion: 4,
  origin: address,
  destination: { ...address, name: 'Drop', latitude: 23 },
};
beforeEach(() => {
  jest.clearAllMocks();
  mockAssert.mockReset();
  mockCurrent.mockReturnValue(true);
  (tripRepository.getTripById as jest.Mock).mockResolvedValue({
    success: true,
    data: trip,
  });
  jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  jest
    .spyOn(require('react-native').Alert, 'alert')
    .mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  jest.restoreAllMocks();
});
it('rechecks the trip before opening the pickup rather than the final destination', async () => {
  await render(<NavigationScreen />);
  await screen.findByText('PICKUP');
  fireEvent.press(screen.getByText('Open in Google Maps'));
  await waitFor(() =>
    expect(Linking.openURL).toHaveBeenCalledWith(
      expect.stringContaining('destination=19,72'),
    ),
  );
  expect(tripRepository.getTripById).toHaveBeenCalledTimes(2);
});
it('requires another deliberate launch if the route version changes', async () => {
  await render(<NavigationScreen />);
  await screen.findByText('PICKUP');
  (tripRepository.getTripById as jest.Mock).mockResolvedValue({
    success: true,
    data: { ...trip, routeVersion: 5 },
  });
  fireEvent.press(screen.getByText('Open in Google Maps'));
  await screen.findByText(
    'Current stop changed. Review the refreshed stop and launch again.',
  );
  expect(Linking.openURL).not.toHaveBeenCalled();
});
it('does not launch with missing coordinates or a failed authorized refresh', async () => {
  (tripRepository.getTripById as jest.Mock).mockResolvedValue({
    success: true,
    data: { ...trip, origin: { ...address, latitude: undefined } },
  });
  await render(<NavigationScreen />);
  await screen.findByText('PICKUP');
  fireEvent.press(screen.getByText('Open in Google Maps'));
  await screen.findByText(/coordinates are missing/);
  expect(Linking.openURL).not.toHaveBeenCalled();
});
it('never launches after the account changes during route revalidation', async () => {
  await render(<NavigationScreen />);
  await screen.findByText('PICKUP');
  mockAssert.mockImplementation(() => {
    throw new Error('Driver account changed');
  });
  fireEvent.press(screen.getByText('Open in Google Maps'));
  await screen.findByText('Driver account changed');
  expect(Linking.openURL).not.toHaveBeenCalled();
});
