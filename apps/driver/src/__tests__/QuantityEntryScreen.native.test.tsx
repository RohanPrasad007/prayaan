import React from 'react';
import { Alert } from 'react-native';
import {
  render,
  act,
  screen,
  waitFor,
  fireEvent,
} from '@testing-library/react-native';
import QuantityScreen from '../../app/(app)/trip/quantity';
import {
  tripRepository,
  shipmentRepository,
  evidenceRepository,
} from '@/src/repositories';
import { mobileApi } from '@/src/services/api/apiClient';
import { createSuccess } from '@/src/models/common';
const a = '550e8400-e29b-41d4-a716-446655440001',
  b = '550e8400-e29b-41d4-a716-446655440002';
let mockDriverId = 'driver';
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ tripId: 'trip', consignmentId: 'cargo' }),
  useRouter: () => ({ back: jest.fn(), push: jest.fn() }),
}));
jest.mock('expo-image-picker', () => ({
  requestMediaLibraryPermissionsAsync: async () => ({ granted: true }),
  launchImageLibraryAsync: async () => ({
    canceled: false,
    assets: [{ uri: 'file:///slip.jpg' }],
  }),
}));
jest.mock(
  'lucide-react-native',
  () => new Proxy({}, { get: () => () => null }),
);
jest.mock('@/src/services/api/apiClient', () => ({
  mobileApi: { get: jest.fn(), post: jest.fn() },
}));
jest.mock('@/src/services/api/pickupReadiness', () => ({
  getPickupReadiness: jest.fn(),
}));
jest.mock('@/src/stores/useAuthStore', () => {
  const state = () => ({
    driver: { driverId: mockDriverId, kycStatus: 'approved' },
    resolutionStatus: 'resolved',
  });
  const useAuthStore = (s: any) => s(state());
  useAuthStore.getState = state;
  return { useAuthStore };
});
jest.mock('@/src/repositories', () => ({
  tripRepository: { getTripById: jest.fn() },
  shipmentRepository: { getShipmentById: jest.fn() },
  evidenceRepository: {
    getQuantitiesByTrip: jest.fn(),
    getEvidenceByTrip: jest.fn(),
    saveEvidencePhoto: jest.fn(),
    recordQuantity: jest.fn(),
  },
}));
jest.mock('@/src/components', () => {
  const { View, Text, TouchableOpacity } = jest.requireActual('react-native');
  const Frame = ({ children, header, title, message, label }: any) => (
    <View>
      {header}
      <Text>{title || message || label}</Text>
      {children}
    </View>
  );
  return {
    ScreenWrapper: Frame,
    Header: Frame,
    Card: Frame,
    Badge: Frame,
    LoadingIndicator: Frame,
    ErrorState: ({ message, onRetry }: any) => (
      <View>
        <Text>{message}</Text>
        <TouchableOpacity onPress={onRetry}>
          <Text>Retry</Text>
        </TouchableOpacity>
      </View>
    ),
    Button: ({ title, onPress, disabled }: any) => (
      <TouchableOpacity disabled={disabled} onPress={onPress}>
        <Text>{title}</Text>
      </TouchableOpacity>
    ),
  };
});
const manifest = {
  tripId: 'trip',
  quantityPrecision: '0.0001',
  consignments: [
    {
      consignmentId: 'cargo',
      consignmentRef: 'CON-1',
      items: [
        {
          orderItemId: a,
          label: 'Rice',
          unitCode: 'KG',
          orderedQuantity: '2.5000',
          loadedQuantity: null,
        },
        {
          orderItemId: b,
          label: 'Oil',
          unitCode: 'LITRE',
          orderedQuantity: '1.0000',
          loadedQuantity: null,
        },
      ],
    },
  ],
};
beforeEach(() => {
  jest.clearAllMocks();
  mockDriverId = 'driver';
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  (mobileApi.get as jest.Mock).mockResolvedValue(manifest);
  (tripRepository.getTripById as jest.Mock).mockImplementation(async () =>
    createSuccess({
      tripId: 'trip',
      driverId: mockDriverId,
      shipmentId: 'cargo',
      consignments: [{ id: 'cargo' }],
      status: 'loading',
      origin: {},
      destination: {},
      milestones: [],
    }),
  );
  (shipmentRepository.getShipmentById as jest.Mock).mockResolvedValue(
    createSuccess({
      shipmentId: 'cargo',
      cargoItems: [{ expectedQuantity: 100, unit: 'KG', packageCount: 5 }],
      weightKg: 100,
      orderReference: 'ORDER',
    }),
  );
  (evidenceRepository.getQuantitiesByTrip as jest.Mock).mockResolvedValue(
    createSuccess([]),
  );
  (evidenceRepository.getEvidenceByTrip as jest.Mock).mockResolvedValue(
    createSuccess([]),
  );
  (evidenceRepository.saveEvidencePhoto as jest.Mock).mockResolvedValue(
    createSuccess({ evidenceId: 'server-photo', syncStatus: 'confirmed' }),
  );
  (evidenceRepository.recordQuantity as jest.Mock).mockResolvedValue(
    createSuccess({ syncStatus: 'confirmed' }),
  );
});
async function enter() {
  await waitFor(() =>
    expect(screen.getByLabelText('Actual Rice (KG)')).toBeTruthy(),
  );
  await fireEvent.changeText(
    screen.getByLabelText('Actual Rice (KG)'),
    '2.1234',
  );
  await fireEvent.changeText(screen.getByLabelText('Actual Oil (LITRE)'), '0');
  await fireEvent.changeText(
    screen.getByLabelText('Discrepancy explanation'),
    'Oil container missing',
  );
  await fireEvent.changeText(
    screen.getByLabelText('Actual loaded cargo weight in kilograms'),
    '100',
  );
  await fireEvent.changeText(
    screen.getByLabelText('Actual loaded package count'),
    '5',
  );
  await fireEvent.press(screen.getAllByText('GALLERY')[0]);
}
it('submits every mixed-unit count including zero and the explanation', async () => {
  await render(<QuantityScreen />);
  await waitFor(() =>
    expect(screen.getByLabelText('Actual Rice (KG)').props.value).toBe(''),
  );
  await enter();
  await fireEvent.press(screen.getByText('RECORD MEASURED LOAD →'));
  await confirmPickup();
  await waitFor(() =>
    expect(evidenceRepository.recordQuantity).toHaveBeenCalledTimes(1),
  );
  expect(evidenceRepository.recordQuantity).toHaveBeenCalledWith(
    expect.objectContaining({
      tripId: 'trip',
      consignmentId: 'cargo',
      items: [
        { orderItemId: a, actualQuantity: 2.1234 },
        { orderItemId: b, actualQuantity: 0 },
      ],
      varianceNote: 'Oil container missing',
    }),
  );
  expect(screen.getByLabelText('Actual Rice (KG)').props.editable).toBe(false);
});
it('rejects missing/excess-precision counts before uploading evidence or writing a measurement', async () => {
  await render(<QuantityScreen />);
  await waitFor(() =>
    expect(screen.getByLabelText('Actual Rice (KG)')).toBeTruthy(),
  );
  await fireEvent.changeText(
    screen.getByLabelText('Actual Rice (KG)'),
    '1.00001',
  );
  await fireEvent.press(screen.getByText('RECORD MEASURED LOAD →'));
  expect(Alert.alert).toHaveBeenCalledWith(
    'Invalid measurement',
    expect.stringContaining('Rice (KG)'),
  );
  expect(evidenceRepository.saveEvidencePhoto).not.toHaveBeenCalled();
  expect(evidenceRepository.recordQuantity).not.toHaveBeenCalled();
});
it('restores immutable recorded item counts and note on a fresh screen mount', async () => {
  (evidenceRepository.getQuantitiesByTrip as jest.Mock).mockResolvedValue(
    createSuccess([
      {
        consignmentId: 'cargo',
        measuredQuantity: 100,
        packageCount: 5,
        syncStatus: 'confirmed',
        items: [
          { orderItemId: a, actualQuantity: 2.25 },
          { orderItemId: b, actualQuantity: 0 },
        ],
        varianceNote: 'Oil container missing',
      },
    ]),
  );
  await render(<QuantityScreen />);
  await waitFor(() =>
    expect(screen.getByLabelText('Actual Oil (LITRE)').props.value).toBe('0'),
  );
  expect(screen.getByLabelText('Discrepancy explanation').props.value).toBe(
    'Oil container missing',
  );
  expect(screen.getByLabelText('Discrepancy explanation').props.editable).toBe(
    false,
  );
});
it('shows authorization/read failure and retries without fabricated item counts', async () => {
  (mobileApi.get as jest.Mock).mockRejectedValueOnce(
    new Error('TRIP_ACCESS_DENIED'),
  );
  await render(<QuantityScreen />);
  await waitFor(() =>
    expect(screen.getByText('TRIP_ACCESS_DENIED')).toBeTruthy(),
  );
  expect(screen.queryByLabelText('Actual Rice (KG)')).toBeNull();
  await fireEvent.press(screen.getByText('Retry'));
  await waitFor(() =>
    expect(screen.getByLabelText('Actual Rice (KG)').props.value).toBe(''),
  );
});
it('reuses confirmed photo evidence while a pending measurement is retried without claiming it was already saved on the server', async () => {
  (evidenceRepository.recordQuantity as jest.Mock)
    .mockResolvedValueOnce(createSuccess({ syncStatus: 'local' }))
    .mockResolvedValue(createSuccess({ syncStatus: 'confirmed' }));
  await render(<QuantityScreen />);
  await enter();
  await fireEvent.press(screen.getByText('RECORD MEASURED LOAD →'));
  await confirmPickup();
  await waitFor(() =>
    expect(Alert.alert).toHaveBeenCalledWith(
      'Saved on this device',
      expect.any(String),
    ),
  );
  expect(screen.getByLabelText('Actual Oil (LITRE)').props.editable).toBe(true);
  expect(screen.getByText('PHOTO UPLOADED')).toBeTruthy();
  await fireEvent.press(screen.getByText('RECORD MEASURED LOAD →'));
  await confirmPickup();
  await waitFor(() =>
    expect(evidenceRepository.recordQuantity).toHaveBeenCalledTimes(2),
  );
  expect(evidenceRepository.saveEvidencePhoto).toHaveBeenCalledTimes(1);
});
it('discards a late manifest response after the driver account changes', async () => {
  let finish!: (value: unknown) => void;
  (mobileApi.get as jest.Mock)
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    )
    .mockResolvedValue(manifest);
  const view = await render(<QuantityScreen />);
  await waitFor(() => expect(mobileApi.get).toHaveBeenCalledTimes(1));
  mockDriverId = 'replacement-driver';
  await view.rerender(<QuantityScreen />);
  await waitFor(() =>
    expect(screen.getByLabelText('Actual Rice (KG)').props.value).toBe(''),
  );
  finish({
    ...manifest,
    consignments: [
      {
        ...manifest.consignments[0],
        items: [
          { ...manifest.consignments[0].items[0], label: 'Old account cargo' },
        ],
      },
    ],
  });
  await waitFor(() =>
    expect(screen.queryByLabelText('Actual Old account cargo (KG)')).toBeNull(),
  );
  expect(evidenceRepository.recordQuantity).not.toHaveBeenCalled();
});

