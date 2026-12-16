import { useState } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { VtDocumentMetadata } from '@vt/i18n/react';
import { LanguageSelector } from '@vt/ui/components/language-selector';
import { FleetLanguageProvider } from '@/app/language-provider';
import { FleetAuthLanguage } from '@/components/auth/FleetAuthLanguage';
import { BRAND_CONFIG } from '@/config/brand';

beforeEach(() => {
  document.title = 'Original server title';
  document.documentElement.lang = 'en';
  const description = document.createElement('meta');
  description.name = 'description';
  description.content = 'Original server description';
  document.head.append(description);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  document.head.innerHTML = '';
  document.documentElement.lang = 'en';
});

it('one root language owner survives auth/portal switches without changing original records or making requests', async () => {
  const fetch = vi.spyOn(globalThis, 'fetch');
  function Surface() {
    const [auth, setAuth] = useState(true);
    return (
      <FleetLanguageProvider>
        <input aria-label="Original record" defaultValue="Original name_123" />
        <button onClick={() => setAuth((value) => !value)}>
          Switch surface
        </button>
        {auth ? (
          <FleetAuthLanguage>
            <p>Auth surface</p>
          </FleetAuthLanguage>
        ) : (
          <>
            <LanguageSelector />
            <main lang="en">Original English page</main>
          </>
        )}
      </FleetLanguageProvider>
    );
  }
  const view = render(<Surface />);
  const field = screen.getByRole('textbox', { name: 'Original record' });
  fireEvent.change(field, { target: { value: 'Original edited record_456' } });
  await act(async () => {
    fireEvent.change(screen.getByTestId('vt-language-selector'), {
      target: { value: 'kn' },
    });
  });
  await waitFor(() => expect(document.documentElement.lang).toBe('kn-IN'));
  expect(document.title).toBe(`${BRAND_CONFIG.name} ಫ್ಲೀಟ್`);
  fireEvent.click(screen.getByRole('button', { name: 'Switch surface' }));
  expect(document.documentElement.lang).toBe('kn-IN');
  expect(screen.getByRole('main')).toHaveAttribute('lang', 'en');
  await act(async () => {
    fireEvent.change(screen.getByTestId('vt-language-selector'), {
      target: { value: 'hi' },
    });
  });
  fireEvent.click(screen.getByRole('button', { name: 'Switch surface' }));
  expect(document.documentElement.lang).toBe('hi-IN');
  expect(document.title).toBe(`${BRAND_CONFIG.name} फ़्लीट`);
  expect(field).toHaveValue('Original edited record_456');
  expect(fetch).not.toHaveBeenCalled();
  expect(localStorage.getItem('vt_language')).toBe('hi');
  view.unmount();
  expect(document.documentElement.lang).toBe('en');
  expect(document.title).toBe('Original server title');
});

it('represents late head and body metadata without touching robots, framework nodes or original source records', async () => {
  const view = render(
    <VtDocumentMetadata
      title="Localized app title"
      description="Localized description"
    />,
  );
  const source = document.createElement('input');
  source.value = 'Original source_123';
  const robots = document.createElement('meta');
  robots.name = 'robots';
  robots.content = 'noindex,nofollow';
  document.head.append(robots);
  document.body.append(source);
  const streamed = document.createElement('meta');
  streamed.name = 'description';
  streamed.content = 'Late framework fallback';
  document.body.append(streamed);
  document.title = 'Late streamed server title';
  await waitFor(() => expect(document.title).toBe('Localized app title'));
  await waitFor(() => expect(streamed.content).toBe('Localized description'));
  expect(streamed.parentNode).toBe(document.body);
  expect(robots.content).toBe('noindex,nofollow');
  expect(source.value).toBe('Original source_123');
  streamed.content = 'Another streamed fallback';
  await waitFor(() => expect(streamed.content).toBe('Localized description'));
  view.unmount();
  source.remove();
  streamed.remove();
});

it('disconnects metadata observation and restores the initial title/description when unmounted', async () => {
  const disconnect = vi.spyOn(MutationObserver.prototype, 'disconnect');
  const view = render(
    <VtDocumentMetadata
      title="Localized app title"
      description="Localized description"
    />,
  );
  expect(document.querySelector('meta[name="description"]')).toHaveAttribute(
    'content',
    'Localized description',
  );
  view.unmount();
  expect(disconnect).toHaveBeenCalledOnce();
  expect(document.title).toBe('Original server title');
  expect(document.querySelector('meta[name="description"]')).toHaveAttribute(
    'content',
    'Original server description',
  );
  document.title = 'New owner title';
  await act(async () => {
    await Promise.resolve();
  });
  expect(document.title).toBe('New owner title');
});
