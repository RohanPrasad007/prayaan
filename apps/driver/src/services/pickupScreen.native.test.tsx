import {
  act as languageAct,
  render,
  screen,
  fireEvent,
  waitFor,
} from '@testing-library/react-native';
import { useDriverLanguage as languageStore } from '@/src/i18n/driverLanguage';
import React from 'react';
import { Alert } from 'react-native';

import PickupArrivalScreen from '../../app/(app)/trip/pickup';
import { getPickupReadiness, recordPickupArrival } from './api/pickupReadiness';
const mockReplace = jest.fn(),
  mockVerify = jest.fn();
let mockTripStatus = 'assigned';
let mockCargo: any[] = [{ id: 'cargo' }];
let mockDriver = { driverId: 'driver', kycStatus: 'approved' };
jest.mock(
  'lucide-react-native',
  () => new Proxy({}, { get: () => () => null }),
);
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ tripId: 'trip', consignmentId: 'cargo' }),
  useRouter: () => ({ replace: mockReplace, push: jest.fn(), back: jest.fn() }),
  useFocusEffect: (effect: () => unknown) => {
    const React = require('react');
    React.useEffect(effect, [effect]);
  },
}));
jest.mock('@/src/stores/useAuthStore', () => ({
  useAuthStore: (select: any) =>
    select({
      driver: mockDriver,
      resolutionStatus: 'resolved',
    }),
}));
jest.mock('@/src/services/api/pickupReadiness', () => ({
  getPickupReadiness: jest.fn(),
  recordPickupArrival: jest.fn(),
}));
jest.mock('@/src/services/loadExplicitTrip', () => ({
  loadExplicitTrip: async () => ({
    tripId: 'trip',
    shipmentId: 'cargo',
    driverId: 'driver',
    status: mockTripStatus,
    origin: { city: 'Mumbai' },
    destination: { city: 'Pune' },
    milestones: [],
    consignments: mockCargo,
  }),
}));
jest.mock('@/src/repositories', () => ({
  tripRepository: {},
  evidenceRepository: {
    submitPickupVerification: (...args: any[]) => mockVerify(...args),
  },
}));
jest.mock('@/src/components/trip/ShipmentContactCard', () => ({
  ShipmentContactCard: () => null,
}));
jest.mock('@/src/components/trip/TripGuidance', () => ({
  TripGuidance: () => null,
}));
jest.mock('@/src/components', () => {
  const { View, Text, TextInput, Pressable } = require('react-native');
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
    TextInput,
    OTPInput: ({ value, onChange, error }: any) => (
      <View>
        <TextInput
          accessibilityLabel="Seller code"
          value={value}
          onChangeText={onChange}
        />
        <Text>{error}</Text>
      </View>
    ),
    Button: ({ title, onPress, disabled }: any) => (
      <Pressable
        accessibilityLabel={title}
        disabled={disabled}
        onPress={() => {
          void onPress?.();
        }}
      >
        <Text>{title}</Text>
      </Pressable>
    ),
  };
});
const readiness = {
  tripId: 'trip',
  canRecordArrival: true,
  canDepart: false,
  consignments: [
    {
      consignmentId: 'cargo',
      cargoReady: true,
      codeVerified: false,
      canVerifyCode: true,
      canLoad: false,
      blockers: [],
    },
  ],
};
beforeEach(() => {
  jest.clearAllMocks();
  mockTripStatus = 'assigned';
  mockCargo = [{ id: 'cargo' }];
  mockDriver = { driverId: 'driver', kycStatus: 'approved' };
  (getPickupReadiness as jest.Mock).mockResolvedValue(readiness);
  mockVerify.mockResolvedValue({ success: true, data: {} });
});
it.each(['vt', 'vt', 'prayaan'])(
  'accepts an issued %s QR as cargo identity only, retaining the seller-code gate',
  async (prefix) => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    try {
      await render(<PickupArrivalScreen />);
      await screen.findByLabelText('Seller code');
      await fireEvent.press(screen.getByText('IDENTIFY CARGO'));
      await fireEvent.changeText(
        screen.getByPlaceholderText('Scan or enter a consignment code'),
        `${prefix}:consignment:cargo`,
      );
      await fireEvent.press(screen.getByLabelText('IDENTIFY CONSIGNMENT QR →'));
      expect(alert).toHaveBeenCalledWith(
        'Consignment Matched',
        expect.stringContaining('QR does not authorize pickup'),
      );
      expect(screen.getByLabelText('Seller code')).toBeTruthy();
      expect(mockVerify).not.toHaveBeenCalled();
      expect(recordPickupArrival).not.toHaveBeenCalled();
      expect(mockReplace).not.toHaveBeenCalled();
    } finally {
      alert.mockRestore();
    }
  },
);
it('verifies the selected cargo and advances to its inspection without requiring optional check-in', async () => {
  await render(<PickupArrivalScreen />);
  await screen.findByLabelText('Seller code');
  await fireEvent.changeText(screen.getByLabelText('Seller code'), '123456');
  await fireEvent.press(
    screen.getByLabelText('VERIFY SELLER CODE & CONTINUE →'),
  );
  await waitFor(() =>
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/(app)/trip/checklist',
      params: { tripId: 'trip', consignmentId: 'cargo' },
    }),
  );
  expect(mockVerify).toHaveBeenCalledWith('trip', '123456', 'cargo');
  expect(recordPickupArrival).not.toHaveBeenCalled();
});
it('keeps a failed verification visible without navigating', async () => {
  mockVerify.mockResolvedValue({
    success: false,
    error: { message: 'Incorrect seller code' },
  });
  await render(<PickupArrivalScreen />);
  await screen.findByLabelText('Seller code');
  await fireEvent.changeText(screen.getByLabelText('Seller code'), '123456');
  await fireEvent.press(
    screen.getByLabelText('VERIFY SELLER CODE & CONTINUE →'),
  );
  await screen.findByText('Incorrect seller code');
  expect(mockReplace).not.toHaveBeenCalled();
});
it('offers continuation for an already verified code instead of another OTP submission', async () => {
  (getPickupReadiness as jest.Mock).mockResolvedValue({
    ...readiness,
    consignments: [
      {
        ...readiness.consignments[0],
        codeVerified: true,
        canVerifyCode: false,
      },
    ],
  });
  await render(<PickupArrivalScreen />);
  await fireEvent.press(
    await screen.findByLabelText('CONTINUE TO PRE-LOAD INSPECTION →'),
  );
  expect(screen.queryByLabelText('Seller code')).toBeNull();
  expect(mockVerify).not.toHaveBeenCalled();
  expect(mockReplace).toHaveBeenCalledWith({
    pathname: '/(app)/trip/checklist',
    params: { tripId: 'trip', consignmentId: 'cargo' },
  });
});
it('records optional arrival without advancing or verifying custody', async () => {
  (recordPickupArrival as jest.Mock).mockResolvedValue({
    capturedAt: new Date().toISOString(),
    syncStatus: 'confirmed',
  });
  await render(<PickupArrivalScreen />);
  await fireEvent.press(
    await screen.findByLabelText('RECORD ARRIVAL / WAITING (OPTIONAL)'),
  );
  await screen.findByText('Physical arrival confirmed by server');
  expect(recordPickupArrival).toHaveBeenCalledWith('trip', 'cargo');
  expect(mockVerify).not.toHaveBeenCalled();
  expect(mockReplace).not.toHaveBeenCalled();
});

