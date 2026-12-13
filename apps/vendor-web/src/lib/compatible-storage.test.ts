import { beforeEach, expect, it, vi } from 'vitest';
import { readAppValue, removeAppValue } from './compatible-storage';
beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});
it('preserves an uncertain payment retry key when moving the app namespace', () => {
  const key = 'prayaan_demo_advance_attempt:business:order:neft';
  localStorage.setItem(key.replace('prayaan', 'vt'), 'same-operation-key');
  expect(readAppValue(key)).toBe('same-operation-key');
  expect(localStorage.getItem(key)).toBe('same-operation-key');
  expect(localStorage.getItem(key.replace('prayaan', 'vt'))).toBeNull();
});
it('prefers current values and removes both namespaces at logout', () => {
  localStorage.setItem('vt_auth_user', 'old-person');
  localStorage.setItem('prayaan_auth_user', 'current-person');
  expect(readAppValue('prayaan_auth_user')).toBe('current-person');
  removeAppValue('prayaan_auth_user');
  expect(readAppValue('prayaan_auth_user')).toBeNull();
});
it('retains the legacy attempt if new storage cannot be written', () => {
  localStorage.setItem('vt_demo_advance_attempt:x', 'stable-key');
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw Error('Storage full');
  });
  expect(readAppValue('prayaan_demo_advance_attempt:x')).toBe('stable-key');
  expect(localStorage.getItem('vt_demo_advance_attempt:x')).toBe('stable-key');
});
