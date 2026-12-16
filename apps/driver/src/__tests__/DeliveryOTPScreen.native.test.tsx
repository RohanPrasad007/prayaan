import React from 'react';
import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
  act,
} from '@testing-library/react-native';
import DeliveryOTP from '../../app/(app)/trip/delivery-otp';
import {
  tripRepository,
  shipmentRepository,
  evidenceRepository,
} from '@/src/repositories';
const mockReplace = jest.fn();
const mockPush = jest.fn();
const mockRouter = { replace: mockReplace, back: jest.fn(), push: mockPush };
let mockParams: { tripId: string; consignmentId?: string } = {
  tripId: 'trip',
  consignmentId: 'b',
};
let mockCurrent = true;
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockParams,
  useRouter: () => mockRouter,
  useFocusEffect: (effect: () => unknown) => {
    const React = jest.requireActual('react');
    React.useEffect(effect, [effect]);
  },
}));
jest.mock('@/src/hooks/useMeasurementSession', () => ({
  useMeasurementSession: () => ({
    assertCurrent: mockAssert,
    isCurrent: mockIsCurrent,
  }),
}));
const mockAssert = () => {
  if (!mockCurrent) throw new Error('Account changed');
};
const mockIsCurrent = () => mockCurrent;
jest.mock('@/src/stores/useAuthStore', () => ({
  useAuthStore: (select: any) =>
    select({
      driver: { driverId: 'driver', kycStatus: 'approved' },
      resolutionStatus: 'resolved',
    }),
}));
jest.mock('@/src/repositories', () => ({
  tripRepository: { getTripById: jest.fn(), recordMilestone: jest.fn() },
  shipmentRepository: { getShipmentById: jest.fn() },
  evidenceRepository: {
    getEvidenceByTrip: jest.fn(),
    submitDeliveryVerification: jest.fn(),
  },
}));
jest.mock(
  'lucide-react-native',
  () => new Proxy({}, { get: () => () => null }),
);
jest.mock('@/src/components', () => {
  const { View, Text, TextInput, Pressable } =
    jest.requireActual('react-native');
  return {
    ScreenWrapper: ({ children, header }: any) => (
      <View>
        {header}
        {children}
      </View>
    ),
    Header: ({ title }: any) => <Text>{title}</Text>,
    Card: ({ children }: any) => <View>{children}</View>,
    Badge: ({ label }: any) => <Text>{label}</Text>,
    LoadingIndicator: ({ label }: any) => <Text>{label}</Text>,
    ErrorState: ({ message }: any) => <Text>{message}</Text>,
    Button: ({ title, onPress, disabled }: any) => (
      <Pressable onPress={onPress} disabled={disabled}>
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
const trip = {
  tripId: 'trip',
  shipmentId: 'a',
  driverId: 'driver',
  status: 'unloading',
  milestones: [],
  origin: { city: 'Start' },
  destination: { city: 'Final route destination' },
  consignments: [
    {
      id: 'a',
      status: 'IN_TRANSIT',
      destination: { city: 'Buyer A gate', contactName: 'Buyer A' },
    },
    {
      id: 'b',
      status: 'DELIVERY_PENDING_CONFIRMATION',
      destination: { city: 'Buyer B gate', contactName: 'Buyer B' },
    },
  ],
};
beforeEach(() => {
  jest.clearAllMocks();
  mockCurrent = true;
  mockParams = { tripId: 'trip', consignmentId: 'b' };
  (tripRepository.getTripById as jest.Mock).mockResolvedValue({
    success: true,
    data: trip,
  });
  (shipmentRepository.getShipmentById as jest.Mock).mockResolvedValue({
    success: true,
    data: { shipmentId: 'b', publicRef: 'ORDER-B' },
  });
  (evidenceRepository.getEvidenceByTrip as jest.Mock).mockResolvedValue({
    success: true,
    data: [
      { evidenceId: 'proof-a', consignmentId: 'a', syncStatus: 'confirmed' },
      { evidenceId: 'proof-b', consignmentId: 'b', syncStatus: 'confirmed' },
    ],
  });
  (
    evidenceRepository.submitDeliveryVerification as jest.Mock
  ).mockResolvedValue({ success: true, data: { deliveryComplete: true } });
});
it('verifies the selected Buyer with only that consignment proof and then shows handover status', async () => {
  await render(<DeliveryOTP />);
  await screen.findByText('Buyer B');
  expect(screen.queryByText('Buyer A')).toBeNull();
  expect(shipmentRepository.getShipmentById).toHaveBeenCalledWith('b');
  await fireEvent.changeText(screen.getByLabelText('Receiver code'), '123456');
  await fireEvent.press(screen.getByText('VERIFY RECEIVER OTP →'));
  await screen.findByText('Delivery complete');
  expect(evidenceRepository.submitDeliveryVerification).toHaveBeenCalledWith(
    'trip',
    'otp',
    '123456',
    ['proof-b'],
    'b',
  );
  expect(screen.queryByLabelText('Receiver code')).toBeNull();
  expect(tripRepository.recordMilestone).not.toHaveBeenCalled();
});
it('rejects a multi-cargo link without a consignment instead of opening the first Buyer', async () => {
  mockParams = { tripId: 'trip' };
  await render(<DeliveryOTP />);
  await screen.findByText(/Select the exact delivery/);
  expect(shipmentRepository.getShipmentById).not.toHaveBeenCalled();
});
it('redirects legacy pooled OTP links to the saved per-Buyer route flow', async () => {
  (tripRepository.getTripById as jest.Mock).mockResolvedValue({
    success: true,
    data: { ...trip, hasPooledRoute: true },
  });
  await render(<DeliveryOTP />);
  await waitFor(() =>
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/(app)/trip/pooled',
      params: { tripId: 'trip' },
    }),
  );
  expect(screen.queryByLabelText('Receiver code')).toBeNull();
});
it('restores server-verified handover after reopening without another PIN', async () => {
  const data = {
    ...trip,
    consignments: [
      {
        ...trip.consignments[1],
        delivery_receipt_verified_at: '2026-12-12T18:00:00Z',
      },
    ],
  };
  (tripRepository.getTripById as jest.Mock).mockResolvedValue({
    success: true,
    data,
  });
  await render(<DeliveryOTP />);
  await screen.findByText('Handover verified');
  expect(screen.queryByLabelText('Receiver code')).toBeNull();
  expect(evidenceRepository.submitDeliveryVerification).not.toHaveBeenCalled();
  await cleanup();
  await render(<DeliveryOTP />);
  await screen.findByText('Handover verified');
  expect(evidenceRepository.submitDeliveryVerification).not.toHaveBeenCalled();
});
it('rechecks the exact delivery before posting and does not repeat a verified PIN', async () => {
  await render(<DeliveryOTP />);
  await screen.findByLabelText('Receiver code');
  (tripRepository.getTripById as jest.Mock).mockResolvedValue({
    success: true,
    data: {
      ...trip,
      consignments: [
        {
          ...trip.consignments[1],
          delivery_receipt_verified_at: '2026-12-12T18:00:00Z',
        },
      ],
    },
  });
  await fireEvent.changeText(screen.getByLabelText('Receiver code'), '123456');
  await fireEvent.press(screen.getByText('VERIFY RECEIVER OTP →'));
  await screen.findByText('Handover verified');
  expect(evidenceRepository.submitDeliveryVerification).not.toHaveBeenCalled();
});

it('does not show a delayed old Driver delivery after the session changes', async () => {
  let finish!: (value: any) => void;
  (tripRepository.getTripById as jest.Mock).mockReturnValue(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  await render(<DeliveryOTP />);
  await waitFor(() => expect(tripRepository.getTripById).toHaveBeenCalled());
  mockCurrent = false;
  await act(async () => {
    finish({ success: true, data: trip });
  });
  expect(shipmentRepository.getShipmentById).not.toHaveBeenCalled();
  expect(screen.queryByText('Buyer B')).toBeNull();
  expect(evidenceRepository.submitDeliveryVerification).not.toHaveBeenCalled();
});

it('distinguishes proof recovery and opens only the selected delivery evidence', async () => {
  (
    evidenceRepository.submitDeliveryVerification as jest.Mock
  ).mockResolvedValue({
    success: false,
    error: {
      code: 'DELIVERY_PROOF_MISMATCH',
      message: 'Use the signed proof prepared for this exact delivery.',
    },
  });
  await render(<DeliveryOTP />);
  await fireEvent.changeText(
    await screen.findByLabelText('Receiver code'),
    '123456',
  );
  await fireEvent.press(screen.getByText('VERIFY RECEIVER OTP →'));
  await screen.findByText(
    'Check this delivery’s saved proof before retrying the PIN.',
  );
  await fireEvent.press(screen.getByText('VIEW DELIVERY EVIDENCE SUMMARY'));
  expect(mockPush).toHaveBeenCalledWith({
    pathname: '/(app)/trip/evidence',
    params: { tripId: 'trip', consignmentId: 'b' },
  });
  expect(evidenceRepository.submitDeliveryVerification).toHaveBeenCalledTimes(
    1,
  );
});

it('checks a lost-response receipt without resubmitting the PIN', async () => {
  (
    evidenceRepository.submitDeliveryVerification as jest.Mock
  ).mockRejectedValue(new Error('Network response lost'));
  await render(<DeliveryOTP />);
  await fireEvent.changeText(
    await screen.findByLabelText('Receiver code'),
    '123456',
  );
  await fireEvent.press(screen.getByText('VERIFY RECEIVER OTP →'));
  await screen.findByText(
    'The outcome may be unconfirmed. Refresh this delivery’s status before retrying.',
  );
  (tripRepository.getTripById as jest.Mock).mockResolvedValue({
    success: true,
    data: {
      ...trip,
      consignments: [{ ...trip.consignments[1], status: 'DELIVERED' }],
    },
  });
  await fireEvent.press(screen.getByText('Check delivery status'));
  await screen.findByText('Delivery complete');
  expect(screen.queryByLabelText('Receiver code')).toBeNull();
  expect(evidenceRepository.submitDeliveryVerification).toHaveBeenCalledTimes(
    1,
  );
});

it('keeps invalid-code recovery specific to this Buyer and does not claim success', async () => {
  (
    evidenceRepository.submitDeliveryVerification as jest.Mock
  ).mockResolvedValue({
    success: false,
    error: {
      code: 'INVALID_DELIVERY_CODE',
      message: 'Invalid or expired delivery PIN.',
    },
  });
  await render(<DeliveryOTP />);
  await fireEvent.changeText(
    await screen.findByLabelText('Receiver code'),
    '123456',
  );
  await fireEvent.press(screen.getByText('VERIFY RECEIVER OTP →'));
  await screen.findByText(
    'Ask this Buyer for the current PIN for this exact delivery. Check all six digits.',
  );
  expect(screen.queryByText('Delivery complete')).toBeNull();
});