async function confirmPickup() {
  const call = (Alert.alert as jest.Mock).mock.calls
    .filter(([title]) => title === 'Confirm pickup measurement')
    .pop();
  expect(call).toBeTruthy();
  await act(async () => {
    call[2][1].onPress();
  });
}

it('reproduces Rice 100 against 1000 ordered, reviews before writing, and sends exactly the reviewed 100', async () => {
  (mobileApi.get as jest.Mock).mockResolvedValue({
    ...manifest,
    consignments: [
      {
        ...manifest.consignments[0],
        items: [
          {
            ...manifest.consignments[0].items[0],
            orderedQuantity: '1000.0000',
          },
        ],
      },
    ],
  });
  (shipmentRepository.getShipmentById as jest.Mock).mockResolvedValue(
    createSuccess({
      cargoItems: [{ expectedQuantity: 1000, unit: 'KG', packageCount: 20 }],
      weightKg: 1020,
      packageCount: 20,
    }),
  );
  (evidenceRepository.recordQuantity as jest.Mock).mockResolvedValue(
    createSuccess({
      syncStatus: 'confirmed',
      reviewRequired: true,
      weightAssessment: {
        classification: 'EXACT',
        deltaKg: 0,
        deltaPercent: 0,
      },
    }),
  );
  await render(<QuantityScreen />);
  await screen.findByLabelText('Actual Rice (KG)');
  expect(
    screen.getByLabelText('Actual loaded cargo weight in kilograms'),
  ).toHaveProp('value', '');
  expect(screen.getByLabelText('Actual loaded package count')).toHaveProp(
    'value',
    '',
  );
  await fireEvent.changeText(screen.getByLabelText('Actual Rice (KG)'), '100');
  await fireEvent.changeText(
    screen.getByLabelText('Actual loaded cargo weight in kilograms'),
    '1020',
  );
  await fireEvent.changeText(
    screen.getByLabelText('Actual loaded package count'),
    '20',
  );
  await fireEvent.press(screen.getAllByText('GALLERY')[0]);
  await fireEvent.press(screen.getByText('RECORD MEASURED LOAD →'));
  expect(Alert.alert).toHaveBeenCalledWith(
    'Confirm pickup measurement',
    expect.stringContaining(
      'Rice: ordered 1,000 KG → loaded 100 KG (difference -900 KG)',
    ),
    expect.any(Array),
  );
  expect(evidenceRepository.recordQuantity).not.toHaveBeenCalled();
  expect(evidenceRepository.saveEvidencePhoto).not.toHaveBeenCalled();
  // A rerender/edit after review cannot change the reviewed payload silently.
  await fireEvent.changeText(screen.getByLabelText('Actual Rice (KG)'), '1000');
  await confirmPickup();
  await waitFor(() =>
    expect(evidenceRepository.recordQuantity).toHaveBeenCalledWith(
      expect.objectContaining({
        items: [{ orderItemId: a, actualQuantity: 100 }],
      }),
    ),
  );
  expect(screen.getByLabelText('Actual Rice (KG)')).toHaveProp('value', '100');
  expect(screen.getByText(/Recorded differences:/)).toHaveTextContent(
    /loaded 100 KG/,
  );
});
it('does not save a cancelled pickup confirmation', async () => {
  await render(<QuantityScreen />);
  await enter();
  await fireEvent.press(screen.getByText('RECORD MEASURED LOAD →'));
  const call = (Alert.alert as jest.Mock).mock.calls
    .filter(([title]) => title === 'Confirm pickup measurement')
    .pop();
  expect(call[2][0]).toMatchObject({ text: 'Back to edit', style: 'cancel' });
  expect(evidenceRepository.recordQuantity).not.toHaveBeenCalled();
  expect(evidenceRepository.saveEvidencePhoto).not.toHaveBeenCalled();
});