it('loads pickup readiness for another pickup on an in-transit pooled trip', async () => {
  mockTripStatus = 'in_transit';
  await render(<PickupArrivalScreen />);
  await waitFor(() => expect(getPickupReadiness).toHaveBeenCalledWith('trip'));
  await fireEvent.changeText(
    await screen.findByLabelText('Seller code'),
    '123456',
  );
  await fireEvent.press(
    screen.getByLabelText('VERIFY SELLER CODE & CONTINUE →'),
  );
  await waitFor(() =>
    expect(mockVerify).toHaveBeenCalledWith('trip', '123456', 'cargo'),
  );
});
it('verifies a newly issued seller code even when the open screen still has the no-code snapshot', async () => {
  (getPickupReadiness as jest.Mock).mockResolvedValue({
    ...readiness,
    consignments: [
      {
        ...readiness.consignments[0],
        canVerifyCode: false,
        blockers: [
          {
            code: 'PICKUP_CODE_REQUIRED',
            responsibleRole: 'SELLER',
            action: 'Ask the seller to issue a new pickup code',
          },
        ],
      },
    ],
  });
  mockVerify.mockResolvedValue({
    success: false,
    error: { message: 'No code issued yet' },
  });
  await render(<PickupArrivalScreen />);
  await screen.findByLabelText('Seller code');
  // The seller issues a code after this screen has fetched its snapshot.
  mockVerify.mockResolvedValue({ success: true, data: {} });
  await fireEvent.changeText(screen.getByLabelText('Seller code'), '123456');
  await fireEvent.press(
    screen.getByLabelText('VERIFY SELLER CODE & CONTINUE →'),
  );
  await waitFor(() =>
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/(app)/trip/checklist',
      params: { tripId: 'trip', consignmentId: 'cargo' },
    }),
  );
  expect(mockVerify).toHaveBeenCalledWith('trip', '123456', 'cargo');
  expect(getPickupReadiness).toHaveBeenCalledTimes(1);
  expect(
    screen.queryByText(/Ask the seller to issue a new pickup code/),
  ).toBeNull();
});
it.each([
  'Invalid or expired pickup code',
  'Accept freight before pickup',
  'Consignment is not assigned for pickup',
])(
  'shows the current server rejection without advancing: %s',
  async (message) => {
    mockVerify.mockResolvedValue({ success: false, error: { message } });
    await render(<PickupArrivalScreen />);
    await screen.findByLabelText('Seller code');
    await fireEvent.changeText(screen.getByLabelText('Seller code'), '123456');
    await fireEvent.press(
      screen.getByLabelText('VERIFY SELLER CODE & CONTINUE →'),
    );
    await screen.findByText(message);
    expect(mockVerify).toHaveBeenCalledWith('trip', '123456', 'cargo');
    expect(mockReplace).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Seller code').props.value).toBe('123456');
  },
);
it('lets the server verify the code when the readiness snapshot could not be fetched', async () => {
  (getPickupReadiness as jest.Mock).mockRejectedValue(
    new Error('Readiness unavailable'),
  );
  await render(<PickupArrivalScreen />);
  await fireEvent.changeText(
    await screen.findByLabelText('Seller code'),
    '123456',
  );
  await fireEvent.press(
    screen.getByLabelText('VERIFY SELLER CODE & CONTINUE →'),
  );
  await waitFor(() => expect(mockReplace).toHaveBeenCalled());
  expect(mockVerify).toHaveBeenCalledWith('trip', '123456', 'cargo');
});
it.each(['', '12345', '1234567', 'abcdef'])(
  'does not submit an incomplete or nonnumeric code: %s',
  async (code) => {
    await render(<PickupArrivalScreen />);
    await fireEvent.changeText(
      await screen.findByLabelText('Seller code'),
      code,
    );
    await fireEvent.press(
      screen.getByLabelText('VERIFY SELLER CODE & CONTINUE →'),
    );
    expect(mockVerify).not.toHaveBeenCalled();
  },
);
it.each([
  { driverId: 'other-driver', kycStatus: 'approved' },
  { driverId: 'driver', kycStatus: 'pending' },
])('retains driver and KYC access restrictions: %j', async (driver) => {
  mockDriver = driver;
  await render(<PickupArrivalScreen />);
  await fireEvent.changeText(
    await screen.findByLabelText('Seller code'),
    '123456',
  );
  await fireEvent.press(
    screen.getByLabelText('VERIFY SELLER CODE & CONTINUE →'),
  );
  expect(mockVerify).not.toHaveBeenCalled();
  expect(mockReplace).not.toHaveBeenCalled();
});
it('shows transport failures beside the code and allows another attempt', async () => {
  mockVerify.mockRejectedValueOnce(new Error('Network unavailable'));
  await render(<PickupArrivalScreen />);
  await fireEvent.changeText(
    await screen.findByLabelText('Seller code'),
    '123456',
  );
  await fireEvent.press(
    screen.getByLabelText('VERIFY SELLER CODE & CONTINUE →'),
  );
  await screen.findByText('Network unavailable');
  expect(mockReplace).not.toHaveBeenCalled();
  await fireEvent.press(
    screen.getByLabelText('VERIFY SELLER CODE & CONTINUE →'),
  );
  await waitFor(() => expect(mockReplace).toHaveBeenCalled());
});
it('prevents another submission while the current verification is pending', async () => {
  let finish!: (result: unknown) => void;
  mockVerify.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  await render(<PickupArrivalScreen />);
  await fireEvent.changeText(
    await screen.findByLabelText('Seller code'),
    '123456',
  );
  await fireEvent.press(
    screen.getByLabelText('VERIFY SELLER CODE & CONTINUE →'),
  );
  await fireEvent.press(
    screen.getByLabelText('VERIFY SELLER CODE & CONTINUE →'),
  );
  expect(mockVerify).toHaveBeenCalledTimes(1);
  finish({ success: true, data: {} });
  await waitFor(() => expect(mockReplace).toHaveBeenCalledTimes(1));
});

