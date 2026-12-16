import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useRef, useState, type ReactNode } from 'react';
import { VtLanguageProvider, useVtLanguage } from '@vt/i18n/react';
import { flattenCatalog } from '@vt/i18n';
import {
  useWorkflowError,
  useWorkflowPresentation,
  useWorkflowMessages,
} from './workflow-messages';
import { workflowResources, workflowSourceKeys } from './workflows';

describe('Fleet workflow locale boundaries', () => {
  it('keeps standalone shared presentation deterministic without persistence', () => {
    const { result } = renderHook(() => useWorkflowPresentation());
    expect(result.current('Original customer [name].')).toBe(
      'Original customer [name].',
    );
  });

  it('changes language without remounting form drafts, business identity or pending work', async () => {
    const storage = {
      getItem: vi.fn(async () => null),
      setItem: vi.fn(async () => {}),
    };
    const wrapper = ({ children }: { children: ReactNode }) => (
      <VtLanguageProvider storage={storage}>{children}</VtLanguageProvider>
    );
    const pending = Promise.resolve('original-request');
    const { result } = renderHook(
      () => {
        const language = useVtLanguage();
        const [draft, setDraft] = useState('Original [gate].');
        const identity = useRef({ business: 'business-A', request: pending });
        return {
          ...language,
          draft,
          setDraft,
          identity: identity.current,
          text: useWorkflowPresentation(),
          error: useWorkflowError(),
        };
      },
      { wrapper },
    );
    await waitFor(() => expect(result.current.hydrated).toBe(true));
    const identity = result.current.identity;
    const pendingFeedback = result.current.text;
    const pendingError = result.current.error;
    act(() => result.current.setDraft('Edited customer gate'));
    for (const language of ['hi', 'kn', 'en'] as const) {
      await act(async () => {
        await result.current.setLanguage(language);
      });
      expect(result.current.identity).toBe(identity);
      expect(result.current.identity.request).toBe(pending);
      expect(result.current.draft).toBe('Edited customer gate');
      if (language !== 'en') {
        expect(pendingFeedback('Retry')).not.toBe('Retry');
        expect(
          pendingError({
            message: 'Unregistered provider text',
            code: 'RETRY_REQUIRED',
          }),
        ).toBe(
          result.current.error({
            message: 'Unregistered provider text',
            code: 'RETRY_REQUIRED',
          }),
        );
      }
      expect(result.current.text('Customer-authored [source].')).toBe(
        'Customer-authored [source].',
      );
    }
    expect(storage.getItem).toHaveBeenCalledTimes(1);
    expect(storage.setItem).toHaveBeenCalledTimes(3);
  });

  it('matches punctuation literally and preserves inserted source values in translated templates', async () => {
    const source = Object.keys(workflowSourceKeys).find(
      (value) =>
        value.includes('{{v0}}') &&
        /[.()?+]/.test(value) &&
        [...value.matchAll(/\{\{(\w+)\}\}/g)].every(
          (match) => match[1] === 'v0',
        ),
    );
    expect(source).toBeDefined();
    const originalValue = 'Original [Gate]+(A). ₹42';
    const message = source!.split('{{v0}}').join(originalValue);
    const wrapper = ({ children }: { children: ReactNode }) => (
      <VtLanguageProvider
        storage={{ getItem: async () => 'kn', setItem: async () => {} }}
      >
        {children}
      </VtLanguageProvider>
    );
    const { result } = renderHook(
      () => ({
        ...useVtLanguage(),
        text: useWorkflowPresentation(),
        error: useWorkflowError(),
      }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.language).toBe('kn'));
    expect(result.current.text(message)).toContain(originalValue);
    expect(result.current.text(message)).not.toBe(message);
    const error = Object.freeze({
      message: 'Unregistered private server details',
      code: 'RETRY_REQUIRED',
    });
    expect(result.current.error(error)).not.toContain(error.message);
    expect(result.current.error(error)).toContain('RETRY_REQUIRED');
    expect(error.message).toBe('Unregistered private server details');
    expect(
      result.current.error({ message: error.message, code: '<script>' }),
    ).not.toContain('<script>');
  });

  it('ships every workflow key and interpolation placeholder in each bundled locale', () => {
    const base = flattenCatalog(workflowResources.en.vtFleetWorkflows);
    for (const locale of ['hi', 'kn'] as const) {
      const resource = flattenCatalog(
        workflowResources[locale].vtFleetWorkflows,
      );
      expect(Object.keys(resource).sort()).toEqual(Object.keys(base).sort());
      for (const [key, value] of Object.entries(base)) {
        expect(resource[key].trim()).not.toBe('');
        const tokens = (text: string) =>
          [...text.matchAll(/\{\{\w+\}\}/g)].map((match) => match[0]).sort();
        expect(tokens(resource[key])).toEqual(tokens(value));
      }
    }
  });
});

if (false) {
  const messages = null as unknown as ReturnType<typeof useWorkflowMessages>;
  messages('meeaf4c7926f8', { v0: 'original-vehicle-id' });
  // @ts-expect-error every registered interpolation parameter is required
  messages('meeaf4c7926f8');
  // @ts-expect-error unknown catalogue keys must not silently fall back
  messages('unregisteredWorkflowMessage');
}