it('rechecks a saved profile-only pickup explicitly and clears review after current readback', async () => {
  let accepted = false;
  (mobileApi.post as jest.Mock).mockImplementation(async () => {
    accepted = true;
    return { eventId: 'saved-event', status: 'RECORDED', rechecked: true };
  });
  (evidenceRepository.getQuantitiesByTrip as jest.Mock).mockImplementation(
    async () =>
      createSuccess([
        {
          quantityRecordId: 'saved-event',
          consignmentId: 'cargo',
          syncStatus: 'confirmed',
          reviewRequired: !accepted,
          measuredQuantity: 100,
          packageCount: 5,
          weightAssessment: {
            classification: 'NO_BASELINE',
            baselineKind: 'PROFILE_ALLOWANCE',
            firstMeasurementAccepted: accepted,
          },
          items: [
            { orderItemId: a, actualQuantity: 100 },
            { orderItemId: b, actualQuantity: 1 },
          ],
        },
      ]),
  );
  await render(<QuantityScreen />);
  await fireEvent.press(await screen.findByText('RECHECK SAVED PICKUP'));
  await waitFor(() =>
    expect(screen.queryByText('RECHECK SAVED PICKUP')).toBeNull(),
  );
  expect(mobileApi.post).toHaveBeenCalledWith(
    '/api/v1/driver/trips/trip/load-events/saved-event/recheck',
    {},
  );
  expect(evidenceRepository.recordQuantity).not.toHaveBeenCalled();
});

