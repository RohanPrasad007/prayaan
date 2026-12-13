import { clearTripDocumentCache } from '@/src/services/tripDocumentPacket';
import { ACTIVE_DRIVER_KEY } from './sessionIdentity';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { requireOptionalNativeModule } from 'expo';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { ApiAuthRepository } from './ApiAuthRepository';
import { MobileHttpClient, mobileApi } from './apiClient';
import {
  clearCredentials,
  readCredentials,
  LEGACY_COOKIE_STORAGE_KEY,
  LEGACY_TOKEN_STORAGE_KEY,
  SECURE_COOKIE_STORAGE_KEY,
  SECURE_TOKEN_STORAGE_KEY,
  SECURE_STORAGE_UPDATE_MESSAGE,
} from './credentialStorage';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('expo', () => ({ requireOptionalNativeModule: jest.fn() }));
jest.mock('./sessionIdentity', () => ({
  ACTIVE_DRIVER_KEY: 'active-driver-test',
}));

const mockSecureStore = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(
    async (key: string) => mockSecureStore.get(key) ?? null,
  ),
  setItemAsync: jest.fn(async (key: string, value: string) => {
    mockSecureStore.set(key, value);
  }),
  deleteItemAsync: jest.fn(async (key: string) => {
    mockSecureStore.delete(key);
  }),
}));

const originalPlatformOs = Platform.OS;

beforeEach(async () => {
  jest.clearAllMocks();
  (requireOptionalNativeModule as jest.Mock).mockReturnValue({});
  mockSecureStore.clear();
  await AsyncStorage.clear();
  Object.defineProperty(Platform, 'OS', {
    configurable: true,
    value: 'android',
  });
});

afterAll(() => {
  Object.defineProperty(Platform, 'OS', {
    configurable: true,
    value: originalPlatformOs,
  });
});

it('persists native credentials in SecureStore without leaving secrets in AsyncStorage and restores across restart', async () => {
  const client = new MobileHttpClient();
  await client.saveCookie(
    'vt-driver.session_token=tok_native_123; Path=/; HttpOnly',
  );
  await client.saveToken('tok_native_123');

  expect(mockSecureStore.get(SECURE_COOKIE_STORAGE_KEY)).toBe(
    'vt-driver.session_token=tok_native_123',
  );
  expect(mockSecureStore.get(SECURE_TOKEN_STORAGE_KEY)).toBe('tok_native_123');
  expect(await AsyncStorage.getItem(LEGACY_COOKIE_STORAGE_KEY)).toBeNull();
  expect(await AsyncStorage.getItem(LEGACY_TOKEN_STORAGE_KEY)).toBeNull();

  // Simulated app restart with a fresh MobileHttpClient instance
  const restarted = new MobileHttpClient();
  await restarted.init();
  expect(restarted.getCookie()).toBe('vt-driver.session_token=tok_native_123');
  expect(restarted.getToken()).toBe('tok_native_123');
});

it('migrates legacy AsyncStorage credentials to SecureStore on upgrade and deletes insecure duplicates', async () => {
  await AsyncStorage.setItem(
    LEGACY_COOKIE_STORAGE_KEY,
    'better-auth.session_token=legacy_tok_999',
  );
  await AsyncStorage.setItem(LEGACY_TOKEN_STORAGE_KEY, 'legacy_tok_999');

  const upgraded = new MobileHttpClient();
  await upgraded.init();

  expect(upgraded.getCookie()).toBe('better-auth.session_token=legacy_tok_999');
  expect(upgraded.getToken()).toBe('legacy_tok_999');
  expect(mockSecureStore.get(SECURE_COOKIE_STORAGE_KEY)).toBe(
    'better-auth.session_token=legacy_tok_999',
  );
  expect(mockSecureStore.get(SECURE_TOKEN_STORAGE_KEY)).toBe('legacy_tok_999');
  expect(await AsyncStorage.getItem(LEGACY_COOKIE_STORAGE_KEY)).toBeNull();
  expect(await AsyncStorage.getItem(LEGACY_TOKEN_STORAGE_KEY)).toBeNull();
});

