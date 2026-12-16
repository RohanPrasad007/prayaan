import React from 'react';
import {
  render,
  screen,
  fireEvent,
  waitFor,
} from '@testing-library/react-native';
import SignInScreen from '../../../app/(auth)/sign-in';
import { signInJudgeDriver } from './judgeSignIn';
import { authRepository } from '@/src/repositories';
const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace }),
}));
jest.mock('./judgeSignIn', () => ({ signInJudgeDriver: jest.fn() }));
jest.mock('@/src/repositories', () => ({
  authRepository: { requestOTP: jest.fn(), setActivationCode: jest.fn() },
}));
jest.mock('@/src/stores/useAuthStore', () => ({
  useAuthStore: { getState: () => ({ beginSignIn: jest.fn() }) },
}));
jest.mock('@/src/i18n/copy', () => ({
  driverCopy: (value: string) => value,
  driverError: (value: string) => value,
  useAppLanguage: () => 'en',
}));
jest.mock('@/src/components/LanguageSelector', () => ({
  LanguageSelector: () => null,
}));
jest.mock('@/src/components/layout/ScreenWrapper', () => ({
  ScreenWrapper: ({ children }: any) => children,
}));
jest.mock('@/src/components/layout/Header', () => ({ Header: () => null }));
jest.mock('@/src/components/ui/PrayaanBrand', () => ({
  PrayaanLogoMark: () => null,
}));
jest.mock('@/src/components/ui/Card', () => ({
  Card: ({ children }: any) => children,
}));
jest.mock('@/src/components/ui/TextInput', () => ({
  TextInput: ({ value, onChangeText }: any) => {
    const mockCreateElement = require('react').createElement,
      { TextInput } = require('react-native');
    return mockCreateElement(TextInput, {
      testID: 'email',
      value,
      onChangeText,
    });
  },
}));
jest.mock('@/src/components/ui/Button', () => ({
  Button: ({ title, onPress, disabled }: any) => {
    const mockCreateElement = require('react').createElement,
      { Pressable, Text } = require('react-native');
    return mockCreateElement(
      Pressable,
      { accessibilityRole: 'button', onPress, disabled },
      mockCreateElement(Text, null, title),
    );
  },
}));
beforeEach(() => jest.clearAllMocks());
it('uses the normal Driver email form to sign in directly without OTP', async () => {
  jest.mocked(signInJudgeDriver).mockResolvedValue('/(tabs)');
  await render(<SignInScreen />);
  await fireEvent.changeText(
    screen.getByTestId('email'),
    'driver@judge.prayaan.invalid',
  );
  await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
  await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/(tabs)'));
  expect(signInJudgeDriver).toHaveBeenCalledWith(
    'driver@judge.prayaan.invalid',
  );
  expect(authRepository.requestOTP).not.toHaveBeenCalled();
});
it('keeps ordinary Driver email on OTP', async () => {
  jest.mocked(authRepository.requestOTP).mockResolvedValue({
    success: false,
    error: { code: 'TEST', message: 'not sent', retryable: true },
  } as any);
  await render(<SignInScreen />);
  await fireEvent.changeText(
    screen.getByTestId('email'),
    'ordinary@example.com',
  );
  await fireEvent.press(
    screen.getByRole('button', { name: 'Send email code' }),
  );
  expect(authRepository.requestOTP).toHaveBeenCalledWith(
    'ordinary@example.com',
  );
  expect(signInJudgeDriver).not.toHaveBeenCalled();
});
it('does not navigate or request OTP when demo sign-in fails', async () => {
  jest
    .mocked(signInJudgeDriver)
    .mockRejectedValue(new Error('not provisioned'));
  await render(<SignInScreen />);
  await fireEvent.changeText(
    screen.getByTestId('email'),
    'driver@judge.prayaan.invalid',
  );
  await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Continue' })).toBeTruthy(),
  );
  expect(mockReplace).not.toHaveBeenCalled();
  expect(authRepository.requestOTP).not.toHaveBeenCalled();
});