it('keeps the saved review intact when reassessment is refused and never resubmits quantities', async () => {
  (mobileApi.post as jest.Mock).mockRejectedValue(
    new Error('Saved item quantities need Fleet review.'),
  );
  (evidenceRepository.getQuantitiesByTrip as jest.Mock).mockResolvedValue(
    createSuccess([
      {
        quantityRecordId: 'saved-event',
        consignmentId: 'cargo',
        syncStatus: 'confirmed',
        reviewRequired: true,
        measuredQuantity: 100,
        packageCount: 5,
        weightAssessment: {
          classification: 'NO_BASELINE',
          baselineKind: 'PROFILE_ALLOWANCE',
        },
        items: [
          { orderItemId: a, actualQuantity: 100 },
          { orderItemId: b, actualQuantity: 1 },
        ],
      },
    ]),
  );
  await render(<QuantityScreen />);
  expect(mobileApi.post).not.toHaveBeenCalled();
  await fireEvent.press(await screen.findByText('RECHECK SAVED PICKUP'));
  await waitFor(() =>
    expect(Alert.alert).toHaveBeenCalledWith(
      'Pickup reassessment unavailable',
      'Saved item quantities need Fleet review.',
    ),
  );
  expect(screen.getByText('RECHECK SAVED PICKUP')).toBeTruthy();
  expect(mobileApi.post).toHaveBeenCalledTimes(1);
  expect(evidenceRepository.recordQuantity).not.toHaveBeenCalled();
});