it('retains a legacy credential for retry if SecureStore rejects its migration', async () => {
  await AsyncStorage.setItem(LEGACY_TOKEN_STORAGE_KEY, 'legacy_tok_retry');
  (SecureStore.setItemAsync as jest.Mock).mockRejectedValueOnce(
    new Error('secure storage unavailable'),
  );

  const client = new MobileHttpClient();
  await client.init();

  expect(client.getToken()).toBeNull();
  expect(await AsyncStorage.getItem(LEGACY_TOKEN_STORAGE_KEY)).toBe(
    'legacy_tok_retry',
  );

  const retried = new MobileHttpClient();
  await retried.init();
  expect(retried.getToken()).toBe('legacy_tok_retry');
  expect(await AsyncStorage.getItem(LEGACY_TOKEN_STORAGE_KEY)).toBeNull();
});

it('clears stored credentials from both SecureStore and legacy AsyncStorage on sign-out or expiry', async () => {
  mockSecureStore.set(SECURE_COOKIE_STORAGE_KEY, 'cookie-val');
  mockSecureStore.set(SECURE_TOKEN_STORAGE_KEY, 'token-val');
  await AsyncStorage.setItem(LEGACY_COOKIE_STORAGE_KEY, 'cookie-val');
  await AsyncStorage.setItem(LEGACY_TOKEN_STORAGE_KEY, 'token-val');

  const client = new MobileHttpClient();
  await client.init();
  await client.clearCookie();

  expect(client.getCookie()).toBeNull();
  expect(client.getToken()).toBeNull();
  expect(mockSecureStore.has(SECURE_COOKIE_STORAGE_KEY)).toBe(false);
  expect(mockSecureStore.has(SECURE_TOKEN_STORAGE_KEY)).toBe(false);
  expect(await AsyncStorage.getItem(LEGACY_COOKIE_STORAGE_KEY)).toBeNull();
  expect(await AsyncStorage.getItem(LEGACY_TOKEN_STORAGE_KEY)).toBeNull();
});

it('preserves web storage behavior without calling native SecureStore', async () => {
  Object.defineProperty(Platform, 'OS', {
    configurable: true,
    value: 'web',
  });

  const webClient = new MobileHttpClient();
  await webClient.saveToken('web_tok_456');

  expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
  expect(await AsyncStorage.getItem(LEGACY_TOKEN_STORAGE_KEY)).toBe(
    'web_tok_456',
  );

  const reloadedWeb = new MobileHttpClient();
  await reloadedWeb.init();
  expect(SecureStore.getItemAsync).not.toHaveBeenCalled();
  expect(reloadedWeb.getToken()).toBe('web_tok_456');
});

it('opens without a native SecureStore module and leaves legacy credentials for migration on a newer build', async () => {
  (requireOptionalNativeModule as jest.Mock).mockReturnValue(null);
  await AsyncStorage.setItem(LEGACY_TOKEN_STORAGE_KEY, 'existing-legacy-token');

  const client = new MobileHttpClient();
  await client.init();

  expect(client.getToken()).toBeNull();
  expect(client.getCookie()).toBeNull();
  expect(SecureStore.getItemAsync).not.toHaveBeenCalled();

  await client.saveToken('memory-only');
  expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
  expect(await AsyncStorage.getItem(LEGACY_TOKEN_STORAGE_KEY)).toBe(
    'existing-legacy-token',
  );
});

it('blocks both OTP steps before contacting the API on a build without SecureStore', async () => {
  (requireOptionalNativeModule as jest.Mock).mockReturnValue(null);
  const request = jest.spyOn(mobileApi, 'post');
  try {
    const auth = new ApiAuthRepository();
    const expected = {
      success: false,
      error: {
        code: 'DRIVER_BUILD_UPDATE_REQUIRED',
        message: SECURE_STORAGE_UPDATE_MESSAGE,
      },
    };
    await expect(auth.requestOTP('driver@example.com')).resolves.toMatchObject(
      expected,
    );
    await expect(
      auth.verifyOTP('challenge', 'driver@example.com', '123456'),
    ).resolves.toMatchObject(expected);
    expect(request).not.toHaveBeenCalled();
  } finally {
    request.mockRestore();
  }
});

// Cache cleanup is separate from authentication persistence and can fail independently.
jest.mock('@/src/services/tripDocumentPacket', () => ({
  clearTripDocumentCache: jest.fn(async () => {}),
}));
it('still deletes secure credentials and driver scope when document cleanup fails', async () => {
  await AsyncStorage.setItem(ACTIVE_DRIVER_KEY, 'driver-a');
  mockSecureStore.set(SECURE_TOKEN_STORAGE_KEY, 'synthetic-token');
  mockSecureStore.set(SECURE_COOKIE_STORAGE_KEY, 'synthetic-cookie');
  (clearTripDocumentCache as jest.Mock).mockRejectedValueOnce(
    new Error('Cache unavailable'),
  );
  await expect(clearCredentials()).resolves.toBeUndefined();
  expect(SecureStore.deleteItemAsync).toHaveBeenCalledTimes(4);
  expect(mockSecureStore.size).toBe(0);
  expect(await AsyncStorage.getItem(ACTIVE_DRIVER_KEY)).toBeNull();
});

