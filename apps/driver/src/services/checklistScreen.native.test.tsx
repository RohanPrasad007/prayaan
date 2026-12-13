import React from 'react';
import { Alert } from 'react-native';
import {
  render,
  screen,
  fireEvent,
  waitFor,
} from '@testing-library/react-native';
import PreLoadChecklistScreen from '../../app/(app)/trip/checklist';
import { tripRepository } from '@/src/repositories';
const mockPush = jest.fn(),
  mockReplace = jest.fn();
let mockParams: { tripId: string; consignmentId?: string };
jest.mock(
  'lucide-react-native',
  () => new Proxy({}, { get: () => () => null }),
);
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockParams,
  useRouter: () => ({ push: mockPush, replace: mockReplace, back: jest.fn() }),
}));
jest.mock('@/src/stores/useAuthStore', () => ({
  useAuthStore: (select: any) =>
    select({
      driver: { driverId: 'driver', kycStatus: 'approved' },
      resolutionStatus: 'resolved',
    }),
}));
jest.mock('@/src/repositories', () => ({
  tripRepository: {
    getTripById: jest.fn(),
    getTripHistory: jest.fn(),
    getTripChecklist: jest.fn(),
    saveTripChecklist: jest.fn(),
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
  shipmentId: 'first',
  status: 'in_transit',
  hasPooledRoute: true,
  origin: { name: 'First origin', city: 'Mumbai' },
  destination: { city: 'Ahmedabad' },
  consignments: [
    { id: 'first' },
    {
      id: 'second',
      origin: { city: 'Surat', locationName: 'Second seller gate' },
      destination: { city: 'Vadodara' },
    },
  ],
};
const checklist = {
  checklistId: 'second-checklist',
  tripId: 'trip',
  consignmentId: 'second',
  stage: 'pickup',
  status: 'completed',
  items: [
    {
      id: 'safety',
      title: 'Safety',
      category: 'vehicle_safety',
      isRequired: true,
      isCompleted: true,
    },
  ],
  completedItemCount: 1,
  totalItemCount: 1,
};
beforeEach(() => {
  jest.clearAllMocks();
  mockParams = { tripId: 'trip', consignmentId: 'second' };
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  (tripRepository.getTripById as jest.Mock).mockResolvedValue({
    success: true,
    data: trip,
  });
  (tripRepository.getTripChecklist as jest.Mock).mockResolvedValue({
    success: true,
    data: checklist,
  });
  (tripRepository.saveTripChecklist as jest.Mock).mockImplementation(
    async (c) => ({ success: true, data: c }),
  );
  (tripRepository.updateTripStatus as jest.Mock).mockResolvedValue({
    success: true,
    data: { trip, event: {} },
  });
});
afterEach(() => jest.restoreAllMocks());
it('loads the second pickup checklist/address and retains its scope through quantity entry', async () => {
  await render(<PreLoadChecklistScreen />);
  await screen.findByText('Second seller gate');
  expect(tripRepository.getTripChecklist).toHaveBeenCalledWith(
    'trip',
    'pickup',
    'second',
  );
  await fireEvent.press(
    screen.getByLabelText('PROCEED TO CARGO QUANTITY ENTRY →'),
  );
  await waitFor(() =>
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/(app)/trip/quantity',
      params: { tripId: 'trip', consignmentId: 'second', poolMode: '1' },
    }),
  );
  expect(tripRepository.updateTripStatus).toHaveBeenCalledWith(
    'trip',
    'loading',
    expect.objectContaining({ consignmentId: 'second' }),
  );
});
it('does not proceed when this pickup authorization is rejected', async () => {
  (tripRepository.updateTripStatus as jest.Mock).mockResolvedValue({
    success: false,
    error: { message: 'Second seller handover missing' },
  });
  await render(<PreLoadChecklistScreen />);
  await screen.findByText('Second seller gate');
  await fireEvent.press(
    screen.getByLabelText('PROCEED TO CARGO QUANTITY ENTRY →'),
  );
  await waitFor(() =>
    expect(Alert.alert).toHaveBeenCalledWith(
      'Loading not authorized',
      'Second seller handover missing',
    ),
  );
  expect(mockPush).not.toHaveBeenCalled();
});
it('keeps scope after submitting a new inspection while the trip is in transit', async () => {
  (tripRepository.getTripChecklist as jest.Mock).mockResolvedValue({
    success: true,
    data: { ...checklist, status: 'draft' },
  });
  await render(<PreLoadChecklistScreen />);
  await screen.findByText('Second seller gate');
  await fireEvent.press(
    screen.getByLabelText('SUBMIT CHECKLIST & BEGIN LOADING →'),
  );
  await waitFor(() =>
    expect(Alert.alert).toHaveBeenCalledWith(
      'Inspection Complete',
      expect.any(String),
      expect.any(Array),
    ),
  );
  const call = (Alert.alert as jest.Mock).mock.calls.find(
    ([title]) => title === 'Inspection Complete',
  );
  call[2][0].onPress();
  expect(mockReplace).toHaveBeenCalledWith({
    pathname: '/(app)/trip/quantity',
    params: { tripId: 'trip', consignmentId: 'second', poolMode: '1' },
  });
  expect(tripRepository.updateTripStatus).toHaveBeenCalledWith(
    'trip',
    'loading',
    expect.objectContaining({ consignmentId: 'second' }),
  );
});
it.each([undefined, 'unknown'])(
  'does not silently inspect the first cargo when scope is %s',
  async (consignmentId) => {
    mockParams = { tripId: 'trip', consignmentId };
    await render(<PreLoadChecklistScreen />);
    await screen.findByText(
      consignmentId
        ? 'This cargo is not assigned to this trip. Return to the pickup and select its order.'
        : 'Select the pickup order before opening its inspection.',
    );
    expect(tripRepository.getTripChecklist).not.toHaveBeenCalled();
  },
);
