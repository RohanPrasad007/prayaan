import { ACTIVE_DRIVER_KEY } from './sessionIdentity';
import { clearTripDocumentCache } from '@/src/services/tripDocumentPacket';
import AsyncStorage from '@/src/storage/compatible-storage';
import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

export const LEGACY_COOKIE_STORAGE_KEY = '@prayaan:auth_cookie';
export const LEGACY_TOKEN_STORAGE_KEY = '@prayaan:auth_token';

// expo-secure-store keys only allow alphanumeric characters, '.', '-', and '_'.
export const SECURE_COOKIE_STORAGE_KEY = 'prayaan.auth_cookie';
export const SECURE_TOKEN_STORAGE_KEY = 'prayaan.auth_token';

export interface StoredCredentials {
  cookie: string | null;
  token: string | null;
}

function isWebPlatform(): boolean {
  return Platform.OS === 'web';
}

export const SECURE_STORAGE_UPDATE_MESSAGE =
  'This Driver build is missing secure storage. Install the latest Driver build to sign in.';

function hasNativeSecureStore(): boolean {
  return requireOptionalNativeModule('ExpoSecureStore') != null;
}

export function isCredentialStorageAvailable(): boolean {
  return isWebPlatform() || hasNativeSecureStore();
}

function loadSecureStore(): typeof import('expo-secure-store') | null {
  if (!hasNativeSecureStore()) return null;
  // Importing the public package eagerly would throw in pre-SecureStore APKs.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('expo-secure-store');
}

async function readSecureValue(
  store: typeof import('expo-secure-store'),
  key: string,
): Promise<string | null> {
  const current = await store.getItemAsync(key);
  if (current !== null) return current;
  const old = key.replace(/^prayaan\./, 'vt.');
  const value = await store.getItemAsync(old);
  if (value !== null) {
    try {
      await store.setItemAsync(key, value);
    } catch {
      // The original value is already encrypted. Keep using it and retry the
      // namespace copy on a later launch; never replace it with a stale plain copy.
      return value;
    }
    try {
      await store.deleteItemAsync(old);
    } catch {
      // The current encrypted copy is durable. Failed legacy cleanup must not
      // turn a valid session into an apparent missing credential.
    }
  }
  return value;
}

async function removeLegacyKeys(): Promise<void> {
  try {
    await AsyncStorage.removeItem(LEGACY_COOKIE_STORAGE_KEY);
  } catch {
    // Best-effort cleanup
  }
  try {
    await AsyncStorage.removeItem(LEGACY_TOKEN_STORAGE_KEY);
  } catch {
    // Best-effort cleanup
  }
}

async function readStoredCredentials(): Promise<StoredCredentials> {
  if (isWebPlatform()) {
    try {
      const [cookie, token] = await Promise.all([
        AsyncStorage.getItem(LEGACY_COOKIE_STORAGE_KEY),
        AsyncStorage.getItem(LEGACY_TOKEN_STORAGE_KEY),
      ]);
      return { cookie, token };
    } catch {
      return { cookie: null, token: null };
    }
  }

  const secureStore = loadSecureStore();
  if (!secureStore) return { cookie: null, token: null };

  let cookie: string | null = null;
  let token: string | null = null;
  let cookieReadable = true;
  let tokenReadable = true;

  try {
    cookie = await readSecureValue(secureStore, SECURE_COOKIE_STORAGE_KEY);
  } catch {
    cookie = null;
    cookieReadable = false;
  }
  try {
    token = await readSecureValue(secureStore, SECURE_TOKEN_STORAGE_KEY);
  } catch {
    token = null;
    tokenReadable = false;
  }

  // Upgrade path: migrate any legacy AsyncStorage credentials to SecureStore
  // and immediately remove the insecure AsyncStorage copies.
  let legacyCookie: string | null = null;
  let legacyToken: string | null = null;
  try {
    legacyCookie = await AsyncStorage.getItem(LEGACY_COOKIE_STORAGE_KEY);
    legacyToken = await AsyncStorage.getItem(LEGACY_TOKEN_STORAGE_KEY);
  } catch {
    legacyCookie = null;
    legacyToken = null;
  }

  if (legacyCookie && !cookie && cookieReadable) {
    try {
      await secureStore.setItemAsync(SECURE_COOKIE_STORAGE_KEY, legacyCookie);
      cookie = legacyCookie;
    } catch {
      // Keep the legacy copy so a later launch can retry the migration.
    }
  }

  if (legacyToken && !token && tokenReadable) {
    try {
      await secureStore.setItemAsync(SECURE_TOKEN_STORAGE_KEY, legacyToken);
      token = legacyToken;
    } catch {
      // Keep the legacy copy so a later launch can retry the migration.
    }
  }

  if (legacyCookie !== null && cookie !== null) {
    try {
      await AsyncStorage.removeItem(LEGACY_COOKIE_STORAGE_KEY);
    } catch {
      // Best-effort cleanup after secure persistence succeeds.
    }
  }
  if (legacyToken !== null && token !== null) {
    try {
      await AsyncStorage.removeItem(LEGACY_TOKEN_STORAGE_KEY);
    } catch {
      // Best-effort cleanup after secure persistence succeeds.
    }
  }

  return { cookie, token };
}

