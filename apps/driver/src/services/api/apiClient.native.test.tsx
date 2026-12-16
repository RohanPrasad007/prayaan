import { MobileHttpClient } from './apiClient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ACTIVE_DRIVER_KEY } from './sessionIdentity';
import { readCredentials, writeCookie, writeToken } from './credentialStorage';
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('./credentialStorage', () => ({
  readCredentials: jest.fn(async () => ({
    cookie: null,
    token: 'synthetic-token',
  })),
  writeCookie: jest.fn(),
  writeToken: jest.fn(),
  clearCredentials: jest.fn(),
}));
const originalFetch = globalThis.fetch;
it('revokes enrollment and pending responses without erasing credentials, then permits verified restoration', async () => {
  const client = new MobileHttpClient();
  await client.init();
  await client.acceptDriverIdentity('driver-a');
  const generation = client.getSessionGeneration();
  await client.invalidateDriverIdentity(generation);
  expect(client.getVerifiedDriverId()).toBeNull();
  expect(await AsyncStorage.getItem(ACTIVE_DRIVER_KEY)).toBeNull();
  expect(client.getToken()).toBe('synthetic-token');
  expect(() => client.assertSessionGeneration(generation)).toThrow(
    'Driver account changed',
  );
  await client.acceptDriverIdentity('driver-b');
  await expect(
    client.invalidateDriverIdentity(generation),
  ).rejects.toMatchObject({ code: 'DRIVER_SESSION_CHANGED' });
  expect(client.getVerifiedDriverId()).toBe('driver-b');
  expect(await AsyncStorage.getItem(ACTIVE_DRIVER_KEY)).toBe('driver-b');
});
beforeEach(() => jest.clearAllMocks());
afterEach(() => {
  globalThis.fetch = originalFetch;
});
it('downloads authenticated same-origin PDFs and rejects non-document paths', async () => {
  const fetcher = jest.fn(async () => ({
    ok: true,
    headers: new Headers({ 'content-type': 'application/pdf' }),
    arrayBuffer: async () =>
      Uint8Array.from(
        Array.from('%PDF-1.7\nfixture\n%%EOF').map((c) => c.charCodeAt(0)),
      ).buffer,
  }));
  globalThis.fetch = fetcher as any;
  const client = new MobileHttpClient();
  expect(
    await client.getPdfBytes(
      '/api/v1/trips/trip/consignments/cargo/epod/proof/pdf',
    ),
  ).toHaveLength(22);
  const options = fetcher.mock.calls[0] as any[];
  expect(options[1].headers.get('Authorization')).toBe(
    'Bearer synthetic-token',
  );
  expect(options[1].redirect).toBe('error');
  await expect(
    client.getPdfBytes('https://other.test/private.pdf'),
  ).rejects.toThrow('Untrusted');
  expect(fetcher).toHaveBeenCalledTimes(1);
});
it('does not cache HTML/JSON errors or truncated PDF data', async () => {
  const fetcher = jest
    .fn()
    .mockResolvedValueOnce({
      ok: true,
      headers: new Headers({ 'content-type': 'text/html' }),
    })
    .mockResolvedValueOnce({
      ok: true,
      headers: new Headers({ 'content-type': 'application/pdf' }),
      arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer,
    });
  globalThis.fetch = fetcher;
  const client = new MobileHttpClient();
  await expect(
    client.getPdfBytes('/api/v1/trips/trip/document-packet/pdf'),
  ).rejects.toThrow('Invalid');
  await expect(
    client.getPdfBytes('/api/v1/trips/trip/document-packet/pdf'),
  ).rejects.toThrow('Invalid');
});
it('rejects a response that stops after the PDF header', async () => {
  globalThis.fetch = jest.fn(async () => ({
    ok: true,
    headers: new Headers({ 'content-type': 'application/pdf' }),
    arrayBuffer: async () => new Uint8Array([37, 80, 68, 70, 45, 49]).buffer,
  })) as any;
  await expect(
    new MobileHttpClient().getPdfBytes(
      '/api/v1/trips/trip/document-packet/pdf',
    ),
  ).rejects.toThrow('incomplete');
});

