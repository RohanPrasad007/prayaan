import {
  act as languageAct,
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from '@testing-library/react-native';
import { useDriverLanguage as languageStore } from '@/src/i18n/driverLanguage';
import React from 'react';

import PooledTripScreen from '../../app/(app)/trip/pooled';
import { getPoolExecution, completePoolStop } from './api/poolExecution';
import { mobileApi } from './api/apiClient';
const mockPush = jest.fn();
const mockAssertCurrent = jest.fn(),
  mockIsCurrent = jest.fn(() => true);
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ tripId: 'trip' }),
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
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
    assertCurrent: mockAssertCurrent,
    isCurrent: mockIsCurrent,
  }),
}));
jest.mock('@/src/services/api/poolExecution', () => ({
  getPoolExecution: jest.fn(),
  completePoolStop: jest.fn(),
}));
jest.mock('@/src/services/api/apiClient', () => ({
  mobileApi: { post: jest.fn() },
  generateIdempotencyKey: () => 'pool-test-key',
}));
jest.mock('@/src/services/locationService', () => ({
  LocationService: {
    getCurrentPosition: jest.fn(),
    checkPermission: jest.fn(async () => true),
    requestForegroundPermission: jest.fn(),
    openExternalNavigation: jest.fn(),
  },
}));
jest.mock('@/src/repositories', () => ({
  tripRepository: { recordLocation: jest.fn() },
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
    Card: jest.requireActual('@/src/components/ui/Card').Card,
    Badge: jest.requireActual('@/src/components/ui/Badge').Badge,
    OTPInput: jest.requireActual('@/src/components/ui/OTPInput').OTPInput,
    Button: ({ title, onPress, disabled }: any) => (
      <Pressable
        accessibilityLabel={title}
        disabled={disabled}
        onPress={onPress}
      >
        <Text>{title}</Text>
      </Pressable>
    ),
  };
});
const pickup = {
  id: 'pickup-b',
  sequence: 1,
  kind: 'PICKUP',
  address: { city: 'Mumbai', address: 'Seller B gate' },
  completed: false,
  pickupConsignmentIds: ['b'],
  dropConsignmentIds: [],
};
const state = {
  tripVersion: 2,
  tripStatus: 'IN_PROGRESS',
  stops: [pickup],
  nextStop: pickup,
  consignments: [
    {
      id: 'b',
      public_ref: 'ORDER-B',
      status: 'ASSIGNED',
      deliveryEvidenceId: null,
    },
  ],
};
beforeEach(() => {
  jest.clearAllMocks();
  mockIsCurrent.mockReturnValue(true);
  (getPoolExecution as jest.Mock).mockResolvedValue(state);
});
it('uses the current route revision to complete only the selected pickup', async () => {
  (getPoolExecution as jest.Mock).mockResolvedValue(readyPickup());
  (completePoolStop as jest.Mock).mockResolvedValue({});
  await render(<PooledTripScreen />);
  await screen.findByText('Seller B gate');
  await fireEvent.press(screen.getByLabelText('COMPLETE PICKUP & CONTINUE'));
  await waitFor(() =>
    expect(completePoolStop).toHaveBeenCalledWith(
      'trip',
      'pickup-b',
      2,
      undefined,
      'pool-test-key',
    ),
  );
});