it('edits a saved pickup explicitly, retains its photo and posts an audited correction', async () => {
  (evidenceRepository.getQuantitiesByTrip as jest.Mock).mockResolvedValue(
    createSuccess([
      {
        quantityRecordId: 'saved-load',
        consignmentId: 'cargo',
        syncStatus: 'confirmed',
        reviewRequired: true,
        canCorrect: true,
        correctionRevision: 0,
        measuredQuantity: 100,
        packageCount: 5,
        evidenceId: 'original-slip',
        items: [
          { orderItemId: a, actualQuantity: 1 },
          { orderItemId: b, actualQuantity: 1 },
        ],
      },
    ]),
  );
  (evidenceRepository.recordQuantity as jest.Mock).mockResolvedValue(
    createSuccess({
      quantityRecordId: 'saved-load',
      syncStatus: 'confirmed',
      reviewRequired: false,
      canCorrect: true,
      correctionRevision: 1,
      evidenceId: 'original-slip',
    }),
  );
  await render(<QuantityScreen />);
  await screen.findByText('EDIT SAVED PICKUP');
  expect(screen.getByLabelText('Actual Rice (KG)').props.editable).toBe(false);
  await fireEvent.press(screen.getByText('EDIT SAVED PICKUP'));
  expect(screen.getByLabelText('Actual Rice (KG)').props.editable).toBe(true);
  expect(screen.getByText('Previously saved → Your correction')).toBeTruthy();
  expect(screen.getByLabelText('Pickup correction reason')).toHaveProp(
    'multiline',
    true,
  );
  await fireEvent.changeText(screen.getByLabelText('Actual Rice (KG)'), '2.5');
  expect(screen.getByText('Rice (KG): 1 → 2.5')).toBeTruthy();
  await fireEvent.changeText(
    screen.getByLabelText('Pickup correction reason'),
    'Correct accidental quantity entry',
  );
  await fireEvent.press(screen.getByText('SAVE PICKUP CORRECTION'));
  const prompt = (Alert.alert as jest.Mock).mock.calls.find(
    (c) => c[0] === 'Confirm pickup correction',
  );
  expect(prompt).toBeTruthy();
  await act(async () => {
    await prompt[2][1].onPress();
  });
  await waitFor(() =>
    expect(evidenceRepository.recordQuantity).toHaveBeenCalledWith(
      expect.objectContaining({
        evidenceId: 'original-slip',
        items: [
          { orderItemId: a, actualQuantity: 2.5 },
          { orderItemId: b, actualQuantity: 1 },
        ],
        correction: {
          eventId: 'saved-load',
          expectedRevision: 0,
          reason: 'Correct accidental quantity entry',
        },
      }),
    ),
  );
  expect(evidenceRepository.saveEvidencePhoto).not.toHaveBeenCalled();
  expect(Alert.alert).toHaveBeenCalledWith(
    'Pickup quantities saved',
    'No measurement review is required. Request departure after all pickup checks pass.',
  );
});
it('keeps a completed or no-longer-editable saved pickup read-only', async () => {
  (evidenceRepository.getQuantitiesByTrip as jest.Mock).mockResolvedValue(
    createSuccess([
      {
        quantityRecordId: 'saved-load',
        consignmentId: 'cargo',
        syncStatus: 'confirmed',
        canCorrect: false,
        measuredQuantity: 100,
        packageCount: 5,
        items: [
          { orderItemId: a, actualQuantity: 1 },
          { orderItemId: b, actualQuantity: 1 },
        ],
      },
    ]),
  );
  await render(<QuantityScreen />);
  await screen.findByLabelText('Actual Rice (KG)');
  expect(screen.queryByText('EDIT SAVED PICKUP')).toBeNull();
  expect(screen.getByLabelText('Actual Rice (KG)').props.editable).toBe(false);
});
async function enterMatchingPickup() {
  await screen.findByLabelText('Actual Rice (KG)');
  await fireEvent.changeText(screen.getByLabelText('Actual Rice (KG)'), '2.5');
  await fireEvent.changeText(screen.getByLabelText('Actual Oil (LITRE)'), '1');
  await fireEvent.changeText(
    screen.getByLabelText('Actual loaded cargo weight in kilograms'),
    '100',
  );
  await fireEvent.changeText(
    screen.getByLabelText('Actual loaded package count'),
    '5',
  );
  await fireEvent.press(screen.getAllByText('GALLERY')[0]);
}
it('shows clear accepted-measurement success and confirmed photo after a matching pickup', async () => {
  (evidenceRepository.recordQuantity as jest.Mock).mockResolvedValue(
    createSuccess({
      syncStatus: 'confirmed',
      reviewRequired: false,
      weightAssessment: { classification: 'EXACT', deltaKg: 0 },
    }),
  );
  await render(<QuantityScreen />);
  await enterMatchingPickup();
  expect(
    screen.getByText('LOCALLY RECORDED (PENDING SERVER SYNC)'),
  ).toBeTruthy();
  await fireEvent.press(screen.getByText('RECORD MEASURED LOAD →'));
  const confirmation = (Alert.alert as jest.Mock).mock.calls.find(
    ([title]) => title === 'Confirm pickup measurement',
  );
  expect(confirmation[1]).not.toContain('Fleet review');
  await confirmPickup();
  await waitFor(() =>
    expect(Alert.alert).toHaveBeenCalledWith(
      'Pickup quantities saved',
      'No measurement review is required. Request departure after all pickup checks pass.',
    ),
  );
  expect(screen.getByText('PHOTO UPLOADED')).toBeTruthy();
  expect(
    screen.queryByText('LOCALLY RECORDED (PENDING SERVER SYNC)'),
  ).toBeNull();
  expect(
    (Alert.alert as jest.Mock).mock.calls.some(([, body]) =>
      String(body).includes('A recorded measurement is not Fleet approval'),
    ),
  ).toBe(false);
});
it('still shows server-required review even when entered totals match', async () => {
  (evidenceRepository.recordQuantity as jest.Mock).mockResolvedValue(
    createSuccess({
      syncStatus: 'confirmed',
      reviewRequired: true,
      weightAssessment: { classification: 'EXACT', deltaKg: 0 },
    }),
  );
  await render(<QuantityScreen />);
  await enterMatchingPickup();
  await fireEvent.press(screen.getByText('RECORD MEASURED LOAD →'));
  await confirmPickup();
  await waitFor(() =>
    expect(Alert.alert).toHaveBeenCalledWith(
      'Load recorded · review pending',
      expect.stringContaining('The server requires Fleet review.'),
    ),
  );
  expect(
    (Alert.alert as jest.Mock).mock.calls.some(
      ([title]) => title === 'Pickup quantities saved',
    ),
  ).toBe(false);
});
it('does not claim upload or measurement success when photo upload fails', async () => {
  (evidenceRepository.saveEvidencePhoto as jest.Mock).mockResolvedValue({
    success: false,
    error: { message: 'Network upload failed' },
  });
  await render(<QuantityScreen />);
  await enterMatchingPickup();
  await fireEvent.press(screen.getByText('RECORD MEASURED LOAD →'));
  await confirmPickup();
  await waitFor(() =>
    expect(Alert.alert).toHaveBeenCalledWith(
      'Submission Error',
      'Network upload failed',
    ),
  );
  expect(screen.queryByText('PHOTO UPLOADED')).toBeNull();
  expect(
    screen.getByText('LOCALLY RECORDED (PENDING SERVER SYNC)'),
  ).toBeTruthy();
  expect(evidenceRepository.recordQuantity).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText('REFRESH RECORDED LOAD'));
  await screen.findByText('LOCALLY RECORDED (PENDING SERVER SYNC)');
  expect(screen.queryByText('PHOTO UPLOADED')).toBeNull();
});
it('restores each saved photo badge from its own confirmation state', async () => {
  (evidenceRepository.getQuantitiesByTrip as jest.Mock).mockResolvedValue(
    createSuccess([
      {
        consignmentId: 'cargo',
        syncStatus: 'confirmed',
        reviewRequired: false,
        measuredQuantity: 100,
        packageCount: 5,
        evidenceId: 'slip',
        items: [
          { orderItemId: a, actualQuantity: 2.5 },
          { orderItemId: b, actualQuantity: 1 },
        ],
      },
    ]),
  );
  (evidenceRepository.getEvidenceByTrip as jest.Mock).mockResolvedValue(
    createSuccess([
      {
        evidenceId: 'slip',
        type: 'weighbridge_slip',
        localUri: 'file:///old-slip.jpg',
        syncStatus: 'confirmed',
      },
      {
        evidenceId: 'bay',
        type: 'cargo_loaded',
        localUri: 'file:///bay.jpg',
        syncStatus: 'local',
      },
    ]),
  );
  await render(<QuantityScreen />);
  await screen.findByText('PHOTO UPLOADED');
  expect(screen.getAllByText('PHOTO UPLOADED')).toHaveLength(1);
  expect(
    screen.getAllByText('LOCALLY RECORDED (PENDING SERVER SYNC)'),
  ).toHaveLength(1);
});

