import React from 'react';
import AsyncStorage from '@/src/storage/compatible-storage';
import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from '@testing-library/react-native';
import { SplitDeliverySummary } from '@/src/components/trip/SplitDeliverySummary';
import SplitDropScreen from '../../app/(app)/trip/split-drop';
import { getSplitExecution, queueSplitMeasurement } from './api/splitDelivery';
import { getPoolExecution, completePoolStop } from './api/poolExecution';
import { mobileApi } from './api/apiClient';
import { useDriverLanguage } from '@/src/i18n/driverLanguage';
const mockAssert = jest.fn(),
  mockIsCurrent = jest.fn(() => true),
  mockSave = jest.fn(async () => ({
    success: true,
    data: { evidenceId: 'unload-photo', syncStatus: 'confirmed' },
  }));
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({
    tripId: 'trip',
    consignmentId: 'cargo',
    dropId: 'drop',
  }),
  useRouter: () => ({ back: jest.fn(), replace: jest.fn() }),
  useFocusEffect: (effect: () => unknown) => {
    require('react').useEffect(effect, [effect]);
  },
}));
jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true })),
  launchCameraAsync: jest.fn(async () => ({
    canceled: false,
    assets: [{ uri: 'file:///drop.jpg' }],
  })),
}));
jest.mock('@/src/storage/compatible-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@/src/stores/useAuthStore', () => ({
  useAuthStore: (select: any) => select({ driver: { driverId: 'driver' } }),
}));
jest.mock('@/src/hooks/useMeasurementSession', () => ({
  useMeasurementSession: () => ({
    assertCurrent: mockAssert,
    isCurrent: mockIsCurrent,
    savePhoto: mockSave,
  }),
}));
jest.mock('./api/splitDelivery', () => ({
  getSplitExecution: jest.fn(),
  queueSplitMeasurement: jest.fn(),
}));
jest.mock('./api/poolExecution', () => ({
  getPoolExecution: jest.fn(),
  completePoolStop: jest.fn(),
}));
jest.mock('./api/apiClient', () => ({
  mobileApi: { post: jest.fn() },
  generateIdempotencyKey: () => 'stable-split-key',
}));
jest.mock('@/src/components', () => {
  const { View, Text, TextInput, Pressable } = require('react-native');
  return {
    ScreenWrapper: ({ children }: any) => <View>{children}</View>,
    Header: ({ title }: any) => <Text>{title}</Text>,
    Card: ({ children, title }: any) => (
      <View>
        <Text>{title}</Text>
        {children}
      </View>
    ),
    Button: ({ title, onPress, disabled }: any) => (
      <Pressable
        accessibilityLabel={title}
        disabled={disabled}
        onPress={onPress}
      >
        <Text>{title}</Text>
      </Pressable>
    ),
    OTPInput: ({ value, onChange }: any) => (
      <TextInput
        accessibilityLabel="Receiver code"
        value={value}
        onChangeText={onChange}
      />
    ),
  };
});
const data = {
  id: 'plan',
  tripId: 'trip',
  consignmentId: 'cargo',
  version: 1,
  loaded: {
    id: 'load',
    weightKg: '100.000',
    packageCount: 10,
    items: [{ orderItemId: 'line', quantity: '100.0000', title: 'Rice' }],
  },
  remaining: { weightKg: '100.000', packageCount: 10, items: [], empty: false },
  reconciliation: null,
  drops: [
    {
      id: 'drop',
      sequence: 0,
      address: { address: 'Buyer gate A' },
      plannedWeightKg: '40.000',
      plannedPackageCount: 4,
      items: [{ orderItemId: 'line', quantity: '40.0000' }],
      measurement: null,
      prepared: null,
      receipt: null,
    },
  ],
};
beforeEach(async () => {
  jest.clearAllMocks();
  useDriverLanguage.setState({ language: 'en', hydrated: true });
  mockIsCurrent.mockReturnValue(true);
  (getSplitExecution as jest.Mock).mockResolvedValue(data);
  (getPoolExecution as jest.Mock).mockResolvedValue({
    tripVersion: 7,
    nextStop: { id: 'stop', splitDropId: 'drop' },
  });
  (queueSplitMeasurement as jest.Mock).mockResolvedValue({
    status: 'confirmed',
  });
  await AsyncStorage.clear();
});
afterEach(cleanup);
it('saves exact per-drop quantities and uploaded evidence through the durable queue', async () => {
  await render(<SplitDropScreen />);
  await screen.findByText('Buyer gate A');
  await fireEvent.press(screen.getByLabelText('CAPTURE UNLOADING PHOTO'));
  await fireEvent.changeText(
    screen.getByLabelText('Actual weight (kg)'),
    '40.001',
  );
  await fireEvent.changeText(
    screen.getByLabelText('Actual package count'),
    '4',
  );
  await fireEvent.changeText(
    screen.getByLabelText('Actual quantity · Rice'),
    '39.9999',
  );
  await fireEvent.press(screen.getByLabelText('SAVE THIS DROP MEASUREMENT'));
  await waitFor(() =>
    expect(queueSplitMeasurement).toHaveBeenCalledWith(
      'driver',
      'trip',
      'drop',
      expect.objectContaining({
        expectedTripVersion: 7,
        weightKg: '40.001',
        packageCount: 4,
        items: [{ orderItemId: 'line', quantity: '39.9999' }],
        evidenceId: 'unload-photo',
      }),
      'stable-split-key',
    ),
  );
  expect(completePoolStop).not.toHaveBeenCalled();
});
it('verifies only this prepared gate receipt online with its exact proof and version', async () => {
  (getSplitExecution as jest.Mock).mockResolvedValue({
    ...data,
    drops: [
      {
        ...data.drops[0],
        measurement: {
          status: 'RECORDED',
          weightKg: '40.000',
          packageCount: 4,
        },
        prepared: { evidenceId: 'proof-A' },
      },
    ],
  });
  (mobileApi.post as jest.Mock).mockResolvedValue({
    receiptId: 'signed',
    tripId: 'trip',
    splitDropId: 'drop',
    deliveryComplete: true,
    buyerConfirmationRequired: false,
  });
  await render(<SplitDropScreen />);
  await screen.findByText('Buyer gate A');
  expect(screen.queryByLabelText('SAVE THIS DROP MEASUREMENT')).toBeNull();
  await fireEvent.changeText(screen.getByLabelText('Receiver code'), '123456');
  await fireEvent.press(screen.getByLabelText('VERIFY THIS DROP RECEIPT'));
  await waitFor(() =>
    expect(mobileApi.post).toHaveBeenCalledWith(
      '/api/v1/driver/trips/trip/split-drops/drop/verify-receipt',
      { expectedTripVersion: 7, otp: '123456', evidenceId: 'proof-A' },
      { idempotencyKey: 'stable-split-key' },
    ),
  );
  expect(queueSplitMeasurement).not.toHaveBeenCalled();
});
it('blocks an allocation that is no longer the next route stop', async () => {
  (getPoolExecution as jest.Mock).mockResolvedValue({
    tripVersion: 8,
    nextStop: { id: 'other', splitDropId: 'other' },
  });
  await render(<SplitDropScreen />);
  await screen.findByText(
    'This is not the next route stop. Complete earlier stops in order.',
  );
  expect(screen.queryByLabelText('SAVE THIS DROP MEASUREMENT')).toBeNull();
});

it('shows the full physical unload total and individual receipts in a split summary', async () => {
  (getSplitExecution as jest.Mock).mockResolvedValue({
    ...data,
    parentStatus: 'DELIVERED',
    unloaded: { weightKg: '90.000', packageCount: 9, items: [] },
    reconciliation: {
      weightKg: '10.000',
      packageCount: 1,
      reason: 'Reviewed transit shortage',
    },
    drops: [
      {
        ...data.drops[0],
        receipt: { verifiedAt: '2026-12-12T10:00:00Z' },
        measurement: { weightKg: '40.000', packageCount: 4, items: [] },
      },
      {
        ...data.drops[0],
        id: 'drop-B',
        sequence: 1,
        receipt: { verifiedAt: '2026-12-12T11:00:00Z' },
        measurement: { weightKg: '50.000', packageCount: 5, items: [] },
      },
    ],
  });
  await render(<SplitDeliverySummary tripId="trip" consignmentId="cargo" />);
  await screen.findByText('Physical unload total: 90.000 kg · 9 packages');
  expect(screen.getAllByText('Receiver signed')).toHaveLength(2);
  expect(screen.getByText(/Fleet-accounted shortage/)).toBeTruthy();
});