it('uses six seller boxes, keeps the label and disables input during verification', async () => {
  let finish!: (value: unknown) => void;
  (mobileApi.post as jest.Mock).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  await render(<PooledTripScreen />);
  await screen.findByText('Seller B gate');
  expect(screen.getByText('NEXT STOP')).toBeTruthy();
  expect(screen.getByLabelText('Seller pickup code digit 6 of 6')).toBeTruthy();
  await fireEvent.changeText(
    screen.getByLabelText('Seller pickup code'),
    '123456',
  );
  await fireEvent.press(screen.getByLabelText('VERIFY THIS SELLER CODE'));
  expect(screen.getByLabelText('Seller pickup code')).toHaveProp(
    'editable',
    false,
  );
  expect(mobileApi.post).toHaveBeenCalledWith(
    '/api/v1/driver/trips/trip/consignments/b/verify-pickup-otp',
    { otp: '123456' },
    { idempotencyKey: 'pool-test-key' },
  );
  finish({});
  await waitFor(() =>
    expect(screen.getByLabelText('Seller pickup code')).toHaveProp(
      'editable',
      true,
    ),
  );
});
it('keeps a stale-route server rejection visible and does not complete the stop locally', async () => {
  (getPoolExecution as jest.Mock).mockResolvedValue(readyPickup());
  (completePoolStop as jest.Mock).mockRejectedValue(
    new Error('Route changed; refresh'),
  );
  await render(<PooledTripScreen />);
  await screen.findByText('Seller B gate');
  await fireEvent.press(screen.getByLabelText('COMPLETE PICKUP & CONTINUE'));
  await screen.findByText('Route changed; refresh');
  expect(screen.getByText('Seller B gate')).toBeTruthy();
});
it('sends a receiver code with that consignment’s prepared proof, not another buyer’s proof', async () => {
  (getPoolExecution as jest.Mock).mockResolvedValue({
    ...state,
    nextStop: null,
    stops: [],
    consignments: [
      {
        id: 'a',
        public_ref: 'ORDER-A',
        status: 'DELIVERY_PENDING_CONFIRMATION',
        deliveryEvidenceId: 'proof-a',
        receiptReady: true,
        receiptVerifiedAt: null,
      },
      {
        id: 'b',
        public_ref: 'ORDER-B',
        status: 'DELIVERY_PENDING_CONFIRMATION',
        deliveryEvidenceId: 'proof-b',
        receiptReady: true,
        receiptVerifiedAt: null,
      },
    ],
  });
  (mobileApi.post as jest.Mock).mockResolvedValue({});
  await render(<PooledTripScreen />);
  await fireEvent.press(await screen.findByLabelText(/SELECT.*ORDER-A/));
  await fireEvent.changeText(
    screen.getByLabelText('Receiver handover code'),
    '123456',
  );
  await fireEvent.press(screen.getByLabelText('VERIFY BUYER DELIVERY CODE'));
  await waitFor(() =>
    expect(mobileApi.post).toHaveBeenCalledWith(
      '/api/v1/driver/trips/trip/consignments/a/verify-delivery-otp',
      { otp: '123456', evidenceId: 'proof-a' },
      { idempotencyKey: 'pool-test-key' },
    ),
  );
});

afterEach(async () => {
  await cleanup();
});

it('routes the additional pickup through its own inspection before quantities', async () => {
  (getPoolExecution as jest.Mock).mockResolvedValue({
    tripVersion: 2,
    nextStop: {
      id: 'pickup-b',
      kind: 'PICKUP',
      address: { city: 'Surat' },
      pickupConsignmentIds: ['cargo-b'],
      dropConsignmentIds: [],
    },
    stops: [],
    consignments: [],
  });
  await render(<PooledTripScreen />);
  await fireEvent.press(
    await screen.findByLabelText('INSPECT & RECORD THIS LOAD'),
  );
  expect(mockPush).toHaveBeenCalledWith({
    pathname: '/(app)/trip/checklist',
    params: { tripId: 'trip', consignmentId: 'cargo-b' },
  });
});

