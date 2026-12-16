import React from 'react';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import ShipmentsScreen from '../../app/(app)/(tabs)/shipments';
import { shipmentRepository } from '@/src/repositories';
import { createError, createSuccess } from '@/src/models/common';
import { useDriverLanguage } from '@/src/i18n/driverLanguage';
import type { Shipment } from '@/src/models';
const mockPush = jest.fn();
let mockDriver = { driverId: 'driver-a', kycStatus: 'approved' };
jest.mock('@/src/stores/useAuthStore', () => {
  const useAuthStore = (selector: (s: any) => unknown) =>
    selector({ driver: mockDriver });
  useAuthStore.getState = () => ({ driver: mockDriver });
  return { useAuthStore };
});
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  return {
    useRouter: () => ({ push: mockPush }),
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => {}),
  },
}));
jest.mock('@/src/repositories', () => ({
  shipmentRepository: { getAssignedShipments: jest.fn() },
}));
jest.mock('@/src/components', () => {
  const { View, Text, TouchableOpacity } = jest.requireActual('react-native');
  function Frame({
    children,
    header,
    title,
    subtitle,
    statusBadge,
    label,
    description,
  }: any) {
    return (
      <View>
        {header}
        {[title, subtitle, statusBadge, label, description]
          .filter(Boolean)
          .map((value, i) => (
            <Text key={i}>{value}</Text>
          ))}
        {children}
      </View>
    );
  }
  function Button({
    title,
    onPress,
    accessibilityLabel,
    disabled,
    loading,
  }: any) {
    return (
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel || title}
        disabled={disabled || loading}
        onPress={onPress}
      >
        <Text>{title}</Text>
      </TouchableOpacity>
    );
  }
  return {
    ScreenWrapper: Frame,
    Header: Frame,
    Card: ({ headerRight, ...props }: any) => (
      <View>
        <Frame {...props} />
        {headerRight}
      </View>
    ),
    Badge: Frame,
    Button,
    EmptyState: Frame,
    LoadingIndicator: Frame,
    ErrorState: ({ title, message, retryTitle, onRetry }: any) => (
      <View>
        <Text>{title}</Text>
        <Text>{message}</Text>
        <Button title={retryTitle} onPress={onRetry} />
      </View>
    ),
  };
});
const get = shipmentRepository.getAssignedShipments as jest.Mock;
function item(
  id: string,
  status: Shipment['status'],
  tripId: string,
): Shipment {
  return {
    shipmentId: id,
    publicRef: id,
    tripId,
    status,
    cargoReady: false,
    assignedDriverId: mockDriver.driverId,
    assignmentStatus: 'acknowledged',
    origin: { name: 'Mumbai', city: 'mumbai' },
    destination: { name: 'APMC Market', city: 'navi mumbai' },
    cargoItems: [],
    plannedPickupAt: '',
    plannedDeliveryAt: '',
  } as unknown as Shipment;
}
beforeEach(() => {
  jest.clearAllMocks();
  mockDriver = { driverId: 'driver-a', kycStatus: 'approved' };
  useDriverLanguage.setState({
    language: 'en',
    hydrated: true,
    saveError: false,
  });
});
it('counts completed work separately and opens the exact selected trip and consignment', async () => {
  get.mockResolvedValue(
    createSuccess([
      item('CON-A', 'allocated', 'trip-a'),
      item('CON-D', 'delivered', 'trip-d'),
    ]),
  );
  await render(<ShipmentsScreen />);
  await waitFor(() => expect(screen.getByText('Current work: 1')).toBeTruthy());
  expect(
    screen.getByText(
      'Next step: Seller packaging is pending. Assignment does not authorize pickup.',
    ),
  ).toBeTruthy();
  expect(screen.queryByText('PICKUP READY')).toBeNull();
  await fireEvent.press(
    screen.getByRole('button', { name: 'Delivery summary, CON-D' }),
  );
  expect(mockPush).toHaveBeenLastCalledWith({
    pathname: '/(app)/trip/summary',
    params: { tripId: 'trip-d', consignmentId: 'CON-D' },
  });
  await fireEvent.press(
    screen.getByRole('button', { name: 'View pickup steps, CON-A' }),
  );
  expect(mockPush).toHaveBeenLastCalledWith({
    pathname: '/(app)/trip/pickup',
    params: { tripId: 'trip-a', consignmentId: 'CON-A' },
  });
});
it('switches queue and guidance to Hindi without refetching or translating saved references', async () => {
  get.mockResolvedValue(createSuccess([item('CON-A', 'allocated', 'trip-a')]));
  await render(<ShipmentsScreen />);
  await act(() => useDriverLanguage.getState().setLanguage('hi'));
  await waitFor(() => expect(screen.getByText('सौंपी गई खेप')).toBeTruthy());
  expect(get).toHaveBeenCalledTimes(1);
  expect(
    screen.getByText(
      'अगला कदम: विक्रेता की पैकिंग बाकी है। काम सौंपना पिकअप की अनुमति नहीं है।',
    ),
  ).toBeTruthy();
  expect(screen.queryAllByText(/समय तय नहीं है/)).toHaveLength(0);
});
it('preserves a visible read failure and retries instead of claiming no assignments', async () => {
  get
    .mockResolvedValueOnce(createError('OFFLINE', 'Network unavailable', true))
    .mockResolvedValueOnce(createSuccess([]));
  await render(<ShipmentsScreen />);
  await waitFor(() =>
    expect(screen.getByText('Network unavailable')).toBeTruthy(),
  );
  expect(screen.queryByText('No assigned shipments')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
  await waitFor(() =>
    expect(screen.getByText('No assigned shipments')).toBeTruthy(),
  );
});
it('discards an old account response after switching drivers', async () => {
  let resolve!: (value: any) => void;
  get
    .mockReturnValueOnce(
      new Promise((r) => {
        resolve = r;
      }),
    )
    .mockResolvedValueOnce(
      createSuccess([
        {
          ...item('B-ONLY', 'allocated', 'trip-b'),
          assignedDriverId: 'driver-b',
        },
      ]),
    );
  const view = await render(<ShipmentsScreen />);
  mockDriver = { driverId: 'driver-b', kycStatus: 'approved' };
  await view.rerender(<ShipmentsScreen />);
  await waitFor(() =>
    expect(screen.getByText('Consignment: B-ONLY')).toBeTruthy(),
  );
  await act(async () =>
    resolve(createSuccess([item('A-PRIVATE', 'allocated', 'trip-a')])),
  );
  expect(screen.queryByText('Consignment: A-PRIVATE')).toBeNull();
});
it('keeps cancelled and completed assignments out of current work and removes their pickup actions', async () => {
  get.mockResolvedValue(
    createSuccess([
      {
        ...item('CANCELLED-ASSIGNMENT', 'allocated', 'trip-a'),
        assignmentStatus: 'cancelled',
      },
      {
        ...item('ENDED-ASSIGNMENT', 'in_transit', 'trip-a'),
        assignmentStatus: 'completed',
      },
      item('CURRENT', 'allocated', 'trip-a'),
    ]),
  );
  await render(<ShipmentsScreen />);
  await screen.findByText('Current work: 1');
  expect(
    screen.queryByRole('button', {
      name: 'View pickup steps, CANCELLED-ASSIGNMENT',
    }),
  ).toBeNull();
  expect(
    screen.queryByRole('button', { name: 'View trip steps, ENDED-ASSIGNMENT' }),
  ).toBeNull();
  await fireEvent.press(screen.getByRole('tab', { name: 'Current work, 1' }));
  expect(screen.queryByText('Consignment: CANCELLED-ASSIGNMENT')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Refresh' }));
  await screen.findByText('Consignment: CURRENT');
  expect(
    screen.getByRole('tab', { name: 'Current work, 1', selected: true }),
  ).toBeTruthy();
});
it('does not show zero work or actionable stale cards after refresh fails', async () => {
  get
    .mockResolvedValueOnce(
      createSuccess([item('CURRENT', 'allocated', 'trip-a')]),
    )
    .mockResolvedValueOnce(createError('OFFLINE', 'Network unavailable', true));
  await render(<ShipmentsScreen />);
  await screen.findByText('Consignment: CURRENT');
  await fireEvent.press(screen.getByRole('button', { name: 'Refresh' }));
  await screen.findByText('Network unavailable');
  expect(screen.getByText('Current work count unavailable')).toBeTruthy();
  expect(
    screen.queryByRole('button', { name: 'View pickup steps, CURRENT' }),
  ).toBeNull();
  expect(screen.queryByText('Current work: 0')).toBeNull();
});
it('opens a selected detail by exact consignment with a named accessible action', async () => {
  get.mockResolvedValue(
    createSuccess([item('EXACT-CARGO', 'allocated', 'shared-trip')]),
  );
  await render(<ShipmentsScreen />);
  await screen.findByText('Consignment: EXACT-CARGO');
  await fireEvent.press(
    screen.getByRole('button', { name: 'View details, EXACT-CARGO' }),
  );
  expect(mockPush).toHaveBeenLastCalledWith({
    pathname: '/(app)/shipments/[id]',
    params: { id: 'EXACT-CARGO' },
  });
});
it('blocks current rows returned for another Driver', async () => {
  get.mockResolvedValue(
    createSuccess([
      {
        ...item('OTHER', 'allocated', 'trip-other'),
        assignedDriverId: 'driver-other',
      },
    ]),
  );
  await render(<ShipmentsScreen />);
  await screen.findByText(
    'This consignment is no longer assigned to this Driver. Refresh work.',
  );
  expect(screen.queryByText('Consignment: OTHER')).toBeNull();
});
