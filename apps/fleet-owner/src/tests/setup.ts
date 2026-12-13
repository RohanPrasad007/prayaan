import '@testing-library/jest-dom/vitest';
import { beforeEach } from 'vitest';
import { localStore } from '@/data';

// In Node 22+, globalThis.localStorage exists natively but is uninitialized without --localstorage-file,
// shadowing jsdom's window.localStorage. Polyfill/bind globalThis.localStorage to jsdom's storage.
if (typeof window !== 'undefined') {
  let mockStore: Record<string, string> = {};

  const localStoragePolyfill: Storage = {
    getItem: (key: string): string | null => mockStore[key] ?? null,
    setItem: (key: string, value: string): void => {
      mockStore[key] = String(value);
    },
    removeItem: (key: string): void => {
      delete mockStore[key];
    },
    clear: (): void => {
      mockStore = {};
    },
    key: (index: number): string | null =>
      Object.keys(mockStore)[index] ?? null,
    get length(): number {
      return Object.keys(mockStore).length;
    },
  };

  const activeStorage =
    window.localStorage && typeof window.localStorage.getItem === 'function'
      ? window.localStorage
      : localStoragePolyfill;

  try {
    Object.defineProperty(globalThis, 'localStorage', {
      value: activeStorage,
      writable: true,
      configurable: true,
      enumerable: true,
    });
  } catch {
    // Read-only environment fallback
  }

  try {
    Object.defineProperty(window, 'localStorage', {
      value: activeStorage,
      writable: true,
      configurable: true,
      enumerable: true,
    });
  } catch {
    // Read-only environment fallback
  }
}

// Reset test environment before each test
beforeEach(() => {
  if (
    typeof globalThis.localStorage !== 'undefined' &&
    typeof globalThis.localStorage.clear === 'function'
  ) {
    globalThis.localStorage.clear();
  }
  if (
    typeof window !== 'undefined' &&
    window.localStorage &&
    typeof window.localStorage.clear === 'function'
  ) {
    window.localStorage.clear();
  }
  try {
    localStore.clear();
  } catch {
    // localStore may not be initialized yet
  }
});