const pendingDelivery = (id: string) => ({
  id,
  public_ref: `ORDER-${id.toUpperCase()}`,
  status: 'DELIVERY_PENDING_CONFIRMATION',
  deliveryEvidenceId: `proof-${id}`,
  receiptReady: true,
  receiptVerifiedAt: null,
});
const drop = (id: string, city: string) => ({
  id: `drop-${id}`,
  sequence: 2,
  kind: 'DROP',
  address: { city },
  completed: false,
  pickupConsignmentIds: [],
  dropConsignmentIds: [id],
});
function pendingState(ids: string[]) {
  return {
    ...state,
    stops: ids.map((id) => drop(id, id === 'a' ? 'Ahmedabad' : 'Vadodara')),
    nextStop: drop(ids[0], ids[0] === 'a' ? 'Ahmedabad' : 'Vadodara'),
    consignments: ids.map(pendingDelivery),
  };
}
it('shows and automatically selects the only pending delivery before the route cards', async () => {
  (getPoolExecution as jest.Mock).mockResolvedValue(pendingState(['b']));
  await render(<PooledTripScreen />);
  await screen.findByText('✓ Delivery selected automatically');
  expect(
    screen.getByLabelText('Selected delivery reference'),
  ).toHaveTextContent('ORDER-B');
  expect(screen.queryByLabelText(/SELECT.*ORDER-B/)).toBeNull();
  const tree = JSON.stringify(screen.toJSON());
  expect(tree.indexOf('VERIFY BUYER DELIVERY CODE')).toBeLessThan(
    tree.indexOf('BUYER RECEIPT') < 0
      ? tree.length
      : tree.indexOf('BUYER RECEIPT'),
  );
  expect(screen.getByLabelText('VERIFY BUYER DELIVERY CODE')).toBeDisabled();
  await fireEvent.changeText(
    screen.getByLabelText('Receiver handover code'),
    '123456',
  );
  await fireEvent.press(screen.getByLabelText('VERIFY BUYER DELIVERY CODE'));
  await waitFor(() =>
    expect(mobileApi.post).toHaveBeenCalledWith(
      '/api/v1/driver/trips/trip/consignments/b/verify-delivery-otp',
      { otp: '123456', evidenceId: 'proof-b' },
      { idempotencyKey: 'pool-test-key' },
    ),
  );
});
it('requires an explicit choice for multiple deliveries and preserves code when reselecting the same order', async () => {
  (getPoolExecution as jest.Mock).mockResolvedValue(pendingState(['a', 'b']));
  await render(<PooledTripScreen />);
  await screen.findByText('Choose the delivery to verify');
  expect(screen.getByLabelText('Receiver handover code')).toHaveProp(
    'editable',
    false,
  );
  expect(screen.getByLabelText('VERIFY BUYER DELIVERY CODE')).toBeDisabled();
  await fireEvent.press(screen.getByLabelText(/SELECT.*ORDER-A/));
  await fireEvent.changeText(
    screen.getByLabelText('Receiver handover code'),
    '123456',
  );
  await fireEvent.press(screen.getByLabelText(/SELECTED.*ORDER-A/));
  expect(screen.getByLabelText('Receiver handover code')).toHaveProp(
    'value',
    '1',
  );
  await fireEvent.press(screen.getByLabelText(/SELECT.*ORDER-B/));
  expect(screen.getByLabelText('Receiver handover code')).toHaveProp(
    'value',
    '',
  );
  expect(screen.getByLabelText('VERIFY BUYER DELIVERY CODE')).toBeDisabled();
});
it('retains a code across route refresh for the same delivery but never transfers it to another automatic selection', async () => {
  (getPoolExecution as jest.Mock).mockResolvedValue(pendingState(['b']));
  await render(<PooledTripScreen />);
  await screen.findByText('✓ Delivery selected automatically');
  await fireEvent.changeText(
    screen.getByLabelText('Receiver handover code'),
    '123456',
  );
  await fireEvent.press(screen.getByLabelText('REFRESH CURRENT ROUTE'));
  expect(screen.getByLabelText('Receiver handover code')).toHaveProp(
    'value',
    '1',
  );
  (getPoolExecution as jest.Mock).mockResolvedValue(pendingState(['a']));
  await fireEvent.press(screen.getByLabelText('REFRESH CURRENT ROUTE'));
  await waitFor(() =>
    expect(
      screen.getByLabelText('Selected delivery reference'),
    ).toHaveTextContent('ORDER-A'),
  );
  expect(screen.getByLabelText('Receiver handover code')).toHaveProp(
    'value',
    '',
  );
  expect(screen.getByLabelText('VERIFY BUYER DELIVERY CODE')).toBeDisabled();
});
it('explains missing proof and invalid code length before enabling verification', async () => {
  (getPoolExecution as jest.Mock).mockResolvedValue({
    ...pendingState(['b']),
    consignments: [{ ...pendingDelivery('b'), deliveryEvidenceId: null }],
  });
  await render(<PooledTripScreen />);
  await screen.findByText(
    'Delivery proof is unavailable. Refresh the route before verifying this order.',
  );
  expect(screen.getByLabelText('VERIFY BUYER DELIVERY CODE')).toBeDisabled();
  (getPoolExecution as jest.Mock).mockResolvedValue(pendingState(['b']));
  await fireEvent.press(screen.getByLabelText('REFRESH CURRENT ROUTE'));
  await fireEvent.changeText(
    screen.getByLabelText('Receiver handover code'),
    '12345',
  );
  expect(screen.getByLabelText('VERIFY BUYER DELIVERY CODE')).toBeDisabled();
  expect(mobileApi.post).not.toHaveBeenCalled();
});
it('keeps the buyer code and backend rejection visible beside the receiver form', async () => {
  (getPoolExecution as jest.Mock).mockResolvedValue(pendingState(['b']));
  (mobileApi.post as jest.Mock).mockRejectedValue(
    new Error('Delivery code has expired. Ask this buyer for a new code.'),
  );
  await render(<PooledTripScreen />);
  await screen.findByText('✓ Delivery selected automatically');
  await fireEvent.changeText(
    screen.getByLabelText('Receiver handover code'),
    '123456',
  );
  await fireEvent.press(screen.getByLabelText('VERIFY BUYER DELIVERY CODE'));
  await screen.findByText(
    'Delivery code has expired. Ask this buyer for a new code.',
  );
  expect(screen.getByLabelText('Receiver handover code')).toHaveProp(
    'value',
    '1',
  );
});

