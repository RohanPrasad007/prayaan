import { afterEach, expect, it, vi } from 'vitest';
import { HttpClient } from './httpClient';
import {
  retireFleetRequests,
  clearFleetNavigationDrafts,
} from './sessionBoundary';
afterEach(() => vi.unstubAllGlobals());

it('forces Fleet scope and credentials even if caller supplies another app', async () => {
  const fetcher = vi.fn<
    (input: RequestInfo | URL, init?: RequestInit) => Promise<unknown>
  >(async () => Response.json({ data: { ok: true } }));
  vi.stubGlobal('fetch', fetcher);
  await new HttpClient().get('/api/v1/me', {
    headers: { 'X-VT-App': 'vendor' },
    credentials: 'omit',
    cache: 'force-cache',
  });
  expect(fetcher.mock.calls[0]?.[1]).toMatchObject({
    credentials: 'include',
    cache: 'no-store',
  });
  expect((fetcher.mock.calls[0]?.[1] as RequestInit).headers).toBeInstanceOf(
    Headers,
  );
  expect(
    new Headers((fetcher.mock.calls[0]?.[1] as RequestInit).headers).get(
      'x-vt-app',
    ),
  ).toBe('fleet');
});
it.each(['json', 'blob', 'mutation'] as const)(
  'rejects a late %s result after a session boundary without automatic replay',
  async (kind) => {
    let release!: (value: unknown) => void;
    const body = new Promise((resolve) => {
      release = resolve;
    });
    const fetcher = vi.fn<
      (input: RequestInfo | URL, init?: RequestInit) => Promise<unknown>
    >(async () => ({
      ok: true,
      status: 200,
      json: () => body,
      blob: () => body,
    }));
    vi.stubGlobal('fetch', fetcher);
    const client = new HttpClient();
    const result =
      kind === 'mutation'
        ? client.post('/api/v1/vehicles', { plate: 'controlled' })
        : client.get('/api/v1/private', { responseType: kind });
    const rejected = expect(result).rejects.toMatchObject({
      backendCode: 'FLEET_SESSION_CHANGED',
      status: 0,
    });
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalledOnce());
    retireFleetRequests();
    release({ data: { old: true } });
    await rejected;
    expect(fetcher).toHaveBeenCalledOnce();
  },
);
it('clears only Fleet navigation drafts', () => {
  sessionStorage.setItem('fleet-navigation:/assignments', 'private');
  sessionStorage.setItem('vendor:cart', 'keep');
  clearFleetNavigationDrafts();
  expect(sessionStorage.getItem('fleet-navigation:/assignments')).toBeNull();
  expect(sessionStorage.getItem('vendor:cart')).toBe('keep');
});
