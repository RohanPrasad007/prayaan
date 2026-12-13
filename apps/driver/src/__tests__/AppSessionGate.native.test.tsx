import React from 'react';
import {
  render,
  screen,
  waitFor,
  cleanup,
} from '@testing-library/react-native';
import AppLayout from '../../app/(app)/_layout';
import { useAuthStore } from '@/src/stores/useAuthStore';
import {
  authRepository,
  driverRepository,
  syncRepository,
} from '@/src/repositories';
import { createSuccess, createError } from '@/src/models/common';

jest.mock('@/src/repositories', () => ({
  authRepository: {
    getCurrentSession: jest.fn(),
    getAuthenticatedDriver: jest.fn(),
    signOut: jest.fn(),
  },
  driverRepository: { getKYCStatus: jest.fn() },
  syncRepository: { batchReplayRetryable: jest.fn(async () => {}) },
}));
jest.mock('@/src/services/pushNotificationService', () => ({
  PushNotificationService: { registerDevice: jest.fn(async () => {}) },
}));
jest.mock('expo-router', () => {
  const { Text } = require('react-native');
  const Stack = () => <Text>Current trip route</Text>;
  Stack.Screen = function MockStackScreen() {
    return null;
  };
  return { Stack, Redirect: ({ href }: any) => <Text>{href}</Text> };
});
jest.mock('@/src/components', () => {
  const { View, Text } = require('react-native');
  return {
    ScreenWrapper: ({ children }: any) => <View>{children}</View>,
    LoadingIndicator: ({ label }: any) => <Text>{label}</Text>,
    ErrorState: ({ title, message }: any) => (
      <Text>
        {title}: {message}
      </Text>
    ),
  };
});
beforeEach(() => {
  jest.clearAllMocks();
  useAuthStore.setState({
    session: null,
    driver: null,
    resolutionStatus: 'idle',
    error: null,
  });
  jest
    .mocked(driverRepository.getKYCStatus)
    .mockResolvedValue(createSuccess(null as any));
});
afterEach(async () => {
  await cleanup();
});
it('waits for cold-route restoration before mounting the current trip or replaying operations', async () => {
  let finish!: (value: any) => void;
  jest.mocked(authRepository.getCurrentSession).mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  jest
    .mocked(authRepository.getAuthenticatedDriver)
    .mockResolvedValue(
      createSuccess({ driverId: 'a', kycStatus: 'approved' } as any),
    );
  await render(<AppLayout />);
  expect(screen.getByText('Restoring Driver profile')).toBeTruthy();
  expect(screen.queryByText('Current trip route')).toBeNull();
  expect(syncRepository.batchReplayRetryable).not.toHaveBeenCalled();
  finish(createSuccess({ driverId: 'a', expiresAt: '2099-01-01T00:00:00Z' }));
  await waitFor(() =>
    expect(screen.getByText('Current trip route')).toBeTruthy(),
  );
  expect(syncRepository.batchReplayRetryable).toHaveBeenCalled();
});
it('shows a connection error instead of a pending KYC screen when restoration fails', async () => {
  jest
    .mocked(authRepository.getCurrentSession)
    .mockResolvedValue(createError('NETWORK', 'Offline', true));
  await render(<AppLayout />);
  await waitFor(() =>
    expect(
      screen.getByText(/Could not restore your Driver profile: Offline/),
    ).toBeTruthy(),
  );
  expect(screen.queryByText('Current trip route')).toBeNull();
  expect(syncRepository.batchReplayRetryable).not.toHaveBeenCalled();
});
