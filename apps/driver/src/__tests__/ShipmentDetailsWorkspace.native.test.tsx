import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import Details from '../../app/(app)/shipments/[id]';
import { useAuthStore } from '@/src/stores/useAuthStore';
import { useDriverLanguage } from '@/src/i18n/driverLanguage';
import { shipmentRepository } from '@/src/repositories';
const mockPush = jest.fn();
let mockId = 'cargo-a';
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
  useLocalSearchParams: () => ({ id: mockId }),
  useFocusEffect: (effect: () => void) =>
    jest.requireActual('react').useEffect(effect, [effect]),
}));
jest.mock('@/src/stores/useAuthStore', () => ({
  useAuthStore: require('zustand').create(() => ({})),
}));
jest.mock('@/src/repositories', () => ({
  shipmentRepository: { getShipmentById: jest.fn() },
}));
jest.mock('@/src/components/trip/ShipmentContactCard', () => ({
  ShipmentContactCard: ({ kind, contact }: any) => {
    const { Text } = require('react-native');
    return (
      <Text>
        {kind}: {contact?.contactPerson}
      </Text>
    );
  },
}));
jest.mock('@/src/components', () => {
  const { Text, View, Pressable } = require('react-native');
  const Frame = ({ children, header, title, subtitle, label }: any) => (
    <View>
      {header}
      {title && <Text>{title}</Text>}
      {subtitle && <Text>{subtitle}</Text>}
      {label && <Text>{label}</Text>}
      {children}
    </View>
  );
  const Button = ({ title, onPress, disabled, loading }: any) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      disabled={disabled || loading}
      onPress={onPress}
    >
      <Text>{title}</Text>
    </Pressable>
  );
  return {
    ScreenWrapper: Frame,
    Header: Frame,
    Card: Frame,
    Badge: Frame,
    LoadingIndicator: Frame,
    Button,
    ErrorState: ({ title, message, retryTitle, onRetry }: any) => (
      <View>
        <Text>{title}</Text>
        <Text>{message}</Text>
        <Button title={retryTitle} onPress={onRetry} />
      </View>
    ),
  };
});
const get = shipmentRepository.getShipmentById as jest.Mock;
const row = (extra = {}) => ({
  shipmentId: 'cargo-a',
  publicRef: 'CON-A',
  tripId: 'trip-exact',
  assignedDriverId: 'driver-a',
  assignedVehicleId: 'vehicle-old',
  assignmentStatus: 'acknowledged',
  status: 'allocated',
  cargoReady: false,
  origin: { name: 'Sachin Gate 2', city: 'Sachin', contactPerson: 'Seller B' },
  destination: {
    name: 'Vadodara Gate 4',
    city: 'Vadodara',
    contactPerson: 'Buyer B',
  },
  cargoMeasurementSource: 'SELLER_PROFILE_CONFIRMED',
  weightKg: 1020,
  packageCount: 20,
  cargoItems: [
    {
      itemId: 'rice',
      description: 'Rice',
      expectedQuantity: 1000,
      unit: 'BAG',
    },
  ],
  plannedPickupAt: '',
  plannedDeliveryAt: '',
  ...extra,
});
beforeEach(() => {
  jest.clearAllMocks();
  mockId = 'cargo-a';
  useDriverLanguage.setState({
    language: 'en',
    hydrated: true,
    saveError: false,
  });
  useAuthStore.setState(
    {
      driver: {
        driverId: 'driver-a',
        kycStatus: 'approved',
        assignedVehicle: {
          vehicleId: 'vehicle-new',
          plateNumber: 'OTHER-TRUCK',
        },
      },
      resolutionStatus: 'authenticated_approved',
    } as any,
    true,
  );
  get.mockResolvedValue({ success: true, data: row() });
});
it('shows the exact selected cargo action first and keeps sale-unit quantity separate from kilograms', async () => {
  await render(<Details />);
  await screen.findByText('Sachin → Vadodara');
  expect(screen.getByText('Quantity: 1,000 BAG')).toBeTruthy();
  expect(screen.queryByText('1,000 KG')).toBeNull();
  expect(screen.getByText('Packing allowance')).toBeTruthy();
  expect(screen.getByText('pickup: Seller B')).toBeTruthy();
  expect(screen.getByText('delivery: Buyer B')).toBeTruthy();
  expect(screen.queryByText('OTHER-TRUCK')).toBeNull();
  expect(
    screen.getByText('No current vehicle details match this assignment.'),
  ).toBeTruthy();
  expect(screen.queryByText(/NON-HAZARDOUS/)).toBeNull();
  await fireEvent.press(
    screen.getByRole('button', { name: 'View pickup steps' }),
  );
  expect(mockPush).toHaveBeenLastCalledWith({
    pathname: '/(app)/trip/pickup',
    params: { tripId: 'trip-exact', consignmentId: 'cargo-a' },
  });
  expect(screen.queryByText('Consignment ID: cargo-a')).toBeNull();
  await fireEvent.press(
    screen.getByRole('button', { name: 'Schedule & record details +' }),
  );
  expect(screen.getByText('Consignment ID: cargo-a')).toBeTruthy();
  expect(screen.getAllByText(/Not scheduled/)).toHaveLength(2);
});
it('keeps a zero package reference and unknown weight honest', async () => {
  get.mockResolvedValue({
    success: true,
    data: row({ weightKg: undefined, packageCount: 0, cargoItems: [] }),
  });
  await render(<Details />);
  await screen.findByText(/Packages: 0/);
  expect(screen.getByText(/Weight not recorded/)).toBeTruthy();
  expect(screen.getByText('No item details were supplied.')).toBeTruthy();
});
it('blocks wrong cargo responses instead of showing another consignment', async () => {
  get.mockResolvedValue({
    success: true,
    data: row({ shipmentId: 'other', publicRef: 'OTHER' }),
  });
  await render(<Details />);
  await screen.findByText('Consignment does not match the selected record.');
  expect(screen.queryByText('Sachin → Vadodara')).toBeNull();
});
it('removes actions when assignment was cancelled or reassigned', async () => {
  get.mockResolvedValue({
    success: true,
    data: row({ assignmentStatus: 'cancelled' }),
  });
  await render(<Details />);
  await screen.findByText('Assignment ended');
  expect(
    screen.queryByRole('button', { name: 'View pickup steps' }),
  ).toBeNull();
});
it('refreshes on reopen and retires an old selected-record response', async () => {
  let resolve!: (v: any) => void;
  get.mockReturnValueOnce(
    new Promise((r) => {
      resolve = r;
    }),
  );
  const view = await render(<Details />);
  mockId = 'cargo-b';
  get.mockResolvedValue({
    success: true,
    data: row({
      shipmentId: 'cargo-b',
      publicRef: 'CON-B',
      origin: { city: 'Bhiwandi', name: 'Bhiwandi gate' },
    }),
  });
  await view.rerender(<Details />);
  await screen.findByText('Consignment: CON-B');
  await act(() => resolve({ success: true, data: row() }));
  expect(screen.queryByText('Consignment: CON-A')).toBeNull();
});
it('does not invent KYC rejection while session resolution is in progress', async () => {
  useAuthStore.setState({ resolutionStatus: 'resolving' } as any);
  await render(<Details />);
  await screen.findByText('Sachin → Vadodara');
  expect(
    screen.queryByRole('button', { name: 'Complete KYC to continue' }),
  ).toBeNull();
  expect(
    screen.queryByRole('button', { name: 'View pickup steps' }),
  ).toBeNull();
});
it('hides old Driver details immediately after account switch', async () => {
  const view = await render(<Details />);
  await screen.findByText('Consignment: CON-A');
  get.mockResolvedValue({
    success: false,
    error: { message: 'No assigned cargo' },
  });
  await act(() =>
    useAuthStore.setState({
      driver: { driverId: 'driver-b', kycStatus: 'approved' },
    } as any),
  );
  await view.rerender(<Details />);
  await screen.findByText('No assigned cargo');
  expect(screen.queryByText('Consignment: CON-A')).toBeNull();
});
it('does not present an adapter cargo-total placeholder as a real product line or ordered quantity', async () => {
  get.mockResolvedValue({
    success: true,
    data: row({
      cargoItemSource: 'CARGO_TOTALS',
      cargoItems: [
        {
          itemId: 'placeholder',
          description: 'Consignment CON-A',
          expectedQuantity: 1020,
          unit: 'KG',
        },
      ],
    }),
  });
  await render(<Details />);
  await screen.findByText('No item details were supplied.');
  expect(screen.queryByText('Quantity: 1,020 KG')).toBeNull();
  expect(screen.getByText(/1,020 kg/)).toBeTruthy();
});