it('blocks the receipt code until this order has complete saved measurements and both photos', async () => {
  (getPoolExecution as jest.Mock).mockResolvedValue({
    ...pendingState(['b']),
    consignments: [{ ...pendingDelivery('b'), receiptReady: false }],
  });
  await render(<PooledTripScreen />);
  await screen.findByText(
    /Save this order’s quantities, cargo photo and signed proof/,
  );
  expect(screen.getByLabelText('Receiver handover code')).toHaveProp(
    'editable',
    false,
  );
  expect(screen.getByLabelText('VERIFY BUYER DELIVERY CODE')).toBeDisabled();
  expect(mobileApi.post).not.toHaveBeenCalled();
});
it('does not show another OTP for a verified receipt awaiting buyer confirmation', async () => {
  (getPoolExecution as jest.Mock).mockResolvedValue({
    ...pendingState(['b']),
    nextStop: null,
    consignments: [
      { ...pendingDelivery('b'), receiptVerifiedAt: '2026-12-09T17:00:00Z' },
    ],
  });
  await render(<PooledTripScreen />);
  await screen.findByText('PIN VERIFIED · RECEIPT REVIEW REQUIRED');
  expect(screen.queryByLabelText('Receiver handover code')).toBeNull();
  await fireEvent.press(screen.getByText('VIEW DELIVERY SUMMARY · ORDER-B'));
  expect(mockPush).toHaveBeenCalledWith({
    pathname: '/(app)/trip/summary',
    params: { tripId: 'trip', consignmentId: 'b' },
  });
});
it('shows trip completion rather than requesting uploads or buyer codes after delivery', async () => {
  (getPoolExecution as jest.Mock).mockResolvedValue({
    ...pendingState(['b']),
    nextStop: null,
    tripStatus: 'DELIVERED',
    consignments: [
      {
        ...pendingDelivery('b'),
        status: 'DELIVERED',
        receiptVerifiedAt: '2026-12-09T17:00:00Z',
      },
    ],
  });
  await render(<PooledTripScreen />);
  await screen.findByText(
    'Trip complete. All orders have been delivered and confirmed.',
  );
  expect(screen.queryByLabelText('Receiver handover code')).toBeNull();
  expect(screen.queryByText('RECORD THIS DELIVERY & PROOF')).toBeNull();
});
it('keeps a successful receipt verified if the route refresh fails immediately afterwards', async () => {
  (getPoolExecution as jest.Mock)
    .mockResolvedValueOnce(pendingState(['b']))
    .mockResolvedValueOnce(pendingState(['b']))
    .mockRejectedValue(new Error('Connection unavailable'));
  (mobileApi.post as jest.Mock).mockResolvedValue({
    codeVerified: true,
    tripId: 'trip',
    consignmentId: 'b',
    consignmentStatus: 'DELIVERED',
    buyerSignoffRequired: false,
    proofOfDeliveryId: 'proof-b',
  });
  await render(<PooledTripScreen />);
  await fireEvent.changeText(
    await screen.findByLabelText('Receiver handover code'),
    '123456',
  );
  await fireEvent.press(screen.getByLabelText('VERIFY BUYER DELIVERY CODE'));
  await screen.findByText('DELIVERY COMPLETE');
  expect(screen.queryByLabelText('Receiver handover code')).toBeNull();
  expect(screen.getByText('Connection unavailable')).toBeTruthy();
});
it('keeps the next buyer independent when the first receipt has been verified', async () => {
  (getPoolExecution as jest.Mock).mockResolvedValue({
    ...pendingState(['a', 'b']),
    consignments: [
      { ...pendingDelivery('a'), receiptVerifiedAt: '2026-12-09T17:00:00Z' },
      pendingDelivery('b'),
    ],
  });
  await render(<PooledTripScreen />);
  await screen.findByText('PIN VERIFIED · RECEIPT REVIEW REQUIRED');
  expect(
    screen.getByLabelText('Selected delivery reference'),
  ).toHaveTextContent('ORDER-B');
  expect(screen.getByLabelText('Receiver handover code')).toHaveProp(
    'value',
    '',
  );
  expect(mobileApi.post).not.toHaveBeenCalled();
});

