import {
  act as languageAct,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { useDriverLanguage as languageStore } from '@/src/i18n/driverLanguage';
import { notificationPresentation } from '@/src/i18n/notificationPresentation';
import { poolRouteNotificationVariants } from '@/src/i18n/notificationCopy';
import type { InAppNotification } from '@/src/models/notification';
import React from 'react';
import { Alert } from 'react-native';

import Alerts from '../../app/(app)/(tabs)/alerts';
import { notificationRepository } from '@/src/repositories';
jest.mock('@/src/services/api/apiClient', () => ({
  mobileApi: { get: jest.fn() },
}));
const mockPush = jest.fn();
jest.mock('lucide-react-native', () => ({
  Bell: () => null,
  Truck: () => null,
  FileText: () => null,
  AlertTriangle: () => null,
  CreditCard: () => null,
  CheckCheck: () => null,
  Clock: () => null,
  Info: () => null,
  CheckCircle2: () => null,
}));
const mockDriver = { driverId: 'driver' };
jest.mock('@/src/stores/useAuthStore', () => {
  const useAuthStore = (select: any) => select({ driver: mockDriver });
  useAuthStore.getState = () => ({ driver: mockDriver });
  return { useAuthStore };
});
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
  useFocusEffect: (effect: any) =>
    jest.requireActual('react').useEffect(effect, [effect]),
}));
jest.mock('@/src/repositories', () => ({
  notificationRepository: {
    getNotifications: jest.fn(),
    markAsRead: jest.fn(),
    markAllAsRead: jest.fn(),
  },
}));
jest.mock('@/src/components', () => {
  const { View, Text, TouchableOpacity } = jest.requireActual('react-native');
  const Frame = ({ children, header, title, message, label }: any) => (
    <View>
      {header}
      {[title, message, label].filter(Boolean).map((v, i) => (
        <Text key={i}>{v}</Text>
      ))}
      {children}
    </View>
  );
  return {
    ScreenWrapper: Frame,
    Header: Frame,
    Card: Frame,
    Badge: Frame,
    EmptyState: Frame,
    ErrorState: Frame,
    LoadingIndicator: Frame,
    Button: ({ title, onPress, disabled }: any) => (
      <TouchableOpacity onPress={onPress} disabled={disabled}>
        <Text>{title}</Text>
      </TouchableOpacity>
    ),
  };
});
const notification = {
  driverId: 'driver',
  notificationId: 'n',
  type: 'general',
  title: 'Pickup ready',
  body: 'Seller is ready',
  priority: 'normal',
  createdAt: '2026-12-08T00:00:00Z',
  target: { kind: 'trip', id: '550e8400-e29b-41d4-a716-446655440001' },
} satisfies InAppNotification;
beforeEach(() => {
  jest.clearAllMocks();
  mockDriver.driverId = 'driver';
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  (notificationRepository.getNotifications as jest.Mock).mockResolvedValue({
    success: true,
    data: [notification],
  });
  (notificationRepository.markAsRead as jest.Mock).mockResolvedValue({
    success: true,
  });
});
it('an actual alert tap marks read and opens the explicit trip even when display type is general', async () => {
  await render(<Alerts />);
  await waitFor(() => expect(screen.getByText('Pickup ready')).toBeTruthy());
  await fireEvent.press(screen.getByText('Pickup ready'));
  await waitFor(() =>
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/(app)/trip/active',
      params: { tripId: notification.target.id },
    }),
  );
  expect(notificationRepository.markAsRead).toHaveBeenCalledWith('n');
});
it('missing destination gives guidance instead of opening an unrelated active trip', async () => {
  (notificationRepository.getNotifications as jest.Mock).mockResolvedValue({
    success: true,
    data: [
      { ...notification, target: undefined, readAt: '2026-12-08T00:00:00Z' },
    ],
  });
  await render(<Alerts />);
  await waitFor(() => expect(screen.getByText('Pickup ready')).toBeTruthy());
  await fireEvent.press(screen.getByText('Pickup ready'));
  await waitFor(() =>
    expect(Alert.alert).toHaveBeenCalledWith(
      'Alert destination unavailable',
      expect.stringContaining('no supported destination'),
    ),
  );
  expect(mockPush).not.toHaveBeenCalled();
  expect(notificationRepository.markAsRead).not.toHaveBeenCalled();
});
it('read failure remains visible but does not prevent opening a valid destination', async () => {
  (notificationRepository.markAsRead as jest.Mock).mockResolvedValue({
    success: false,
    error: { message: 'Offline' },
  });
  await render(<Alerts />);
  await waitFor(() => expect(screen.getByText('Pickup ready')).toBeTruthy());
  await fireEvent.press(screen.getByText('Pickup ready'));
  await waitFor(() => expect(mockPush).toHaveBeenCalled());
  expect(Alert.alert).toHaveBeenCalledWith(
    'Could not mark alert as read',
    'Offline',
  );
});

