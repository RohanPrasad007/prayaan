import React from 'react';
import {
  render,
  act,
  waitFor,
  screen,
  fireEvent,
  cleanup,
} from '@testing-library/react-native';
import ActiveTrip from '../../app/(app)/trip/active';
import { tripRepository } from '@/src/repositories';
import { getPoolExecution } from '@/src/services/api/poolExecution';
import { refreshTripLocationWithPermission } from '@/src/services/refreshTripLocation';
jest.mock('@/src/services/serverGps', () => ({
  readServerGps: jest.fn(async () => null),
}));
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
    getTripChecklist: jest.fn(),
    updateTripStatus: jest.fn(),
    recordLocation: jest.fn(),
  },
}));
jest.mock('@/src/services/api/poolExecution', () => ({
  getPoolExecution: jest.fn(async () => ({
    tripVersion: 3,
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
  routeVersion: 3,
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
  await screen.findByText('Verify Buyer delivery PIN');
  expect(
    screen.queryByText('Saved on device · server confirmation pending'),
  ).toBeNull();
  expect(screen.queryByText('AWAITING BUYER DELIVERY CONFIRMATION')).toBeNull();
  await fireEvent.press(screen.getByText('Verify Buyer delivery PIN'));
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
  await screen.findByText('Open delivery summary');
  expect(screen.queryByText('Verify Buyer delivery PIN')).toBeNull();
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
  await screen.findByText('Open delivery summary');
  expect(screen.queryByText('Verify Buyer delivery PIN')).toBeNull();
  await fireEvent.press(screen.getByText('Open delivery summary'));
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
  await screen.findByText(
    'This trip belongs to a different Driver. Work actions are unavailable.',
  );
  expect(
    screen.getByText('Saved on device · server confirmation pending'),
  ).toBeTruthy();
  expect(screen.queryByText('Verify Buyer delivery PIN')).toBeNull();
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
  await screen.findByText(
    'Choose this trip’s consignment from your work list.',
  );
  expect(screen.queryByText('Verify Buyer delivery PIN')).toBeNull();
});
it('keeps pooled and split trip deliveries in the stop-level controller', async () => {
  (tripRepository.getTripById as jest.Mock).mockResolvedValue({
    success: true,
    data: { ...pending, hasPooledRoute: true },
  });
  await render(<ActiveTrip />);
  await screen.findByText('Continue pooled stop');
  expect(screen.queryByText('Verify Buyer delivery PIN')).toBeNull();
  await fireEvent.press(screen.getByText('Continue pooled stop'));
  expect(mockPush).toHaveBeenCalledWith({
    pathname: '/(app)/trip/pooled',
    params: { tripId: 'trip' },
  });
});
it('does not offer receipt execution while Driver KYC is unapproved', async () => {
  mockDriver = { driverId: 'driver', kycStatus: 'pending' };
  await render(<ActiveTrip />);
  await screen.findByText('Complete KYC to continue');
  expect(screen.queryByText('Verify Buyer delivery PIN')).toBeNull();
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
  await screen.findByText('Verify Buyer delivery PIN');
  await fireEvent.press(screen.getByText('Verify Buyer delivery PIN'));
  expect(mockPush).toHaveBeenCalledWith({
    pathname: '/(app)/trip/delivery-otp',
    params: { tripId: 'trip', consignmentId: 'selected' },
  });
});
it('reopening a completed inspection does not advance loading or duplicate a transition', async () => {
  (tripRepository.getTripById as jest.Mock).mockResolvedValue({
    success: true,
    data: { ...pending, status: 'at_pickup', awaitingBuyerConfirmation: false },
  });
  (tripRepository.getTripChecklist as jest.Mock).mockResolvedValue({
    success: true,
    data: { status: 'completed' },
  });
  await render(<ActiveTrip />);
  await screen.findByText('Complete pre-load checklist');
  await fireEvent.press(screen.getByText('Refresh'));
  await screen.findByText('Complete pre-load checklist');
  expect(tripRepository.updateTripStatus).not.toHaveBeenCalled();
});
it('retires an old trip result after changing the selected trip', async () => {
  let resolve!: (v: any) => void;
  (tripRepository.getTripById as jest.Mock).mockReturnValueOnce(
    new Promise((r) => {
      resolve = r;
    }),
  );
  const view = await render(<ActiveTrip />);
  mockParams = { tripId: 'trip-new' };
  (tripRepository.getTripById as jest.Mock).mockResolvedValue({
    success: true,
    data: { ...pending, tripId: 'trip-new', origin: { city: 'New start' } },
  });
  await view.rerender(<ActiveTrip />);
  await screen.findByText('New start → Vadodara');
  await act(() => resolve({ success: true, data: pending }));
  expect(screen.queryByText('Start → Vadodara')).toBeNull();
});
it('renders thrown refresh failures as retry instead of an empty trip or working action', async () => {
  (tripRepository.getTripById as jest.Mock).mockRejectedValue(
    new Error('Trip connection failed'),
  );
  await render(<ActiveTrip />);
  await screen.findByText('Trip connection failed');
  expect(screen.queryByText('No Active Trip In Progress')).toBeNull();
  expect(screen.queryByText('Verify Buyer delivery PIN')).toBeNull();
});
it('distinguishes queued GPS from uploaded GPS and coalesces duplicate capture actions', async () => {
  (tripRepository.getTripById as jest.Mock).mockResolvedValue({
    success: true,
    data: {
      ...pending,
      status: 'in_transit',
      awaitingBuyerConfirmation: false,
    },
  });
  let resolve!: (v: any) => void;
  const gps = refreshTripLocationWithPermission as jest.Mock;
  gps.mockReturnValueOnce(
    new Promise((r) => {
      resolve = r;
    }),
  );
  await render(<ActiveTrip />);
  await screen.findByText('Capture & share GPS');
  await fireEvent.press(screen.getByText('Capture & share GPS'));
  await fireEvent.press(screen.getByText('Capture & share GPS'));
  expect(gps).toHaveBeenCalledTimes(1);
  await act(() =>
    resolve({
      point: {
        tripId: 'trip',
        latitude: 21,
        longitude: 73,
        accuracyMeters: 5,
        capturedAt: new Date().toISOString(),
      },
      queued: true,
    }),
  );
  await screen.findByText(
    'GPS update is stored locally. Connectivity or server acceptance is still pending.',
  );
  expect(screen.queryByText('GPS uploaded to Fleet')).toBeNull();
  expect(
    screen.getByText(
      'Stored locally. Fleet cannot use this fix until the server accepts it.',
    ),
  ).toBeTruthy();
});
it('shows capture/upload errors inline without claiming that the position uploaded', async () => {
  (tripRepository.getTripById as jest.Mock).mockResolvedValue({
    success: true,
    data: {
      ...pending,
      status: 'in_transit',
      awaitingBuyerConfirmation: false,
    },
  });
  (refreshTripLocationWithPermission as jest.Mock).mockResolvedValue({
    error: { code: 'GPS_FAILED', message: 'GPS capture unavailable' },
  });
  await render(<ActiveTrip />);
  await screen.findByText('Capture & share GPS');
  await fireEvent.press(screen.getByText('Capture & share GPS'));
  await screen.findByText('GPS capture unavailable');
  expect(screen.queryByText('GPS uploaded to Fleet')).toBeNull();
});
it('does not write a captured GPS point after its screen/account scope has retired', async () => {
  (tripRepository.getTripById as jest.Mock).mockResolvedValue({
    success: true,
    data: {
      ...pending,
      status: 'in_transit',
      awaitingBuyerConfirmation: false,
    },
  });
  let deps: any;
  (refreshTripLocationWithPermission as jest.Mock).mockImplementation(
    (_id, passed) => {
      deps = passed;
      return new Promise(() => {});
    },
  );
  const view = await render(<ActiveTrip />);
  await screen.findByText('Capture & share GPS');
  await fireEvent.press(screen.getByText('Capture & share GPS'));
  await view.unmount();
  expect(() => deps.record({ tripId: 'trip' })).toThrow(
    'Driver session changed',
  );
  expect(tripRepository.recordLocation).not.toHaveBeenCalled();
});
it('retires an earlier uploaded label when a subsequent GPS attempt fails', async () => {
  (tripRepository.getTripById as jest.Mock).mockResolvedValue({
    success: true,
    data: {
      ...pending,
      status: 'in_transit',
      awaitingBuyerConfirmation: false,
    },
  });
  const point = {
    tripId: 'trip',
    latitude: 21,
    longitude: 73,
    accuracyMeters: 7,
    capturedAt: new Date().toISOString(),
  };
  jest
    .requireMock('@/src/services/serverGps')
    .readServerGps.mockResolvedValueOnce(point);
  (refreshTripLocationWithPermission as jest.Mock).mockResolvedValueOnce({
    error: {
      code: 'LOCATION_REJECTED',
      message: 'Current GPS rejected by server',
    },
  });
  await render(<ActiveTrip />);
  await screen.findByText('GPS uploaded to Fleet');
  await fireEvent.press(screen.getByText('Capture & share GPS'));
  await screen.findByText('Current GPS rejected by server');
  expect(screen.queryByText('GPS uploaded to Fleet')).toBeNull();
  expect(screen.getByText('Fix captured: ' + point.capturedAt)).toBeTruthy();
});
it('shows acquisition separately from upload while preserving the duplicate-action lock', async () => {
  (tripRepository.getTripById as jest.Mock).mockResolvedValue({
    success: true,
    data: {
      ...pending,
      status: 'in_transit',
      awaitingBuyerConfirmation: false,
    },
  });
  let deps: any, release!: (v: any) => void;
  (refreshTripLocationWithPermission as jest.Mock).mockImplementationOnce(
    (_id, value) => {
      deps = value;
      return new Promise((resolve) => {
        release = resolve;
      });
    },
  );
  await render(<ActiveTrip />);
  await screen.findByText('Capture & share GPS');
  await fireEvent.press(screen.getByText('Capture & share GPS'));
  await act(async () => deps.onPhase('acquiring'));
  expect(screen.getByText('Waiting for a fresh device fix')).toBeTruthy();
  await act(async () => deps.onPhase('uploading'));
  expect(screen.getByText('GPS fix captured · uploading')).toBeTruthy();
  expect(screen.queryByText('GPS uploaded to Fleet')).toBeNull();
  await act(async () =>
    release({
      error: { code: 'LOCATION_REJECTED', message: 'Upload not accepted' },
    }),
  );
  await screen.findByText('GPS update not confirmed');
});
it('does not open a pooled delivery from mismatched route versions', async () => {
  (tripRepository.getTripById as jest.Mock).mockResolvedValue({
    success: true,
    data: {
      ...pending,
      status: 'in_transit',
      awaitingBuyerConfirmation: false,
      hasPooledRoute: true,
    },
  });
  (getPoolExecution as jest.Mock).mockResolvedValue({
    tripVersion: 4,
    nextStop: { kind: 'DROP', dropConsignmentIds: ['cargo'] },
    stops: [],
    consignments: [{ id: 'cargo', status: 'IN_TRANSIT' }],
  });
  await render(<ActiveTrip />);
  await screen.findByText(
    'Current pooled route is unavailable or changed. Refresh the trip.',
  );
  await fireEvent.press(screen.getByText('Continue pooled stop'));
  await waitFor(() => expect(getPoolExecution).toHaveBeenCalledTimes(2));
  expect(mockPush).not.toHaveBeenCalled();
});
it('completed pooled trips show the summary rather than another pickup action', async () => {
  (tripRepository.getTripById as jest.Mock).mockResolvedValue({
    success: true,
    data: {
      ...pending,
      status: 'delivered',
      awaitingBuyerConfirmation: false,
      hasPooledRoute: true,
    },
  });
  await render(<ActiveTrip />);
  await screen.findByText('Open delivery summary');
  expect(screen.queryByText('Continue pooled stop')).toBeNull();
});
it('keeps history read failures unknown until expanded rather than claiming no events', async () => {
  (tripRepository.getTripEvents as jest.Mock).mockResolvedValue({
    success: false,
    error: { message: 'No history connection' },
  });
  await render(<ActiveTrip />);
  await screen.findByText('Verify Buyer delivery PIN');
  await fireEvent.press(screen.getByText('Trip history & incidents +'));
  await screen.findByText('Trip history is unavailable. Refresh to try again.');
  expect(
    screen.queryByText('No local events recorded yet for this trip.'),
  ).toBeNull();
});