it('uses unmodified PICKUP codes and the same revision in Hindi', async () => {
  (getPoolExecution as jest.Mock).mockResolvedValue(readyPickup());
  await languageAct(() =>
    languageStore.setState({ language: 'hi', hydrated: true }),
  );
  try {
    (completePoolStop as jest.Mock).mockResolvedValue({});
    await render(<PooledTripScreen />);
    await screen.findByText('Seller B gate');
    await fireEvent.press(screen.getByLabelText('पिकअप पूरा करके जारी रखें'));
    await waitFor(() =>
      expect(completePoolStop).toHaveBeenCalledWith(
        'trip',
        'pickup-b',
        2,
        undefined,
        'pool-test-key',
      ),
    );
    expect(screen.getByText('Seller B gate')).toBeTruthy();
  } finally {
    await languageAct(() => languageStore.setState({ language: 'en' }));
  }
});

it('shows an unready pickup without authorizing PIN or departure', async () => {
  (getPoolExecution as jest.Mock).mockResolvedValue({
    ...state,
    waiting: true,
    consignments: [
      {
        ...state.consignments[0],
        is_cargo_ready: false,
        pickupState: 'AWAITING_SELLER_READINESS',
      },
    ],
  });
  await render(<PooledTripScreen />);
  await screen.findByText(
    /The seller has not confirmed this consignment is ready/,
  );
  expect(screen.getByLabelText('Seller pickup code')).toHaveProp(
    'editable',
    false,
  );
  await fireEvent.press(screen.getByLabelText('VERIFY THIS SELLER CODE'));
  await fireEvent.press(screen.getByLabelText('COMPLETE PICKUP & CONTINUE'));
  expect(mobileApi.post).not.toHaveBeenCalled();
  expect(completePoolStop).not.toHaveBeenCalled();
  expect(screen.getByLabelText('RECORD PICKUP ARRIVAL')).toBeTruthy();
});
it('rejects a pickup code when the server route changed during entry', async () => {
  await render(<PooledTripScreen />);
  await screen.findByText('Seller B gate');
  await fireEvent.changeText(
    screen.getByLabelText('Seller pickup code'),
    '123456',
  );
  (getPoolExecution as jest.Mock).mockResolvedValue({
    ...state,
    tripVersion: 3,
    nextStop: { ...pickup, id: 'pickup-c', pickupConsignmentIds: ['c'] },
  });
  await fireEvent.press(screen.getByLabelText('VERIFY THIS SELLER CODE'));
  await screen.findByText(
    'Refresh the route and complete the current stop before this cargo action',
  );
  expect(mobileApi.post).not.toHaveBeenCalled();
  expect(screen.getByLabelText('Seller pickup code')).toHaveProp('value', '');
});

