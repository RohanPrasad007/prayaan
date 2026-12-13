import { ApiError } from './apiError';

let generation = 0;
export const fleetSessionGeneration = () => generation;
export function retireFleetRequests(): void {
  generation++;
}
export function assertFleetSession(expected: number): void {
  if (expected !== generation)
    throw new ApiError({
      message:
        'Fleet session changed. Resolve the current account before retrying; the previous action outcome may need checking.',
      status: 0,
      code: 'UNKNOWN_ERROR',
      backendCode: 'FLEET_SESSION_CHANGED',
    });
}

/** Only this portal's navigation drafts; never clear another app's storage. */
export function clearFleetNavigationDrafts(): void {
  try {
    const keys = Array.from({ length: sessionStorage.length }, (_, i) =>
      sessionStorage.key(i),
    );
    for (const key of keys)
      if (key?.startsWith('fleet-navigation:')) sessionStorage.removeItem(key);
  } catch {
    /* Storage is optional. Protected views also unmount at the boundary. */
  }
}