it('migrates old secure credentials and clears every copy so sign-out cannot resurrect them', async () => {
  mockSecureStore.set('vt.auth_cookie', 'vt-driver.session_token=old');
  mockSecureStore.set('vt.auth_token', 'old-token');
  await expect(readCredentials()).resolves.toEqual({
    cookie: 'vt-driver.session_token=old',
    token: 'old-token',
  });
  expect(mockSecureStore.get(SECURE_TOKEN_STORAGE_KEY)).toBe('old-token');
  expect(mockSecureStore.has('vt.auth_token')).toBe(false);
  await clearCredentials();
  await expect(readCredentials()).resolves.toEqual({
    cookie: null,
    token: null,
  });
});

it('keeps encrypted legacy credentials usable when the namespace copy fails', async () => {
  mockSecureStore.set('vt.auth_token', 'secure-original');
  await AsyncStorage.setItem(LEGACY_TOKEN_STORAGE_KEY, 'stale-plain-token');
  (SecureStore.setItemAsync as jest.Mock).mockRejectedValueOnce(
    Error('disk full'),
  );
  expect((await readCredentials()).token).toBe('secure-original');
  expect(mockSecureStore.get('vt.auth_token')).toBe('secure-original');
  expect(mockSecureStore.has(SECURE_TOKEN_STORAGE_KEY)).toBe(false);
  expect((await readCredentials()).token).toBe('secure-original');
  expect(mockSecureStore.get(SECURE_TOKEN_STORAGE_KEY)).toBe('secure-original');
});

it('does not lose a durable new secure value when legacy deletion fails', async () => {
  mockSecureStore.set('vt.auth_token', 'secure-original');
  (SecureStore.deleteItemAsync as jest.Mock).mockRejectedValueOnce(
    Error('cleanup failed'),
  );
  expect((await readCredentials()).token).toBe('secure-original');
  expect(mockSecureStore.get(SECURE_TOKEN_STORAGE_KEY)).toBe('secure-original');
  expect((await readCredentials()).token).toBe('secure-original');
});

it('does not overwrite unreadable secure state with an old plaintext credential', async () => {
  mockSecureStore.set(SECURE_TOKEN_STORAGE_KEY, 'current-token');
  await AsyncStorage.setItem(LEGACY_TOKEN_STORAGE_KEY, 'stale-plain-token');
  (SecureStore.getItemAsync as jest.Mock)
    .mockRejectedValueOnce(Error('locked'))
    .mockRejectedValueOnce(Error('locked'));
  expect(await readCredentials()).toEqual({ cookie: null, token: null });
  expect(mockSecureStore.get(SECURE_TOKEN_STORAGE_KEY)).toBe('current-token');
  expect(await AsyncStorage.getItem(LEGACY_TOKEN_STORAGE_KEY)).toBe(
    'stale-plain-token',
  );
  expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
});

it('attempts all credential namespaces even if one deletion fails', async () => {
  mockSecureStore.set('vt.auth_cookie', 'old-cookie');
  mockSecureStore.set('vt.auth_token', 'old-token');
  (SecureStore.deleteItemAsync as jest.Mock).mockRejectedValueOnce(
    Error('one key failed'),
  );
  await clearCredentials();
  expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('vt.auth_cookie');
  expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('vt.auth_token');
  expect(mockSecureStore.size).toBe(0);
});

it('finishes logout after a delayed secure migration without restoring old credentials', async () => {
  mockSecureStore.set('vt.auth_token', 'old-secure-token');
  let release!: () => void;
  let entered!: () => void;
  const started = new Promise<void>((resolve) => {
    entered = resolve;
  });
  const pause = new Promise<void>((resolve) => {
    release = resolve;
  });
  (SecureStore.setItemAsync as jest.Mock).mockImplementationOnce(
    async (key: string, value: string) => {
      entered();
      await pause;
      mockSecureStore.set(key, value);
    },
  );
  const restoring = readCredentials();
  await started;
  const logout = clearCredentials();
  release();
  await restoring;
  await logout;
  expect(await readCredentials()).toEqual({ cookie: null, token: null });
  expect(mockSecureStore.size).toBe(0);
});