it.each([
  ['SCHEDULED_AWAITING_READINESS', 'SCHEDULED · SELLER READINESS PENDING'],
  ['DELAYED_AWAITING_READINESS', 'DELAYED · SELLER READINESS PENDING'],
])(
  'renders %s as a planned target, never a readiness guarantee',
  async (pickupState, label) => {
    (getPoolExecution as jest.Mock).mockResolvedValue({
      ...state,
      waiting: true,
      consignments: [
        {
          ...state.consignments[0],
          is_cargo_ready: false,
          pickupState,
          target_pickup_at: '2026-12-13T12:00:00Z',
        },
      ],
    });
    await render(<PooledTripScreen />);
    await screen.findByText(`Cargo status: ${label}`);
    expect(screen.getByText(/Planned pickup target:/)).toBeTruthy();
    expect(screen.getByLabelText('Seller pickup code')).toHaveProp(
      'editable',
      false,
    );
  },
);

function readyPickup() {
  return {
    ...state,
    consignments: [
      {
        ...state.consignments[0],
        pickupCodeVerified: true,
        pickupLoadStatus: 'RECORDED',
        pickupEvidenceSaved: true,
      },
    ],
  };
}
it('restores verified PIN and saved load on reopening without a second verification request', async () => {
  (getPoolExecution as jest.Mock).mockResolvedValue(readyPickup());
  await render(<PooledTripScreen />);
  await screen.findByText('Seller pickup PIN verified');
  expect(screen.queryByLabelText('Seller pickup code')).toBeNull();
  expect(screen.queryByLabelText('VERIFY THIS SELLER CODE')).toBeNull();
  expect(screen.getByText('Load quantities and photos saved')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('VIEW SAVED LOAD'));
  expect(mockPush).toHaveBeenCalledWith({
    pathname: '/(app)/trip/quantity',
    params: { tripId: 'trip', consignmentId: 'b', poolMode: '1' },
  });
  await cleanup();
  await render(<PooledTripScreen />);
  await screen.findByText('Seller pickup PIN verified');
  expect(mobileApi.post).not.toHaveBeenCalled();
});
it('reads verification back after success and removes the PIN input', async () => {
  await render(<PooledTripScreen />);
  await screen.findByText('Seller B gate');
  await fireEvent.changeText(
    screen.getByLabelText('Seller pickup code'),
    '123456',
  );
  (getPoolExecution as jest.Mock)
    .mockResolvedValueOnce(state)
    .mockResolvedValue(readyPickup());
  (mobileApi.post as jest.Mock).mockResolvedValue({});
  await fireEvent.press(screen.getByLabelText('VERIFY THIS SELLER CODE'));
  await screen.findByText('Seller pickup PIN verified');
  expect(screen.queryByLabelText('Seller pickup code')).toBeNull();
});
it('retains verified state during a measurement review and explains the item discrepancy', async () => {
  const next = readyPickup();
  next.consignments[0] = {
    ...next.consignments[0],
    pickupLoadStatus: 'REVIEW_REQUIRED',
    pickupItemVariance: true,
  } as any;
  (getPoolExecution as jest.Mock).mockResolvedValue(next);
  await render(<PooledTripScreen />);
  await screen.findByText('Seller pickup PIN verified');
  expect(screen.getByText(/Saved item quantity differs/)).toBeTruthy();
  expect(screen.queryByLabelText('Seller pickup code')).toBeNull();
  expect(screen.getByLabelText('COMPLETE PICKUP & CONTINUE')).toBeDisabled();
});
it('requires the next Seller code after the stop changes and handles revoked verification on refresh', async () => {
  (getPoolExecution as jest.Mock).mockResolvedValue(readyPickup());
  await render(<PooledTripScreen />);
  await screen.findByText('Seller pickup PIN verified');
  (getPoolExecution as jest.Mock).mockResolvedValue({
    ...state,
    tripVersion: 3,
    nextStop: { ...pickup, id: 'pickup-c', pickupConsignmentIds: ['c'] },
    consignments: [
      { ...state.consignments[0], id: 'c', pickupCodeVerified: false },
    ],
  });
  await fireEvent.press(screen.getByLabelText('REFRESH CURRENT ROUTE'));
  await screen.findByLabelText('Seller pickup code');
  expect(screen.queryByText('Seller pickup PIN verified')).toBeNull();
  expect(screen.getByLabelText('COMPLETE PICKUP & CONTINUE')).toBeDisabled();
});
it('does not enable completion without verified PIN and saved photo evidence', async () => {
  const next = readyPickup();
  next.consignments[0].pickupEvidenceSaved = false;
  (getPoolExecution as jest.Mock).mockResolvedValue(next);
  await render(<PooledTripScreen />);
  await screen.findByText('Load quantities saved; photo evidence is pending');
  expect(screen.getByLabelText('COMPLETE PICKUP & CONTINUE')).toBeDisabled();
});

