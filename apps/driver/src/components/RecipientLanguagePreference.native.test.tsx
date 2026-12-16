import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { RecipientLanguagePreference } from './RecipientLanguagePreference';
import { useDriverLanguage } from '@/src/i18n/driverLanguage';
import { mobileApi } from '@/src/services/api/apiClient';

jest.mock('@/src/services/api/apiClient', () => ({
  mobileApi: { patch: jest.fn() },
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

beforeEach(() => {
  jest.clearAllMocks();
  useDriverLanguage.setState({
    language: 'en',
    hydrated: true,
    saveError: false,
  });
});

it('saves only explicitly, locks duplicate presses and hides a previous-driver response', async () => {
  let finish!: (value: { language: string }) => void;
  jest.mocked(mobileApi.patch).mockReturnValue(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  const { rerender } = await render(
    <RecipientLanguagePreference identity="driver-A" />,
  );
  await act(async () => {
    await useDriverLanguage.getState().setLanguage('kn');
  });
  expect(mobileApi.patch).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText('ಇಮೇಲ್‌ಗಳು ಮತ್ತು ಎಚ್ಚರಿಕೆಗಳಿಗೆ ಈ ಭಾಷೆ ಬಳಸಿ'));
  expect(mobileApi.patch).toHaveBeenCalledWith('/api/v1/me/language', {
    language: 'kn',
  });
  await fireEvent.press(screen.getByText('ಇಮೇಲ್ ಮತ್ತು ಎಚ್ಚರಿಕೆಯ ಭಾಷೆ ಉಳಿಸಲಾಗುತ್ತಿದೆ…'));
  expect(mobileApi.patch).toHaveBeenCalledTimes(1);
  await rerender(<RecipientLanguagePreference identity="driver-B" />);
  await act(async () => {
    finish({ language: 'kn' });
  });
  expect(screen.queryByText('ಇಮೇಲ್ ಮತ್ತು ಎಚ್ಚರಿಕೆಯ ಭಾಷೆ ಉಳಿಸಲಾಗಿದೆ.')).toBeNull();
});

it('requires a matching saved language and never exposes technical provider text', async () => {
  useDriverLanguage.setState({ language: 'hi' });
  jest.mocked(mobileApi.patch).mockResolvedValue({ language: 'en' });
  await render(<RecipientLanguagePreference identity="driver-A" />);
  await fireEvent.press(
    screen.getByText('ईमेल और सूचनाओं के लिए इस भाषा का उपयोग करें'),
  );
  expect(
    screen.getByText('ईमेल और सूचनाओं की भाषा सहेजी नहीं जा सकी। फिर से प्रयास करें।'),
  ).toBeTruthy();
  expect(screen.queryByText('LANGUAGE_SAVE_UNCONFIRMED')).toBeNull();
  expect(mobileApi.patch).toHaveBeenCalledTimes(1);
});