it('keeps the same authorized pickup request and route while rendering Hindi guidance', async () => {
  await languageAct(() =>
    languageStore.setState({ language: 'hi', hydrated: true }),
  );
  try {
    await render(<PickupArrivalScreen />);
    await screen.findByText('पिकअप पर आगमन');
    await fireEvent.changeText(
      await screen.findByLabelText('Seller code'),
      '123456',
    );
    await fireEvent.press(
      screen.getByLabelText('विक्रेता का कोड जाँचकर जारी रखें →'),
    );
    await waitFor(() =>
      expect(mockVerify).toHaveBeenCalledWith('trip', '123456', 'cargo'),
    );
    expect(mockReplace).toHaveBeenCalled();
  } finally {
    await languageAct(() => languageStore.setState({ language: 'en' }));
  }
});
it('shows the selected Sachin gate rather than the original Mumbai endpoint', async () => {
  mockCargo = [
    {
      id: 'other',
      publicRef: 'CON-MUMBAI',
      origin: { city: 'Mumbai', address: 'Mumbai origin gate' },
    },
    {
      id: 'cargo',
      publicRef: 'CON-SACHIN',
      origin: { city: 'Sachin', address: 'Selected Sachin gate' },
    },
  ];
  await render(<PickupArrivalScreen />);
  await screen.findByLabelText('Seller code');
  expect(screen.getAllByText('Selected Sachin gate').length).toBeGreaterThan(0);
  expect(screen.queryByText('Mumbai origin gate')).toBeNull();
  expect(screen.getByRole('radio', { checked: true })).toHaveTextContent(
    'CON-SACHIN',
  );
});
it('does not substitute a trip endpoint when a selected pooled gate is missing', async () => {
  mockCargo = [
    { id: 'other', origin: { city: 'Mumbai', address: 'Mumbai origin gate' } },
    { id: 'cargo' },
  ];
  await render(<PickupArrivalScreen />);
  await screen.findByLabelText('Seller code');
  expect(screen.getAllByText('Address unavailable').length).toBeGreaterThan(0);
  expect(screen.queryByText('Mumbai origin gate')).toBeNull();
});
it('explains independent arrival and inspection without claiming loading authorization', async () => {
  await render(<PickupArrivalScreen />);
  await screen.findByLabelText('Seller code');
  expect(
    screen.getByText(
      'Arrival and inspection are available before the Seller PIN. Loading requires verified handover and current pickup checks.',
    ),
  ).toBeTruthy();
  expect(
    screen.queryByText(
      /Verify the seller code below to continue to inspection/,
    ),
  ).toBeNull();
  expect(screen.getByLabelText('VIEW PRE-LOAD INSPECTION')).toBeEnabled();
  expect(mockVerify).not.toHaveBeenCalled();
});
