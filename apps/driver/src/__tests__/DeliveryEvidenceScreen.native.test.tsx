import {
  getPoolExecution,
  completePoolStop,
} from '@/src/services/api/poolExecution';
import { mobileApi } from '@/src/services/api/apiClient';
import React from 'react';
import { Alert } from 'react-native';
import {
  render,
  act,
  screen,
  waitFor,
  fireEvent,
} from '@testing-library/react-native';
import DeliveryEvidence from '../../app/(app)/trip/evidence';
import {
  tripRepository,
  shipmentRepository,
  evidenceRepository,
} from '@/src/repositories';
import { createSuccess, createError } from '@/src/models/common';
const mockReplace = jest.fn();
let mockParams: { tripId: string; consignmentId?: string } = {
  tripId: 'trip',
  consignmentId: 'consignment',
};
jest.mock('@/src/services/api/poolExecution', () => ({
  getPoolExecution: jest.fn(),
  completePoolStop: jest.fn(),
}));
jest.mock('expo-router', () => ({
  useFocusEffect: (effect: () => unknown) => {
    const React = jest.requireActual('react');
    React.useEffect(effect, [effect]);
  },
  useLocalSearchParams: () => mockParams,
  useRouter: () => ({ back: jest.fn(), push: jest.fn(), replace: mockReplace }),
}));
jest.mock('@/src/services/api/apiClient', () => ({
  mobileApi: { get: jest.fn() },
}));
jest.mock('expo-image-picker', () => ({}));
jest.mock(
  'lucide-react-native',
  () => new Proxy({}, { get: () => () => null }),
);
jest.mock('@/src/components/trip/ShipmentContactCard', () => ({
  TripContactCard: () => null,
}));
jest.mock('@/src/stores/useAuthStore', () => {
  const state = {
    driver: { driverId: 'driver', kycStatus: 'approved' },
    resolutionStatus: 'resolved',
  };
  const useAuthStore = (s: any) => s(state);
  useAuthStore.getState = () => state;
  return { useAuthStore };
});
jest.mock('@/src/repositories', () => ({
  tripRepository: {
    getTripById: jest.fn(),
    getTripChecklist: jest.fn(),
    saveTripChecklist: jest.fn(),
    updateTripStatus: jest.fn(),
  },
  shipmentRepository: { getShipmentById: jest.fn() },
  evidenceRepository: {
    getQuantitiesByTrip: jest.fn(),
    getEvidenceByTrip: jest.fn(),
    saveEvidencePhoto: jest.fn(),
    recordQuantity: jest.fn(),
    prepareDelivery: jest.fn(),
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
    ErrorState: Frame,
    Button: ({ title, onPress }: any) => (
      <TouchableOpacity onPress={onPress}>
        <Text>{title}</Text>
      </TouchableOpacity>
    ),
  };
});
const loaded = {
  quantityRecordId: 'load',
  tripId: 'trip',
  stage: 'pickup',
  itemId: 'consignment',
  consignmentId: 'consignment',
  measuredQuantity: 100,
  unit: 'KG',
  packageCount: 20,
  items: [
    {
      orderItemId: '550e8400-e29b-41d4-a716-446655440001',
      actualQuantity: 100,
    },
  ],
  syncStatus: 'confirmed',
};
beforeEach(() => {
  jest.clearAllMocks();
  mockParams = { tripId: 'trip', consignmentId: 'consignment' };
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  (mobileApi.get as jest.Mock).mockResolvedValue({
    tripId: 'trip',
    quantityPrecision: '0.0001',
    consignments: [
      {
        consignmentId: 'consignment',
        consignmentRef: 'CON-1',
        items: [
          {
            orderItemId: '550e8400-e29b-41d4-a716-446655440001',
            label: 'Cargo',
            unitCode: 'KG',
            orderedQuantity: '120',
            loadedQuantity: '100',
          },
        ],
      },
    ],
  });
  (tripRepository.getTripById as jest.Mock).mockResolvedValue(
    createSuccess({
      tripId: 'trip',
      driverId: 'driver',
      shipmentId: 'consignment',
      consignments: [{ id: 'consignment' }],
      status: 'at_delivery',
      origin: {},
      destination: {},
      milestones: [],
    }),
  );
  (shipmentRepository.getShipmentById as jest.Mock).mockResolvedValue(
    createSuccess({
      cargoItems: [{ expectedQuantity: 120, unit: 'KG', packageCount: 25 }],
      weightKg: 120,
      orderReference: 'ORD-1',
    }),
  );
  (tripRepository.getTripChecklist as jest.Mock).mockResolvedValue(
    createSuccess({ items: [] }),
  );
  (evidenceRepository.getEvidenceByTrip as jest.Mock).mockResolvedValue(
    createSuccess([]),
  );
  (evidenceRepository.getQuantitiesByTrip as jest.Mock).mockImplementation(
    async (_: string, stage: string) =>
      createSuccess(
        stage === 'pickup'
          ? [loaded]
          : [
              {
                ...loaded,
                stage: 'delivery',
                packageCount: 18,
                measuredQuantity: 99,
              },
            ],
      ),
  );
});
it('the actual delivery screen restores recorded package count instead of planned 25', async () => {
  await render(<DeliveryEvidence />);
  await waitFor(() =>
    expect(screen.getByLabelText('Delivered package count').props.value).toBe(
      '18',
    ),
  );
});
it('shows measurement read failure rather than rendering planned weight as loaded', async () => {
  (evidenceRepository.getQuantitiesByTrip as jest.Mock).mockResolvedValue(
    createError('OFFLINE', 'Reconnect'),
  );
  await render(<DeliveryEvidence />);
  await waitFor(() =>
    expect(
      screen.getByText(/Could not refresh loaded measurement: Reconnect/),
    ).toBeTruthy(),
  );
  expect(screen.queryByLabelText('Delivered package count')).toBeNull();
});

it('records mixed-unit UNLOAD counts and a discrepancy explanation, preserving zero and requiring review', async () => {
  const a = '550e8400-e29b-41d4-a716-446655440001',
    b = '550e8400-e29b-41d4-a716-446655440002';
  (mobileApi.get as jest.Mock).mockResolvedValue({
    tripId: 'trip',
    quantityPrecision: '0.0001',
    consignments: [
      {
        consignmentId: 'consignment',
        consignmentRef: 'CON-1',
        items: [
          {
            orderItemId: a,
            label: 'Rice',
            unitCode: 'KG',
            orderedQuantity: '2.5000',
            loadedQuantity: '2.2500',
          },
          {
            orderItemId: b,
            label: 'Oil',
            unitCode: 'LITRE',
            orderedQuantity: '1.0000',
            loadedQuantity: '0.7500',
          },
        ],
      },
    ],
  });
  (evidenceRepository.getQuantitiesByTrip as jest.Mock).mockImplementation(
    async (_: string, stage: string) =>
      createSuccess(
        stage === 'pickup'
          ? [
              {
                ...loaded,
                items: [
                  { orderItemId: a, actualQuantity: 2.25 },
                  { orderItemId: b, actualQuantity: 0.75 },
                ],
              },
            ]
          : [],
      ),
  );
  (evidenceRepository.getEvidenceByTrip as jest.Mock).mockResolvedValue(
    createSuccess([
      { type: 'cargo_delivered', localUri: 'file:///cargo.jpg' },
      { type: 'document_sign', localUri: 'file:///challan.jpg' },
    ]),
  );
  (evidenceRepository.saveEvidencePhoto as jest.Mock).mockImplementation(
    async (photo: any) =>
      createSuccess({
        ...photo,
        evidenceId: 'photo-' + photo.type,
        syncStatus: 'confirmed',
      }),
  );
  (evidenceRepository.recordQuantity as jest.Mock).mockResolvedValue(
    createSuccess({ syncStatus: 'confirmed', reviewRequired: true }),
  );
  await render(<DeliveryEvidence />);
  await waitFor(() =>
    expect(screen.getByLabelText('Actual Rice (KG)').props.value).toBe(''),
  );
  expect(screen.getByText('Loaded: 2.2500 KG')).toBeTruthy();
  await fireEvent.changeText(
    screen.getByLabelText('Actual Rice (KG)'),
    '2.125',
  );
  await fireEvent.changeText(screen.getByLabelText('Actual Oil (LITRE)'), '0');
  await fireEvent.changeText(
    screen.getByLabelText('Discrepancy explanation'),
    'Oil container missing on arrival',
  );
  await fireEvent.changeText(
    screen.getByLabelText('Actual unloaded cargo weight in kilograms'),
    '100',
  );
  await fireEvent.changeText(
    screen.getByLabelText('Delivered package count'),
    '20',
  );
  await fireEvent.press(
    screen.getByText('VALIDATE & PROCEED TO RECEIVER OTP →'),
  );
  await confirmDelivery();
  await waitFor(() =>
    expect(evidenceRepository.recordQuantity).toHaveBeenCalledWith(
      expect.objectContaining({
        stage: 'delivery',
        consignmentId: 'consignment',
        items: [
          { orderItemId: a, actualQuantity: 2.125 },
          { orderItemId: b, actualQuantity: 0 },
        ],
        varianceNote: 'Oil container missing on arrival',
      }),
    ),
  );
  expect(evidenceRepository.prepareDelivery).not.toHaveBeenCalled();
});
it('restores the immutable unloaded note and per-line actuals after restart', async () => {
  (evidenceRepository.getQuantitiesByTrip as jest.Mock).mockImplementation(
    async (_: string, stage: string) =>
      createSuccess(
        stage === 'pickup'
          ? [loaded]
          : [
              {
                ...loaded,
                stage: 'delivery',
                varianceNote: 'Seal broken on delivery',
                items: [
                  {
                    orderItemId: '550e8400-e29b-41d4-a716-446655440001',
                    actualQuantity: 0,
                  },
                ],
              },
            ],
      ),
  );
  await render(<DeliveryEvidence />);
  await waitFor(() =>
    expect(screen.getByLabelText('Actual Cargo (KG)').props.value).toBe('0'),
  );
  expect(screen.getByLabelText('Discrepancy explanation').props.value).toBe(
    'Seal broken on delivery',
  );
  expect(screen.getByLabelText('Actual Cargo (KG)').props.editable).toBe(false);
});
it('keeps already submitted delivery verification accessible without requesting an active-only manifest again', async () => {
  (tripRepository.getTripById as jest.Mock).mockResolvedValue(
    createSuccess({
      tripId: 'trip',
      shipmentId: 'consignment',
      consignments: [{ id: 'consignment' }],
      status: 'unloading',
      awaitingBuyerConfirmation: true,
    }),
  );
  await render(<DeliveryEvidence />);
  await waitFor(() =>
    expect(screen.getByText('CONTINUE TO RECEIVER OTP')).toBeTruthy(),
  );
  expect(mobileApi.get).not.toHaveBeenCalled();
});

it('uses a per-cargo pooled inspection even when an older link omits poolMode', async () => {
  (tripRepository.getTripById as jest.Mock).mockResolvedValue(
    createSuccess({
      tripId: 'trip',
      driverId: 'driver',
      shipmentId: 'other',
      status: 'in_transit',
      hasPooledRoute: true,
      milestones: [],
      origin: {},
      destination: {},
      consignments: [
        { id: 'other' },
        {
          id: 'consignment',
          origin: { city: 'Surat' },
          destination: { city: 'Vadodara' },
        },
      ],
    }),
  );
  (getPoolExecution as jest.Mock).mockResolvedValue({
    nextStop: { kind: 'DROP', dropConsignmentIds: ['consignment'] },
  });
  await render(<DeliveryEvidence />);
  await waitFor(() =>
    expect(tripRepository.getTripChecklist).toHaveBeenCalledWith(
      'trip',
      'delivery',
      'consignment',
    ),
  );
  expect(tripRepository.updateTripStatus).not.toHaveBeenCalled();
});
it('rejects an order outside the current pooled drop before loading its quantities', async () => {
  (tripRepository.getTripById as jest.Mock).mockResolvedValue(
    createSuccess({
      tripId: 'trip',
      shipmentId: 'other',
      hasPooledRoute: true,
      consignments: [{ id: 'other' }, { id: 'consignment' }],
    }),
  );
  (getPoolExecution as jest.Mock).mockResolvedValue({
    nextStop: { kind: 'DROP', dropConsignmentIds: ['other'] },
  });
  await render(<DeliveryEvidence />);
  await screen.findByText(
    'This order is not the current delivery stop. Open Current Pooled Stops to continue in route order.',
  );
  expect(evidenceRepository.getQuantitiesByTrip).not.toHaveBeenCalled();
});
it('explains missing delivery scope without referring to pickup load weight', async () => {
  mockParams = { tripId: 'trip' };
  (tripRepository.getTripById as jest.Mock).mockResolvedValue(
    createSuccess({
      tripId: 'trip',
      hasPooledRoute: true,
      consignments: [{ id: 'a' }, { id: 'b' }],
    }),
  );
  await render(<DeliveryEvidence />);
  await screen.findByText(
    'Select the exact delivery from Current Pooled Stops.',
  );
  expect(getPoolExecution).not.toHaveBeenCalled();
});

it('completes only the current pooled delivery with its own proof and returns to the route', async () => {
  (tripRepository.getTripById as jest.Mock).mockResolvedValue(
    createSuccess({
      tripId: 'trip',
      driverId: 'driver',
      shipmentId: 'other',
      status: 'in_transit',
      hasPooledRoute: true,
      milestones: [],
      origin: {},
      destination: {},
      consignments: [{ id: 'other' }, { id: 'consignment' }],
    }),
  );
  (getPoolExecution as jest.Mock).mockResolvedValue({
    tripVersion: 4,
    nextStop: {
      id: 'drop-current',
      kind: 'DROP',
      dropConsignmentIds: ['consignment'],
    },
  });
  (evidenceRepository.getEvidenceByTrip as jest.Mock).mockResolvedValue(
    createSuccess([
      {
        type: 'document_sign',
        consignmentId: 'other',
        localUri: 'file:///WRONG.jpg',
      },
      {
        type: 'cargo_delivered',
        consignmentId: 'consignment',
        localUri: 'file:///cargo.jpg',
      },
      {
        type: 'document_sign',
        consignmentId: 'consignment',
        localUri: 'file:///correct.jpg',
      },
    ]),
  );
  (evidenceRepository.saveEvidencePhoto as jest.Mock).mockImplementation(
    async (photo) =>
      createSuccess({
        ...photo,
        evidenceId: 'proof-' + photo.type,
        syncStatus: 'confirmed',
      }),
  );
  (evidenceRepository.recordQuantity as jest.Mock).mockResolvedValue(
    createSuccess({ syncStatus: 'confirmed' }),
  );
  (tripRepository.saveTripChecklist as jest.Mock).mockImplementation(
    async (c) => createSuccess(c),
  );
  (completePoolStop as jest.Mock).mockResolvedValue({});
  await render(<DeliveryEvidence />);
  await screen.findByText('VALIDATE & PROCEED TO RECEIVER OTP →');
  await fireEvent.press(
    screen.getByText('VALIDATE & PROCEED TO RECEIVER OTP →'),
  );
  await confirmDelivery();
  await waitFor(() =>
    expect(completePoolStop).toHaveBeenCalledWith(
      'trip',
      'drop-current',
      4,
      'proof-document_sign',
    ),
  );
  expect(evidenceRepository.saveEvidencePhoto).toHaveBeenCalledWith(
    expect.objectContaining({
      type: 'document_sign',
      consignmentId: 'consignment',
      localUri: 'file:///correct.jpg',
    }),
  );
  expect(evidenceRepository.prepareDelivery).not.toHaveBeenCalled();
  expect(tripRepository.updateTripStatus).not.toHaveBeenCalled();
  expect(mockReplace).toHaveBeenCalledWith({
    pathname: '/(app)/trip/pooled',
    params: { tripId: 'trip' },
  });
  expect(screen.getAllByText('UPLOADED · SERVER CONFIRMED')).toHaveLength(2);
});

async function confirmDelivery() {
  const call = (Alert.alert as jest.Mock).mock.calls
    .filter(([title]) => title === 'Confirm delivery measurement')
    .pop();
  expect(call).toBeTruthy();
  await act(async () => {
    call[2][1].onPress();
  });
}

it('does not copy loaded weight or packages into a new delivery measurement', async () => {
  (evidenceRepository.getQuantitiesByTrip as jest.Mock).mockImplementation(
    async (_: string, stage: string) =>
      createSuccess(stage === 'pickup' ? [loaded] : []),
  );
  await render(<DeliveryEvidence />);
  await screen.findByLabelText('Actual Cargo (KG)');
  expect(
    screen.getByLabelText('Actual unloaded cargo weight in kilograms'),
  ).toHaveProp('value', '');
  expect(screen.getByLabelText('Delivered package count')).toHaveProp(
    'value',
    '',
  );
  expect(screen.getByLabelText('Actual Cargo (KG)')).toHaveProp('value', '');
});
it('shows the stored item shortage after reload even when the server scale assessment is EXACT', async () => {
  (mobileApi.get as jest.Mock).mockResolvedValue({
    tripId: 'trip',
    quantityPrecision: '0.0001',
    consignments: [
      {
        consignmentId: 'consignment',
        consignmentRef: 'CON-1',
        items: [
          {
            orderItemId: '550e8400-e29b-41d4-a716-446655440001',
            label: 'Rice',
            unitCode: 'KG',
            orderedQuantity: '1000',
            loadedQuantity: '1000',
          },
        ],
      },
    ],
  });
  (evidenceRepository.getQuantitiesByTrip as jest.Mock).mockImplementation(
    async (_: string, stage: string) =>
      createSuccess([
        {
          ...loaded,
          stage,
          measuredQuantity: 1020,
          reviewRequired: stage === 'delivery',
          weightAssessment: {
            classification: 'EXACT',
            deltaKg: 0,
            deltaPercent: 0,
          },
          items: [
            {
              orderItemId: '550e8400-e29b-41d4-a716-446655440001',
              actualQuantity: stage === 'pickup' ? 1000 : 100,
            },
          ],
        },
      ]),
  );
  await render(<DeliveryEvidence />);
  await screen.findByText(/Rice: loaded 1,000 KG → delivered 100 KG/);
  expect(screen.getByLabelText('Actual Rice (KG)')).toHaveProp('value', '100');
  expect(screen.getByLabelText('Actual Rice (KG)')).toHaveProp(
    'editable',
    false,
  );
  expect(screen.queryByText(/Policy unconfigured/)).toBeNull();
  expect(screen.getByText('AWAITING FLEET MEASUREMENT REVIEW')).toBeTruthy();
  expect(screen.getByText('REFRESH MEASUREMENT REVIEW')).toBeTruthy();
  expect(evidenceRepository.recordQuantity).not.toHaveBeenCalled();
});

function correctionFixture() {
  const itemId = loaded.items[0].orderItemId;
  let corrected = false;
  (mobileApi.get as jest.Mock).mockResolvedValue({
    tripId: 'trip',
    quantityPrecision: '0.0001',
    consignments: [
      {
        consignmentId: 'consignment',
        items: [
          {
            orderItemId: itemId,
            label: 'Rice',
            unitCode: 'KG',
            orderedQuantity: '1000',
            loadedQuantity: '1000',
          },
        ],
      },
    ],
  });
  (evidenceRepository.getQuantitiesByTrip as jest.Mock).mockImplementation(
    async (_: string, stage: string) =>
      createSuccess([
        {
          ...loaded,
          quantityRecordId: stage === 'pickup' ? 'load' : 'unload',
          stage,
          measuredQuantity: 1020,
          packageCount: 20,
          evidenceId: 'saved-unloading-photo',
          correctionRevision: corrected ? 1 : 0,
          correctionReason: corrected
            ? 'Corrected a typing mistake'
            : undefined,
          reviewRequired: stage === 'delivery' && !corrected,
          items: [
            {
              orderItemId: itemId,
              actualQuantity: stage === 'pickup' || corrected ? 1000 : 100,
            },
          ],
        },
      ]),
  );
  (evidenceRepository.recordQuantity as jest.Mock).mockImplementation(
    async () => {
      corrected = true;
      return createSuccess({
        syncStatus: 'confirmed',
        reviewRequired: false,
        correctionRevision: 1,
      });
    },
  );
}
it('corrects saved Rice from 100 to 1000 with a reason and explicit old/new confirmation, without new photos', async () => {
  correctionFixture();
  await render(<DeliveryEvidence />);
  await screen.findByText('CORRECT SAVED DELIVERY MEASUREMENTS');
  expect(screen.getByLabelText('Actual Rice (KG)')).toHaveProp(
    'editable',
    false,
  );
  await fireEvent.press(
    screen.getByText('CORRECT SAVED DELIVERY MEASUREMENTS'),
  );
  expect(screen.getByLabelText('Actual Rice (KG)')).toHaveProp(
    'editable',
    true,
  );
  expect(screen.getByText('Previously saved → Your correction')).toBeTruthy();
  expect(screen.getByLabelText('Delivery correction reason')).toHaveProp(
    'multiline',
    true,
  );
  expect(screen.getAllByText('SAVE DELIVERY CORRECTION')).toHaveLength(1);
  await fireEvent.press(screen.getByText('SAVE DELIVERY CORRECTION'));
  expect(Alert.alert).toHaveBeenCalledWith(
    'Check correction',
    expect.stringMatching(/reason/),
  );
  expect(evidenceRepository.recordQuantity).not.toHaveBeenCalled();
  await fireEvent.changeText(screen.getByLabelText('Actual Rice (KG)'), '1000');
  await fireEvent.changeText(
    screen.getByLabelText('Delivery correction reason'),
    'Corrected a typing mistake',
  );
  expect(screen.getByText('Rice (KG): 100 → 1000')).toBeTruthy();
  expect(screen.getByText('Outer packages: 20 → 20')).toBeTruthy();
  await fireEvent.press(screen.getByText('SAVE DELIVERY CORRECTION'));
  const confirmation = (Alert.alert as jest.Mock).mock.calls.find(
    ([title]) => title === 'Confirm delivery correction',
  );
  expect(confirmation[1]).toContain('Rice: 100 KG');
  expect(confirmation[1]).toContain('delivered 1,000 KG');
  expect(evidenceRepository.recordQuantity).not.toHaveBeenCalled();
  await act(async () => {
    await confirmation[2][1].onPress();
  });
  expect(evidenceRepository.recordQuantity).toHaveBeenCalledTimes(1);
  expect(evidenceRepository.recordQuantity).toHaveBeenCalledWith(
    expect.objectContaining({
      evidenceId: 'saved-unloading-photo',
      measuredQuantity: 1020,
      packageCount: 20,
      correction: {
        eventId: 'unload',
        expectedRevision: 0,
        reason: 'Corrected a typing mistake',
      },
      items: [
        { orderItemId: loaded.items[0].orderItemId, actualQuantity: 1000 },
      ],
    }),
  );
  await waitFor(() =>
    expect(screen.getByLabelText('Actual Rice (KG)')).toHaveProp(
      'editable',
      false,
    ),
  );
  expect(screen.getByLabelText('Actual Rice (KG)')).toHaveProp('value', '1000');
  expect(screen.queryByText('AWAITING FLEET MEASUREMENT REVIEW')).toBeNull();
  expect(evidenceRepository.saveEvidencePhoto).not.toHaveBeenCalled();
});
it('cancels correction and restores the confirmed values without a write', async () => {
  correctionFixture();
  await render(<DeliveryEvidence />);
  await fireEvent.press(
    await screen.findByText('CORRECT SAVED DELIVERY MEASUREMENTS'),
  );
  await fireEvent.changeText(screen.getByLabelText('Actual Rice (KG)'), '1000');
  await fireEvent.press(screen.getByText('CANCEL CORRECTION'));
  await waitFor(() =>
    expect(screen.getByLabelText('Actual Rice (KG)')).toHaveProp(
      'editable',
      false,
    ),
  );
  expect(screen.getByLabelText('Actual Rice (KG)')).toHaveProp('value', '100');
  expect(evidenceRepository.recordQuantity).not.toHaveBeenCalled();
});
it('keeps the correction draft and shows a stale-write rejection without claiming success', async () => {
  correctionFixture();
  (evidenceRepository.recordQuantity as jest.Mock).mockResolvedValue(
    createError('MEASUREMENT_CHANGED', 'Refresh before correcting'),
  );
  await render(<DeliveryEvidence />);
  await fireEvent.press(
    await screen.findByText('CORRECT SAVED DELIVERY MEASUREMENTS'),
  );
  await fireEvent.changeText(screen.getByLabelText('Actual Rice (KG)'), '1000');
  await fireEvent.changeText(
    screen.getByLabelText('Delivery correction reason'),
    'Corrected a typing mistake',
  );
  await fireEvent.press(screen.getByText('SAVE DELIVERY CORRECTION'));
  const confirmation = (Alert.alert as jest.Mock).mock.calls.find(
    ([title]) => title === 'Confirm delivery correction',
  );
  await act(async () => {
    await confirmation[2][1].onPress();
  });
  expect(Alert.alert).toHaveBeenCalledWith(
    'Correction not saved',
    'Refresh before correcting',
  );
  expect(screen.getByLabelText('Actual Rice (KG)')).toHaveProp('value', '1000');
  expect(screen.getByLabelText('Actual Rice (KG)')).toHaveProp(
    'editable',
    true,
  );
});

it('reopening the verified earlier Buyer shows a handover summary instead of a new delivery form', async () => {
  (tripRepository.getTripById as jest.Mock).mockResolvedValue(
    createSuccess({
      tripId: 'trip',
      shipmentId: 'other',
      driverId: 'driver',
      status: 'in_transit',
      hasPooledRoute: true,
      origin: {},
      destination: { city: 'Final route gate' },
      consignments: [
        {
          id: 'consignment',
          status: 'DELIVERY_PENDING_CONFIRMATION',
          destination: { city: 'Vadodara' },
        },
        {
          id: 'other',
          status: 'IN_TRANSIT',
          destination: { city: 'Changodar' },
        },
      ],
    }),
  );
  (getPoolExecution as jest.Mock).mockResolvedValue({
    nextStop: { kind: 'DROP', dropConsignmentIds: ['other'] },
    consignments: [
      {
        id: 'consignment',
        status: 'DELIVERY_PENDING_CONFIRMATION',
        receiptVerifiedAt: '2026-12-12T18:18:00Z',
      },
    ],
  });
  await render(<DeliveryEvidence />);
  await screen.findByText('Handover verified');
  expect(tripRepository.getTripChecklist).not.toHaveBeenCalled();
  expect(evidenceRepository.recordQuantity).not.toHaveBeenCalled();
  expect(screen.queryByLabelText('Actual Rice (KG)')).toBeNull();
  await fireEvent.press(screen.getByText('CONTINUE TO POOLED STOPS'));
});

it('resumes a saved accepted unload without recording immutable quantities again', async () => {
  (evidenceRepository.getQuantitiesByTrip as jest.Mock).mockImplementation(
    async (_: string, stage: string) =>
      createSuccess(
        stage === 'pickup'
          ? [loaded]
          : [{ ...loaded, stage: 'delivery', reviewRequired: false }],
      ),
  );
  (evidenceRepository.getEvidenceByTrip as jest.Mock).mockResolvedValue(
    createSuccess([
      {
        type: 'cargo_delivered',
        consignmentId: 'consignment',
        localUri: 'file:///cargo.jpg',
        evidenceId: 'cargo-proof',
        syncStatus: 'confirmed',
      },
      {
        type: 'document_sign',
        consignmentId: 'consignment',
        localUri: 'file:///signed.jpg',
        evidenceId: 'signed-proof',
        syncStatus: 'confirmed',
      },
    ]),
  );
  (evidenceRepository.saveEvidencePhoto as jest.Mock).mockImplementation(
    async (photo) =>
      createSuccess({
        ...photo,
        evidenceId: photo.type,
        syncStatus: 'confirmed',
      }),
  );
  (tripRepository.saveTripChecklist as jest.Mock).mockImplementation(
    async (checklist) => createSuccess(checklist),
  );
  (evidenceRepository.prepareDelivery as jest.Mock).mockResolvedValue(
    createSuccess({}),
  );
  await render(<DeliveryEvidence />);
  await screen.findByText(
    'Quantities saved. Continue with the remaining delivery checks; do not record them again.',
  );
  expect(
    screen.getByText('Required photos attached: 2/2 · Server confirmed: 2/2'),
  ).toBeTruthy();
  expect(screen.queryByText('RETAKE')).toBeNull();
  await fireEvent.press(
    screen.getByText('VALIDATE & PROCEED TO RECEIVER OTP →'),
  );
  await confirmDelivery();
  expect(evidenceRepository.recordQuantity).not.toHaveBeenCalled();
  expect(evidenceRepository.prepareDelivery).toHaveBeenCalledTimes(1);
});

it('does not display the final pooled Buyer gate for a selected cargo with no booked destination', async () => {
  (tripRepository.getTripById as jest.Mock).mockResolvedValue(
    createSuccess({
      tripId: 'trip',
      driverId: 'driver',
      shipmentId: 'other',
      status: 'in_transit',
      hasPooledRoute: true,
      milestones: [],
      origin: {},
      destination: {
        name: 'Wrong final Buyer',
        addressLine: 'Wrong Changodar Gate',
      },
      consignments: [{ id: 'other' }, { id: 'consignment' }],
    }),
  );
  (getPoolExecution as jest.Mock).mockResolvedValue({
    tripVersion: 1,
    nextStop: { id: 'drop', kind: 'DROP', dropConsignmentIds: ['consignment'] },
  });
  await render(<DeliveryEvidence />);
  await screen.findByText('Prepare this Buyer delivery');
  expect(screen.queryByText('Wrong final Buyer')).toBeNull();
  expect(screen.queryByText('Wrong Changodar Gate')).toBeNull();
  expect(screen.getAllByText('Address unavailable').length).toBeGreaterThan(0);
  expect(evidenceRepository.recordQuantity).not.toHaveBeenCalled();
});
