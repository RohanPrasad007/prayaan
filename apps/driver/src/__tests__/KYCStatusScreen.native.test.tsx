import React from 'react';
import { Alert, AppState, type AppStateStatus } from 'react-native';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  act,
} from '@testing-library/react-native';
import KYCStatusScreen from '../../app/(app)/kyc';
const mockReplace = jest.fn(),
  mockResolve = jest.fn(),
  mockTransition = jest.fn();
let mockState: any;
jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace, back: jest.fn() }),
}));
jest.mock('expo-image-picker', () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ granted: true })),
  launchImageLibraryAsync: jest.fn(async () => ({
    canceled: false,
    assets: [{ uri: 'file://test.jpg' }],
  })),
}));
jest.mock('@/src/stores/useAuthStore', () => {
  const useAuthStore = (select?: any) =>
    select ? select(mockState) : mockState;
  useAuthStore.getState = () => ({ ...mockState, resolveSession: mockResolve });
  return { useAuthStore };
});

it('foreground refresh is coalesced and leaves the current KYC view mounted', async () => {
  let listener: (state: AppStateStatus) => void = () => {};
  const subscription = jest
    .spyOn(AppState, 'addEventListener')
    .mockImplementation((_event, callback) => {
      listener = callback as typeof listener;
      return { remove: jest.fn() };
    });
  mockResolve.mockResolvedValue({ status: 'authenticated_kyc_pending' });
  try {
    await render(<KYCStatusScreen />);
    await waitFor(() =>
      expect(screen.getByText('Pending Admin Verification')).toBeTruthy(),
    );
    let finish: (value: unknown) => void = () => {};
    mockResolve.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    await act(async () => {
      listener('active');
      listener('active');
    });
    expect(mockResolve).toHaveBeenCalledTimes(2);
    expect(screen.queryByText('Checking document review status')).toBeNull();
    expect(screen.getByText('Pending Admin Verification')).toBeTruthy();
    await act(async () => {
      finish({ status: 'authenticated_kyc_pending' });
    });
    expect(mockResolve).toHaveBeenLastCalledWith({ background: true });
  } finally {
    subscription.mockRestore();
  }
});
jest.mock('@/src/components', () => {
  const { View, Text, TouchableOpacity } = jest.requireActual('react-native');
  const Frame = ({
    children,
    header,
    title,
    subtitle,
    label,
    statusBadge,
  }: any) => (
    <View>
      {header}
      {[title, subtitle, label, statusBadge].filter(Boolean).map((v, i) => (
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
    LoadingIndicator: Frame,
    ErrorState: ({ message, onRetry }: any) => (
      <View>
        <Text>{message}</Text>
        <TouchableOpacity onPress={onRetry}>
          <Text>Retry status</Text>
        </TouchableOpacity>
      </View>
    ),
    Button: ({ title, onPress, disabled }: any) => (
      <TouchableOpacity onPress={onPress} disabled={disabled}>
        <Text>{title}</Text>
      </TouchableOpacity>
    ),
  };
});
beforeEach(() => {
  jest.clearAllMocks();
  jest
    .spyOn(AppState, 'addEventListener')
    .mockImplementation(() => ({ remove: jest.fn() }));
  process.env.EXPO_PUBLIC_DEMO_KYC = 'false';
  mockState = {
    driver: { driverId: 'driver', kycStatus: 'submitted' },
    kycCase: {
      driverId: 'driver',
      caseId: 'case-driver',
      status: 'submitted',
      submittedAt: '2026-12-08T00:00:00Z',
    },
    updateKYCState: mockTransition,
  };
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
it('refreshes independent review through the server session without self-approving KYC', async () => {
  mockResolve.mockResolvedValue({ status: 'authenticated_kyc_pending' });
  const view = await render(<KYCStatusScreen />);
  await waitFor(() =>
    expect(screen.getAllByText(/Pending Admin Verification/)[0]).toBeTruthy(),
  );
  await fireEvent.press(screen.getByText('Refresh document status'));
  await waitFor(() => expect(mockResolve).toHaveBeenCalledTimes(2));
  expect(mockTransition).not.toHaveBeenCalled();
  mockState = {
    ...mockState,
    driver: {
      driverId: 'driver',
      kycStatus: 'approved',
      manualReviewReady: true,
    },
  };
  await view.rerender(<KYCStatusScreen />);
  await waitFor(() =>
    expect(mockReplace).toHaveBeenCalledWith('/(app)/(tabs)'),
  );
});
it('keeps the driver in review after refresh failure', async () => {
  mockResolve.mockResolvedValue({
    status: 'error',
    error: { message: 'Offline' },
  });
  await render(<KYCStatusScreen />);
  await waitFor(() => expect(screen.getByText('Offline')).toBeTruthy());
  mockResolve.mockResolvedValue({ status: 'authenticated_kyc_pending' });
  await fireEvent.press(screen.getByText('Refresh document status'));
  await waitFor(() =>
    expect(screen.getAllByText(/Pending Admin Verification/)[0]).toBeTruthy(),
  );
  expect(mockReplace).not.toHaveBeenCalled();
  expect(mockTransition).not.toHaveBeenCalled();
});

it('refreshes a closed upload and explains an existing approval without resubmitting', async () => {
  mockState.driver.kycStatus = 'pending';
  mockState.uploadKYCDocument = jest.fn(async () => {
    mockState.error = {
      code: 'KYC_CLOSED',
      message: 'KYC submission is not open',
    };
    return false;
  });
  mockState.submitKYC = jest.fn();
  mockResolve
    .mockResolvedValueOnce({ status: 'authenticated_kyc_pending' })
    .mockImplementationOnce(async () => {
      mockState.driver.kycStatus = 'approved';
      return { status: 'authenticated_approved' };
    });
  await render(<KYCStatusScreen />);
  await waitFor(() =>
    expect(screen.getAllByText('Gallery').length).toBeGreaterThan(0),
  );
  await fireEvent.press(screen.getAllByText('Gallery')[0]);
  await waitFor(() =>
    expect(mockReplace).toHaveBeenCalledWith('/(app)/(tabs)'),
  );
  expect(Alert.alert).not.toHaveBeenCalled();
  expect(mockResolve).toHaveBeenCalledTimes(2);
  expect(mockState.submitKYC).not.toHaveBeenCalled();
  expect(mockTransition).not.toHaveBeenCalled();
  expect(mockReplace).toHaveBeenCalledWith('/(app)/(tabs)');
});
it('does not expose upload controls when an already approved Driver opens KYC', async () => {
  mockState.driver.kycStatus = 'approved';
  mockResolve.mockResolvedValue({ status: 'authenticated_approved' });
  await render(<KYCStatusScreen />);
  await waitFor(() =>
    expect(mockReplace).toHaveBeenCalledWith('/(app)/(tabs)'),
  );
  expect(screen.queryAllByText('Gallery')).toHaveLength(0);
  expect(mockTransition).not.toHaveBeenCalled();
});

it('ignores the old demo flag: no skip or automatic approval exists', async () => {
  process.env.EXPO_PUBLIC_DEMO_KYC = 'true';
  mockResolve.mockResolvedValue({ status: 'authenticated_kyc_pending' });
  await render(<KYCStatusScreen />);
  await waitFor(() =>
    expect(
      screen.getAllByText(/Pending Admin Verification/).length,
    ).toBeGreaterThan(0),
  );
  expect(screen.queryByText(/SKIP|AUTO-APPROVAL ACTIVE|DEMO MODE/)).toBeNull();
  expect(mockTransition).not.toHaveBeenCalled();
});
