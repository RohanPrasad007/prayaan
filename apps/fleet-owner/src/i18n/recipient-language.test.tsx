import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { VtLanguageProvider } from '@vt/i18n/react';
import { LanguageSelector } from '@vt/ui/components/language-selector';
import { RecipientLanguagePreference } from '@vt/ui/components/recipient-language';

it('saves email preference only on explicit action, retaining the pending language and hiding previous-account feedback', async () => {
  let finish!: () => void;
  const save = vi.fn(
    () =>
      new Promise<{ language: 'hi' }>((resolve) => {
        finish = () => resolve({ language: 'hi' });
      }),
  );
  const storage = { getItem: async () => null, setItem: async () => {} };
  const view = (identity: string) => (
    <VtLanguageProvider storage={storage}>
      <LanguageSelector />
      <RecipientLanguagePreference identity={identity} save={save} />
    </VtLanguageProvider>
  );
  const { rerender } = render(view('account-A'));
  await waitFor(() =>
    expect(screen.getByTestId('vt-language-selector')).toBeVisible(),
  );
  fireEvent.change(screen.getByTestId('vt-language-selector'), {
    target: { value: 'hi' },
  });
  expect(save).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByRole('button', {
      name: 'ईमेल और सूचनाओं के लिए इस भाषा का उपयोग करें',
    }),
  );
  expect(save).toHaveBeenCalledExactlyOnceWith('hi');
  fireEvent.change(screen.getByTestId('vt-language-selector'), {
    target: { value: 'kn' },
  });
  expect(screen.getByRole('button')).toBeDisabled();
  expect(save).toHaveBeenCalledTimes(1);
  rerender(view('account-B'));
  await act(async () => finish());
  expect(
    screen.queryByText('ईमेल और सूचनाओं की भाषा सहेजी गई।'),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByText('ಇಮೇಲ್ ಮತ್ತು ಎಚ್ಚರಿಕೆಯ ಭಾಷೆ ಉಳಿಸಲಾಗಿದೆ.'),
  ).not.toBeInTheDocument();
});

it('shows localized retry guidance without provider details or automatic retries', async () => {
  const save = vi.fn().mockRejectedValue(new Error('private provider details'));
  render(
    <VtLanguageProvider
      storage={{ getItem: async () => 'kn', setItem: async () => {} }}
    >
      <RecipientLanguagePreference identity="account-A" save={save} />
    </VtLanguageProvider>,
  );
  fireEvent.click(
    await screen.findByRole('button', {
      name: 'ಇಮೇಲ್‌ಗಳು ಮತ್ತು ಎಚ್ಚರಿಕೆಗಳಿಗೆ ಈ ಭಾಷೆ ಬಳಸಿ',
    }),
  );
  expect(await screen.findByRole('alert')).not.toHaveTextContent(
    'private provider',
  );
  expect(save).toHaveBeenCalledExactlyOnceWith('kn');
});

it('does not claim a saved preference when the API echoes a different language', async () => {
  const save = vi.fn().mockResolvedValue({ language: 'en' });
  render(
    <VtLanguageProvider
      storage={{ getItem: async () => 'hi', setItem: async () => {} }}
    >
      <RecipientLanguagePreference identity="account-A" save={save} />
    </VtLanguageProvider>,
  );
  fireEvent.click(
    await screen.findByRole('button', {
      name: 'ईमेल और सूचनाओं के लिए इस भाषा का उपयोग करें',
    }),
  );
  await screen.findByRole('alert');
  expect(
    screen.queryByText('ईमेल और सूचनाओं की भाषा सहेजी गई।'),
  ).not.toBeInTheDocument();
  expect(save).toHaveBeenCalledExactlyOnceWith('hi');
});