it('separates purchased BAG quantities from outer packages and previews a typing correction before upload', async () => {
  (mobileApi.get as jest.Mock).mockResolvedValue({
    ...manifest,
    consignments: [
      {
        ...manifest.consignments[0],
        items: [
          {
            ...manifest.consignments[0].items[0],
            unitCode: 'BAG',
            orderedQuantity: '1000',
          },
        ],
      },
    ],
  });
  (shipmentRepository.getShipmentById as jest.Mock).mockResolvedValue(
    createSuccess({
      cargoItems: [{ expectedQuantity: 1000, unit: 'BAG', packageCount: 20 }],
      weightKg: 1020,
      packageCount: 20,
      cargoMeasurementSource: 'SELLER_PROFILE_CONFIRMED',
    }),
  );
  await render(<QuantityScreen />);
  await screen.findByLabelText('Actual Rice (BAG)');
  expect(screen.getByText('1. Actual scale weight')).toBeTruthy();
  expect(screen.getByText('2. Purchased item quantities')).toBeTruthy();
  expect(screen.getByText('3. Outer packages')).toBeTruthy();
  expect(screen.getByText('20 outer packages')).toBeTruthy();
  expect(screen.queryByText('20 BAGS')).toBeNull();
  await fireEvent.changeText(screen.getByLabelText('Actual Rice (BAG)'), '100');
  await fireEvent.changeText(
    screen.getByLabelText('Actual loaded cargo weight in kilograms'),
    '1020',
  );
  await fireEvent.changeText(
    screen.getByLabelText('Actual loaded package count'),
    '20',
  );
  expect(screen.getByText(/Rice: ordered 1,000 BAG/)).toHaveTextContent(
    /difference -900 BAG/,
  );
  await fireEvent.changeText(
    screen.getByLabelText('Actual Rice (BAG)'),
    '1000',
  );
  expect(screen.getByText(/Rice: ordered 1,000 BAG/)).toHaveTextContent(
    /difference 0 BAG/,
  );
  expect(screen.queryByText(/difference -900 BAG/)).toBeNull();
  expect(
    screen.getByText(
      'Item and package counts match their references. The server checks the remaining requirements.',
    ),
  ).toBeTruthy();
  expect(screen.queryByText('SCALE VARIANCE:')).toBeNull();
  expect(evidenceRepository.saveEvidencePhoto).not.toHaveBeenCalled();
  expect(evidenceRepository.recordQuantity).not.toHaveBeenCalled();
});