it('keeps notification selection, original business text and account read-one behavior in Hindi', async () => {
  await languageAct(() =>
    languageStore.setState({ language: 'hi', hydrated: true }),
  );
  try {
    await render(<Alerts />);
    await screen.findByText('Pickup ready');
    expect(screen.getByText('सूचनाएँ और अलर्ट')).toBeTruthy();
    await fireEvent.press(screen.getByText('Pickup ready'));
    await waitFor(() =>
      expect(notificationRepository.markAsRead).toHaveBeenCalledWith('n'),
    );
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/(app)/trip/active',
      params: { tripId: notification.target.id },
    });
  } finally {
    await languageAct(() => languageStore.setState({ language: 'en' }));
  }
});

it.each(Object.values(poolRouteNotificationVariants))(
  'localizes the exact pooled route notice $title and preserves custom text',
  async (variant) => {
    await languageAct(() =>
      languageStore.setState({ language: 'hi', hydrated: true }),
    );
    try {
      const localized = notificationPresentation({
        ...notification,
        eventKind: 'POOL_ROUTE_UPDATED',
        title: variant.title,
        body: variant.body,
      });
      expect(localized.title).not.toBe(variant.title);
      expect(localized.body).not.toBe(variant.body);
      expect(localized.original).toBe(false);
      const custom = notificationPresentation({
        ...notification,
        eventKind: 'POOL_ROUTE_UPDATED',
        title: variant.title,
        body: 'Dispatcher-specific instructions for this cargo',
      });
      expect(custom.body).toBe(
        'Dispatcher-specific instructions for this cargo',
      );
      expect(custom.original).toBe(true);
    } finally {
      await languageAct(() => languageStore.setState({ language: 'en' }));
    }
  },
);

it('labels an explicit trip destination as View trip even when its display type is general', async () => {
  await render(<Alerts />);
  await screen.findByText('Pickup ready');
  expect(screen.getByText('VIEW TRIP →')).toBeTruthy();
  expect(screen.getByText('Unread')).toBeTruthy();
});

it('clears old alert state on account switch and discards its late read', async () => {
  let finish!: (value: unknown) => void;
  (notificationRepository.getNotifications as jest.Mock).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const view = await render(<Alerts />);
  await waitFor(() =>
    expect(notificationRepository.getNotifications).toHaveBeenCalledTimes(1),
  );
  mockDriver.driverId = 'new-driver';
  (notificationRepository.getNotifications as jest.Mock).mockResolvedValue({
    success: true,
    data: [
      {
        ...notification,
        driverId: 'new-driver',
        notificationId: 'new',
        title: 'New account notice',
      },
    ],
  });
  await view.rerender(<Alerts />);
  await screen.findByText('New account notice');
  await languageAct(async () => {
    finish({ success: true, data: [notification] });
  });
  expect(screen.queryByText('Pickup ready')).toBeNull();
  expect(screen.getByText('New account notice')).toBeTruthy();
});
