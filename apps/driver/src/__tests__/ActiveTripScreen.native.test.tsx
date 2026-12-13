import React from 'react';
import {
  render,
  screen,
  fireEvent,
  cleanup,
} from '@testing-library/react-native';
import ActiveTrip from '../../app/(app)/trip/active';
import { tripRepository } from '@/src/repositories';
const mockPush = jest.fn();
const mockRouter = { push: mockPush, replace: jest.fn(), back: jest.fn() };
let mockParams: { tripId: string; consignmentId?: string } = { tripId: 'trip' };
let mockDriver = { driverId: 'driver', kycStatus: 'approved' };
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
  useFocusEffect: (effect: () => unknown) => {
    const React = jest.requireActual('react');
    React.useEffect(effect, [effect]);
  },
}));
jest.mock('@/src/stores/useAuthStore', () => ({
  useAuthStore: (select: any) => select({ driver: mockDriver }),
}));
jest.mock('@/src/repositories', () => ({
  tripRepository: {
    getTripById: jest.fn(),
    getActiveTrip: jest.fn(),
    getTripEvents: jest.fn(),
  },
}));
jest.mock('@/src/services/api/poolExecution', () => ({
  getPoolExecution: jest.fn(async () => ({
    nextStop: null,
    consignments: [],
    stops: [],
  })),
}));
jest.mock('@/src/services/locationService', () => ({
  LocationService: {
    checkPermission: jest.fn(async () => false),
    calculateFreshness: () => ({ label: 'No fix' }),
  },
}));
jest.mock('@/src/services/refreshTripLocation', () => ({
  refreshTripLocationWithPermission: jest.fn(),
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
jest.mock(
  'lucide-react-native',
  () => new Proxy({}, { get: () => () => null }),
);
jest.mock('@/src/components', () => {
  const { View, Text, Pressable } = jest.requireActual('react-native');
  return {
    ScreenWrapper: ({ children, header }: any) => (
      <View>
        {header}
        {children}
      </View>
    ),
    Header: ({ title, rightAction }: any) => (
      <View>
        <Text>{title}</Text>
        {rightAction}
      </View>
    ),
    Card: ({ children, title }: any) => (
      <View>
        <Text>{title}</Text>
        {children}
      </View>
    ),
    Badge: ({ label }: any) => <Text>{label}</Text>,
    LoadingIndicator: () => null,
    ErrorState: ({ message }: any) => <Text>{message}</Text>,
    Button: ({ title, onPress, disabled }: any) => (
      <Pressable onPress={onPress} disabled={disabled}>
        <Text>{title}</Text>
      </Pressable>
    ),
  };
});
const pending: any = {
  tripId: 'trip',
  shipmentId: 'cargo',
  driverId: 'driver',
  status: 'unloading',
  awaitingBuyerConfirmation: true,
  localStatusPending: false,
  milestones: [],
  origin: { city: 'Start' },
  destination: { city: 'Vadodara' },
  consignments: [{ id: 'cargo', status: 'DELIVERY_PENDING_CONFIRMATION' }],
};
beforeEach(() => {
  jest.clearAllMocks();
  mockParams = { tripId: 'trip' };
  mockDriver = { driverId: 'driver', kycStatus: 'approved' };
  (tripRepository.getTripById as jest.Mock).mockResolvedValue({
    success: true,
    data: pending,
  });
  (tripRepository.getTripEvents as jest.Mock).mockResolvedValue({
    success: true,
    data: [],
  });
});
afterEach(cleanup);
it('opens exact submitted delivery PIN and refreshes to terminal summary after success', async () => {
  await render(<ActiveTrip />);
  await screen.findByText('VERIFY BUYER DELIVERY PIN');
  expect(
    screen.queryByText('LOCALLY RECORDED (PENDING SERVER CONFIRMATION)'),
  ).toBeNull();
  expect(screen.queryByText('AWAITING BUYER DELIVERY CONFIRMATION')).toBeNull();
  await fireEvent.press(screen.getByText('VERIFY BUYER DELIVERY PIN'));
  expect(mockPush).toHaveBeenCalledWith({
    pathname: '/(app)/trip/delivery-otp',
    params: { tripId: 'trip', consignmentId: 'cargo' },
  });
  (tripRepository.getTripById as jest.Mock).mockResolvedValue({
    success: true,
    data: {
      ...pending,
      status: 'delivered',
      awaitingBuyerConfirmation: false,
      consignments: [{ id: 'cargo', status: 'DELIVERED' }],
    },
  });
  await fireEvent.press(screen.getAllByText('Refresh')[0]);
  await screen.findByText('VIEW DELIVERY SUMMARY DOSSIER →');
  expect(screen.queryByText('VERIFY BUYER DELIVERY PIN')).toBeNull();
});
it('shows review guidance, not a second PIN, for historical handover', async () => {
  (tripRepository.getTripById as jest.Mock).mockResolvedValue({
    success: true,
    data: {
      ...pending,
      consignments: [
        {
          ...pending.consignments[0],
          delivery_receipt_verified_at: '2026-12-13T00:00:00Z',
        },
      ],
    },
  });
  await render(<ActiveTrip />);
  await screen.findByText('VIEW DELIVERY SUMMARY');
  expect(screen.queryByText('VERIFY BUYER DELIVERY PIN')).toBeNull();
  await fireEvent.press(screen.getByText('VIEW DELIVERY SUMMARY'));
  expect(mockPush).toHaveBeenCalledWith({
    pathname: '/(app)/trip/summary',
    params: { tripId: 'trip', consignmentId: 'cargo' },
  });
});
it('retains ownership and genuine local-progress warnings', async () => {
  mockDriver = { driverId: 'other-driver', kycStatus: 'approved' };
  (tripRepository.getTripById as jest.Mock).mockResolvedValue({
    success: true,
    data: {
      ...pending,
      awaitingBuyerConfirmation: false,
      localStatusPending: true,
    },
  });
  await render(<ActiveTrip />);
  await screen.findByText('⛔ ASSIGNMENT OWNERSHIP RESTRICTION');
  expect(
    screen.getByText('LOCALLY RECORDED (PENDING SERVER CONFIRMATION)'),
  ).toBeTruthy();
  expect(screen.queryByText('VERIFY BUYER DELIVERY PIN')).toBeNull();
});
it('does not choose the first cargo from an ambiguous non-pooled trip', async () => {
  (tripRepository.getTripById as jest.Mock).mockResolvedValue({
    success: true,
    data: {
      ...pending,
      consignments: [
        ...pending.consignments,
        { id: 'another', status: 'DELIVERY_PENDING_CONFIRMATION' },
      ],
    },
  });
  await render(<ActiveTrip />);
  await screen.findByText('Refresh this delivery before verifying its PIN.');
  expect(screen.queryByText('VERIFY BUYER DELIVERY PIN')).toBeNull();
});
it('keeps pooled and split trip deliveries in the stop-level controller', async () => {
  (tripRepository.getTripById as jest.Mock).mockResolvedValue({
    success: true,
    data: { ...pending, hasPooledRoute: true },
  });
  await render(<ActiveTrip />);
  await screen.findByText('CONTINUE CURRENT POOLED STOP');
  expect(screen.queryByText('VERIFY BUYER DELIVERY PIN')).toBeNull();
  await fireEvent.press(screen.getByText('CONTINUE CURRENT POOLED STOP'));
  expect(mockPush).toHaveBeenCalledWith({
    pathname: '/(app)/trip/pooled',
    params: { tripId: 'trip' },
  });
});
it('does not offer receipt execution while Driver KYC is unapproved', async () => {
  mockDriver = { driverId: 'driver', kycStatus: 'pending' };
  await render(<ActiveTrip />);
  await screen.findByText('⚠️ STATUTORY KYC GATE ACTIVE');
  expect(screen.queryByText('VERIFY BUYER DELIVERY PIN')).toBeNull();
});
it('preserves explicit consignment selection on a multi-cargo legacy link', async () => {
  mockParams = { tripId: 'trip', consignmentId: 'selected' };
  (tripRepository.getTripById as jest.Mock).mockResolvedValue({
    success: true,
    data: {
      ...pending,
      consignments: [
        ...pending.consignments,
        { id: 'selected', status: 'DELIVERY_PENDING_CONFIRMATION' },
      ],
    },
  });
  await render(<ActiveTrip />);
  await screen.findByText('VERIFY BUYER DELIVERY PIN');
  await fireEvent.press(screen.getByText('VERIFY BUYER DELIVERY PIN'));
  expect(mockPush).toHaveBeenCalledWith({
    pathname: '/(app)/trip/delivery-otp',
    params: { tripId: 'trip', consignmentId: 'selected' },
  });
});