it('keeps upload failure and retained inputs visible after the alert is dismissed', async () => {
  (evidenceRepository.saveEvidencePhoto as jest.Mock).mockResolvedValue({
    success: false,
    error: { message: 'Network upload failed' },
  });
  await render(<QuantityScreen />);
  await enterMatchingPickup();
  await fireEvent.press(screen.getByText('RECORD MEASURED LOAD →'));
  await confirmPickup();
  expect(await screen.findByText('Photo upload failed')).toBeTruthy();
  expect(
    screen.getByText(
      'Your inputs are retained. Retry recording when connected.',
    ),
  ).toBeTruthy();
  expect(screen.getByLabelText('Actual Rice (KG)')).toHaveProp('value', '2.5');
  expect(screen.queryByText('PHOTO UPLOADED')).toBeNull();
  expect(evidenceRepository.recordQuantity).not.toHaveBeenCalled();
});

it('keeps optional gross/tare inputs behind an explicit disclosure without filling measurements', async () => {
  await render(<QuantityScreen />);
  await screen.findByLabelText('Actual Rice (KG)');
  expect(screen.queryByPlaceholderText('Gross kg (optional)')).toBeNull();
  await fireEvent.press(screen.getByText('Optional scale details'));
  expect(screen.getByPlaceholderText('Gross kg (optional)')).toHaveProp(
    'value',
    '',
  );
  expect(screen.getByPlaceholderText('Tare kg (optional)')).toHaveProp(
    'value',
    '',
  );
  expect(evidenceRepository.recordQuantity).not.toHaveBeenCalled();
});
