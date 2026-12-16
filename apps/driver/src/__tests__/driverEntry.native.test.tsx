import React from 'react';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import SignIn from '../../app/(auth)/sign-in';
import { authRepository } from '@/src/repositories';
import { useAuthStore } from '@/src/stores/useAuthStore';
import { useDriverLanguage } from '@/src/i18n/driverLanguage';
import { hindiCopy } from '@/src/i18n/catalog';
const mockReplace = jest.fn(),
  mockBegin = jest.fn(),
  mockResolve = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace, back: jest.fn() }),
}));
jest.mock(
  'lucide-react-native',
  () => new Proxy({}, { get: () => () => null }),
);
jest.mock('@/src/components/ui/PrayaanBrand', () => ({
  PrayaanLogoMark: () => null,
}));
jest.mock('@/src/components/layout/ScreenWrapper', () => ({
  ScreenWrapper: ({ children, header }: any) => {
    const { View } = require('react-native');
    return (
      <View>
        {header}
        {children}
      </View>
    );
  },
}));
jest.mock('@/src/stores/useAuthStore', () => ({
  useAuthStore: {
    getState: () => ({ beginSignIn: mockBegin, resolveSession: mockResolve }),
  },
}));
jest.mock('@/src/repositories', () => ({
  authRepository: {
    requestOTP: jest.fn(),
    verifyOTP: jest.fn(),
    setActivationCode: jest.fn(),
  },
}));
const challenge = {
  success: true,
  data: { challengeId: 'challenge-a', maskedEmail: 'dr***@example.test' },
};
beforeEach(() => {
  jest.clearAllMocks();
  useDriverLanguage.setState({ language: 'en', hydrated: true });
  (authRepository.requestOTP as jest.Mock).mockResolvedValue(challenge);
  (authRepository.verifyOTP as jest.Mock).mockResolvedValue({
    success: true,
    data: {},
  });
  mockResolve.mockResolvedValue({ targetRoute: '/(app)/kyc' });
});
async function enterEmail() {
  await fireEvent.changeText(
    screen.getByLabelText('Registered Email Address'),
    'driver@example.test',
  );
}
async function request() {
  await enterEmail();
  await fireEvent.press(
    screen.getByRole('button', { name: 'Send email code' }),
  );
  await screen.findByLabelText('Email sign-in code');
}
it('keeps Fleet activation distinct, requires all 32 hex characters and pastes the full email code into one field', async () => {
  await render(<SignIn />);
  await enterEmail();
  await fireEvent.press(
    screen.getByRole('button', {
      name: 'New Driver? Activate with Fleet code',
    }),
  );
  expect(screen.getByText(/Fleet activation uses 32/)).toBeTruthy();
  const activation = screen.getByLabelText(
    'Fleet Activation Code (32-character Hex)',
  );
  await fireEvent.changeText(activation, '123456');
  expect(
    screen.getByRole('button', { name: 'Send email code' }),
  ).toBeDisabled();
  await fireEvent.changeText(activation, 'abcdef0123456789abcdef0123456789');
  await fireEvent.press(
    screen.getByRole('button', { name: 'Send email code' }),
  );
  const code = await screen.findByLabelText('Email sign-in code');
  expect(authRepository.setActivationCode).toHaveBeenLastCalledWith(
    'ABCDEF0123456789ABCDEF0123456789',
  );
  expect(code.props.autoComplete).toBe('one-time-code');
  expect(code.props.keyboardType).toBe('number-pad');
  expect(code.props.maxLength).toBeGreaterThanOrEqual(6);
  expect(screen.getByRole('button', { name: 'Sign in' })).toBeDisabled();
  await fireEvent.changeText(code, '123 456');
  expect(screen.getByDisplayValue('123456')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
  await waitFor(() =>
    expect(authRepository.verifyOTP).toHaveBeenCalledWith(
      'challenge-a',
      'driver@example.test',
      '123456',
    ),
  );
  expect(mockReplace).toHaveBeenCalledWith('/(app)/kyc');
});
it('preserves a rejected activation draft and does not describe every failure as authorization denial', async () => {
  (authRepository.requestOTP as jest.Mock).mockResolvedValue({
    success: false,
    error: {
      message:
        'Invalid or expired activation code. Please check with your fleet owner.',
    },
  });
  await render(<SignIn />);
  await enterEmail();
  await fireEvent.press(
    screen.getByRole('button', {
      name: 'New Driver? Activate with Fleet code',
    }),
  );
  await fireEvent.changeText(
    screen.getByLabelText('Fleet Activation Code (32-character Hex)'),
    'A'.repeat(32),
  );
  await fireEvent.press(
    screen.getByRole('button', { name: 'Send email code' }),
  );
  await screen.findByText('Could not sign in');
  expect(screen.getByDisplayValue('A'.repeat(32))).toBeTruthy();
  expect(screen.queryByText('ACCESS NOT AUTHORIZED')).toBeNull();
});
it('holds resend during cooldown, clears the old challenge on Change and sends no request when choosing language', async () => {
  await render(<SignIn />);
  await request();
  expect(screen.getByRole('button', { name: /Resend Code/ })).toBeDisabled();
  await fireEvent.press(screen.getByRole('radio', { name: 'हिन्दी' }));
  expect(screen.getByLabelText(hindiCopy['Email sign-in code'])).toBeTruthy();
  expect(authRepository.requestOTP).toHaveBeenCalledTimes(1);
  await fireEvent.press(screen.getByRole('radio', { name: 'English' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Change' }));
  expect(screen.queryByLabelText('Email sign-in code')).toBeNull();
  expect(screen.getByDisplayValue('driver@example.test')).toBeTruthy();
  expect(authRepository.verifyOTP).not.toHaveBeenCalled();
});
it('ignores a late verification result after the screen retires', async () => {
  let finish!: (value: any) => void;
  (authRepository.verifyOTP as jest.Mock).mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const view = await render(<SignIn />);
  await request();
  await fireEvent.changeText(
    screen.getByLabelText('Email sign-in code'),
    '123456',
  );
  await act(async () => {
    void fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
  });
  await waitFor(() =>
    expect(authRepository.verifyOTP).toHaveBeenCalledTimes(1),
  );
  await view.unmount();
  await act(async () => finish({ success: true, data: {} }));
  expect(useAuthStore.getState().resolveSession).not.toHaveBeenCalled();
  expect(mockReplace).not.toHaveBeenCalled();
});

it('prevents duplicate code requests and freezes the credential draft while the request is in flight', async () => {
  let finish!: (value: any) => void;
  (authRepository.requestOTP as jest.Mock).mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  await render(<SignIn />);
  await enterEmail();
  const button = screen.getByRole('button', { name: 'Send email code' });
  await act(async () => {
    void fireEvent.press(button);
    void fireEvent.press(button);
  });
  await waitFor(() =>
    expect(authRepository.requestOTP).toHaveBeenCalledTimes(1),
  );
  expect(screen.getByLabelText('Registered Email Address').props.editable).toBe(
    false,
  );
  await act(async () => finish(challenge));
  await screen.findByLabelText('Email sign-in code');
  expect(authRepository.setActivationCode).toHaveBeenLastCalledWith(null);
});