const jsonResponse = (data: unknown, cookie?: string) => ({
  ok: true,
  status: 200,
  headers: new Headers(cookie ? { 'set-cookie': cookie } : {}),
  json: async () => data,
});
it('forces Driver scope and never manufactures a legacy cookie from a bearer', async () => {
  const fetcher = jest
    .fn()
    .mockResolvedValue(jsonResponse({ data: { ok: true } }));
  globalThis.fetch = fetcher;
  const client = new MobileHttpClient();
  await client.get('/api/v1/driver/dashboard', {
    headers: { 'X-VT-App': 'vendor' },
  });
  const options = fetcher.mock.calls[0][1];
  expect(options.headers.get('X-VT-App')).toBe('driver');
  expect(options.headers.get('Authorization')).toBe('Bearer synthetic-token');
  expect(options.headers.get('Cookie')).toBeNull();
  expect(options.credentials).toBe('omit');
});
it.each([
  '/api/auth/driver/sign-in/email-otp',
  '/api/auth/driver/judge-sign-in',
])(
  'captures only Driver cookies and tokens from successful scoped sign-in: %s',
  async (path) => {
    globalThis.fetch = jest
      .fn()
      .mockResolvedValue(
        jsonResponse(
          { token: 'new-driver' },
          'vt-driver.session_token=signed-cookie; Path=/; HttpOnly',
        ),
      );
    const client = new MobileHttpClient();
    await client.post(path, {
      email: 'fixture@example.test',
      otp: '000000',
    });
    const options = jest.mocked(globalThis.fetch).mock.calls[0][1]!;
    expect(new Headers(options.headers).get('Authorization')).toBeNull();
    expect(client.getCookie()).toBe('vt-driver.session_token=signed-cookie');
    expect(client.getToken()).toBe('new-driver');
    await client.saveCookie('vt-vendor.session_token=vendor; Path=/');
    await client.saveCookie('better-auth.session_token=legacy; Path=/');
    expect(client.getCookie()).toBe('vt-driver.session_token=signed-cookie');
    expect(writeCookie).toHaveBeenCalledTimes(1);
  },
);
it('discards a delayed sign-in body after logout without saving its token', async () => {
  let finish!: (value: unknown) => void;
  let started!: () => void;
  const reading = new Promise<void>((resolve) => {
    started = resolve;
  });
  globalThis.fetch = jest.fn().mockResolvedValue({
    ...jsonResponse(null),
    json: () => {
      started();
      return new Promise((resolve) => {
        finish = resolve;
      });
    },
  });
  const client = new MobileHttpClient();
  const result = client.post('/api/auth/driver/sign-in/email-otp', {});
  const rejected = expect(result).rejects.toMatchObject({
    code: 'DRIVER_SESSION_CHANGED',
  });
  await reading;
  await client.clearCookie();
  await client.saveToken('replacement-driver');
  finish({ token: 'late-old-token' });
  await rejected;
  expect(client.getToken()).toBe('replacement-driver');
  expect(writeToken).not.toHaveBeenCalledWith('late-old-token');
});
it('does not resurrect credentials from an old initialization', async () => {
  let finish!: (value: { cookie: null; token: string }) => void;
  jest.mocked(readCredentials).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const client = new MobileHttpClient();
  const init = client.init();
  const rejected = expect(init).rejects.toMatchObject({
    code: 'DRIVER_SESSION_CHANGED',
  });
  await Promise.resolve();
  const clearing = client.clearCookie();
  finish({ cookie: null, token: 'old-token' });
  await rejected;
  await clearing;
  expect(client.getToken()).toBeNull();
});
it('refuses queued writes before enrollment and after a different Driver is verified', async () => {
  globalThis.fetch = jest.fn().mockResolvedValue(jsonResponse({ data: {} }));
  const client = new MobileHttpClient();
  await expect(
    client.post(
      '/api/v1/driver/trips/trip/start',
      {},
      { expectedDriverId: 'driver-a' },
    ),
  ).rejects.toMatchObject({ code: 'DRIVER_SESSION_CHANGED' });
  await client.acceptDriverIdentity('driver-a');
  await client.post(
    '/api/v1/driver/trips/trip/start',
    {},
    { expectedDriverId: 'driver-a' },
  );
  await client.clearCookie();
  await client.acceptDriverIdentity('driver-b');
  await expect(
    client.post(
      '/api/v1/driver/trips/trip/start',
      {},
      { expectedDriverId: 'driver-a' },
    ),
  ).rejects.toMatchObject({ code: 'DRIVER_SESSION_CHANGED' });
  expect(globalThis.fetch).toHaveBeenCalledTimes(1);
});