async function persistToken(token: string): Promise<void> {
  if (isWebPlatform()) {
    await AsyncStorage.setItem(LEGACY_TOKEN_STORAGE_KEY, token);
    return;
  }
  const secureStore = loadSecureStore();
  if (!secureStore) throw new Error(SECURE_STORAGE_UPDATE_MESSAGE);
  await secureStore.setItemAsync(SECURE_TOKEN_STORAGE_KEY, token);
  try {
    await AsyncStorage.removeItem(LEGACY_TOKEN_STORAGE_KEY);
  } catch {
    // Best-effort cleanup
  }
}

async function persistCookie(cookie: string): Promise<void> {
  if (isWebPlatform()) {
    await AsyncStorage.setItem(LEGACY_COOKIE_STORAGE_KEY, cookie);
    return;
  }
  const secureStore = loadSecureStore();
  if (!secureStore) throw new Error(SECURE_STORAGE_UPDATE_MESSAGE);
  await secureStore.setItemAsync(SECURE_COOKIE_STORAGE_KEY, cookie);
  try {
    await AsyncStorage.removeItem(LEGACY_COOKIE_STORAGE_KEY);
  } catch {
    // Best-effort cleanup
  }
}

async function deleteStoredCredentials(): Promise<void> {
  try {
    await clearTripDocumentCache();
  } catch {
    /* Cache I/O must never prevent credential deletion. */
  }
  try {
    await AsyncStorage.removeItem(ACTIVE_DRIVER_KEY);
  } catch {
    /* Continue clearing secure credentials. */
  }
  const secureStore = isWebPlatform() ? null : loadSecureStore();
  if (secureStore) {
    for (const key of [
      SECURE_COOKIE_STORAGE_KEY,
      'vt.auth_cookie',
      SECURE_TOKEN_STORAGE_KEY,
      'vt.auth_token',
    ]) {
      try {
        await secureStore.deleteItemAsync(key);
      } catch {
        // Attempt every namespace even when a separate key cannot be removed.
      }
    }
  }
  await removeLegacyKeys();
}

// Secure migration, writes and logout share one queue: a delayed encrypted-key
// copy must not persist old credentials after logout has completed.
let credentialWork: Promise<unknown> = Promise.resolve();
function credentialOperation<T>(operation: () => Promise<T>): Promise<T> {
  const result = credentialWork.then(operation);
  credentialWork = result.catch(() => {});
  return result;
}
export function readCredentials(): Promise<StoredCredentials> {
  return credentialOperation(readStoredCredentials);
}
export function writeToken(token: string): Promise<void> {
  return credentialOperation(() => persistToken(token));
}
export function writeCookie(cookie: string): Promise<void> {
  return credentialOperation(() => persistCookie(cookie));
}
export function clearCredentials(): Promise<void> {
  return credentialOperation(deleteStoredCredentials);
}