it('recovers a previously consumed code on preflight without verifying it twice', async () => {
  await render(<PooledTripScreen />);
  await screen.findByText('Seller B gate');
  await fireEvent.changeText(
    screen.getByLabelText('Seller pickup code'),
    '123456',
  );
  (getPoolExecution as jest.Mock).mockResolvedValue(readyPickup());
  await fireEvent.press(screen.getByLabelText('VERIFY THIS SELLER CODE'));
  await screen.findByText('Seller pickup PIN verified');
  expect(mobileApi.post).not.toHaveBeenCalled();
});
it('shows the PIN form again when the same pickup verification is revoked on refresh', async () => {
  (getPoolExecution as jest.Mock).mockResolvedValue(readyPickup());
  await render(<PooledTripScreen />);
  await screen.findByText('Seller pickup PIN verified');
  (getPoolExecution as jest.Mock).mockResolvedValue(state);
  await fireEvent.press(screen.getByLabelText('REFRESH CURRENT ROUTE'));
  await screen.findByLabelText('Seller pickup code');
  expect(screen.queryByText('Seller pickup PIN verified')).toBeNull();
});
it('opens an intermediate split allocation instead of the whole-consignment unload flow', async () => {
  const splitStop = {
    id: 'split-stop',
    sequence: 1,
    kind: 'DROP',
    address: { address: 'Intermediate Buyer gate' },
    completed: false,
    pickupConsignmentIds: [],
    dropConsignmentIds: [],
    partialDropConsignmentIds: ['a'],
    splitDropId: 'allocation-a',
    splitDrop: { consignmentId: 'a' },
  };
  (getPoolExecution as jest.Mock).mockResolvedValue({
    ...state,
    stops: [splitStop],
    nextStop: splitStop,
  });
  await render(<PooledTripScreen />);
  await screen.findByText('Intermediate Buyer gate');
  await fireEvent.press(screen.getByLabelText('OPEN THIS SPLIT DROP'));
  expect(mockPush).toHaveBeenCalledWith({
    pathname: '/(app)/trip/split-drop',
    params: { tripId: 'trip', dropId: 'allocation-a', consignmentId: 'a' },
  });
  expect(screen.queryByLabelText('RECORD THIS DELIVERY & PROOF')).toBeNull();
});
it('keeps the current gate and pickup actions ahead of route history and collapses completed stops', async () => {
  const done = {
    ...pickup,
    id: 'old-pickup',
    sequence: 0,
    completed: true,
    address: { city: 'Bhiwandi', address: 'Old completed gate' },
    pickupConsignmentIds: ['old'],
  };
  (getPoolExecution as jest.Mock).mockResolvedValue({
    ...readyPickup(),
    stops: [done, pickup],
    consignments: [
      ...readyPickup().consignments,
      { id: 'old', public_ref: 'OLD', status: 'IN_TRANSIT' },
    ],
  });
  await render(<PooledTripScreen />);
  await screen.findByText('Seller B gate');
  expect(screen.queryByText('Old completed gate')).toBeNull();
  const tree = JSON.stringify(screen.toJSON());
  expect(tree.indexOf('INSPECT & RECORD THIS LOAD')).toBeLessThan(
    tree.indexOf('Completed stops'),
  );
  await fireEvent.press(screen.getByText(/Completed stops/));
  expect(screen.getByText('Old completed gate')).toBeTruthy();
  expect(completePoolStop).not.toHaveBeenCalled();
});
it('offers inspection before an unverified PIN while keeping departure blocked', async () => {
  await render(<PooledTripScreen />);
  await screen.findByText('Seller B gate');
  const tree = JSON.stringify(screen.toJSON());
  expect(tree.indexOf('INSPECT & RECORD THIS LOAD')).toBeLessThan(
    tree.indexOf('VERIFY THIS SELLER CODE'),
  );
  expect(screen.getByLabelText('COMPLETE PICKUP & CONTINUE')).toBeDisabled();
  expect(mobileApi.post).not.toHaveBeenCalled();
});
