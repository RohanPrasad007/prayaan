let generation = 0;
let logoutPending = false;
const listeners = new Set<(reason: string) => void>();
const slot = 'vt:admin:logout-pending';
export const adminGeneration = () => generation;
export function adminLogoutPending() {
  if (logoutPending) return true;
  try {
    return sessionStorage.getItem(slot) === '1';
  } catch {
    return false;
  }
}
export function retireAdminSession(reason: string, notify = true) {
  generation++;
  if (notify) for (const listener of listeners) listener(reason);
}
export function subscribeAdminSession(listener: (reason: string) => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export function beginAdminLogout() {
  logoutPending = true;
  try {
    sessionStorage.setItem(slot, '1');
    sessionStorage.removeItem('vt:admin:pending-email');
  } catch {
    /* In-memory boundary still applies. */
  }
  retireAdminSession('logout');
}
export function acceptAdminLogin() {
  logoutPending = false;
  try {
    sessionStorage.removeItem(slot);
    sessionStorage.removeItem('vt:admin:pending-email');
  } catch {
    /* Optional hint. */
  }
  retireAdminSession('login', false);
}
export function assertAdminGeneration(expected: number) {
  if (generation !== expected)
    throw new Error(
      'Admin identity changed. Reload the current workspace; the earlier action may need reconciliation.',
    );
}
