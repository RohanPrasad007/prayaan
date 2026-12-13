import '@testing-library/jest-dom/vitest';
import { webcrypto } from 'node:crypto';
if (!globalThis.crypto?.subtle)
  Object.defineProperty(globalThis, 'crypto', {
    value: webcrypto,
    configurable: true,
  });

// JSDOM has no layout observer; shared Radix checkbox primitives subscribe to it.
// Browser/device checks remain responsible for actual measured layout behavior.
globalThis.ResizeObserver ??= class implements ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};
