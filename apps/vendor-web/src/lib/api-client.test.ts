import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getActiveBusinessId,
  setActiveBusinessId,
  setAuthUser,
  vtFetch,
} from './api-client';
import {
  bindValidatedVendorScope,
  retireVendorRequests,
} from './session-boundary';
const business = '11111111-1111-4111-8111-111111111111';
beforeEach(() => {
  localStorage.clear();
  retireVendorRequests();
});
afterEach(() => vi.unstubAllGlobals());
describe('Vendor transport and business boundary', () => {
  it('does not authorize cached membership or an unscoped UUID', () => {
    setAuthUser({
      userId: 'old-user',
      businesses: [
        {
          id: business,
          kind: 'VENDOR',
          status: 'ACTIVE',
          capabilities: ['BUYER'],
        },
      ],
    });
    setActiveBusinessId(business);
    expect(getActiveBusinessId()).toBe('');
    bindValidatedVendorScope('current-user', business);
    expect(getActiveBusinessId()).toBe(business);
    retireVendorRequests();
    expect(getActiveBusinessId()).toBe('');
  });
  it('forces Vendor scope, credentials and no-store over caller values', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(Response.json({ data: { id: 'result' } }));
    vi.stubGlobal('fetch', fetch);
    await vtFetch('/api/v1/me', {
      headers: { 'X-VT-App': 'fleet' },
      cache: 'force-cache',
    });
    const init = fetch.mock.calls[0][1];
    expect(new Headers(init.headers).get('X-VT-App')).toBe('vendor');
    expect(init.credentials).toBe('include');
    expect(init.cache).toBe('no-store');
  });
  it('rejects a late mutation response when the session retires', async () => {
    let resolve!: (response: Response) => void;
    vi.stubGlobal(
      'fetch',
      vi.fn(
        () =>
          new Promise<Response>((done) => {
            resolve = done;
          }),
      ),
    );
    const request = vtFetch('/api/v1/orders', { method: 'POST' });
    retireVendorRequests();
    resolve(Response.json({ data: { id: 'old-order' } }));
    await expect(request).rejects.toMatchObject({
      code: 'VENDOR_SESSION_CHANGED',
    });
  });
  it('rejects a body that finishes after account replacement', async () => {
    let resolve!: (value: unknown) => void;
    const response = Response.json({ data: null });
    vi.spyOn(response, 'json').mockImplementation(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response));
    const request = vtFetch('/api/v1/me');
    await vi.waitFor(() => expect(resolve).toBeTypeOf('function'));
    retireVendorRequests();
    resolve({ data: { userId: 'obsolete' } });
    await expect(request).rejects.toMatchObject({
      code: 'VENDOR_SESSION_CHANGED',
    });
  });
});
