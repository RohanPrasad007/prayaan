import { APP_CONFIG } from '@/src/constants/config';
import type { Result } from '@/src/models/common';
import type { LocationPoint } from '@/src/models/trip';

type LocationDependencies = {
  capture: (tripId: string) => Promise<Result<LocationPoint>>;
  record: (point: LocationPoint) => Promise<Result<void>>;
  onPhase?: (phase: 'permission' | 'acquiring' | 'uploading') => void;
};

// A queued result is only returned after the repository durably saves the fix.
// Rejections and storage errors must never replace the last known location.
export async function refreshTripLocation(
  tripId: string,
  deps: LocationDependencies,
) {
  deps.onPhase?.('acquiring');
  const captured = await deps.capture(tripId);
  if (!captured.success) return { title: 'GPS Notice', error: captured.error };
  deps.onPhase?.('uploading');
  const recorded = await deps.record(captured.data);
  if (recorded.success) return { point: captured.data, queued: false };
  if (recorded.error.code === 'QUEUED_OFFLINE') {
    return {
      point: captured.data,
      queued: true,
      message: recorded.error.message,
    };
  }
  return { title: 'GPS Upload Failed', error: recorded.error };
}

// The visible upload action may be the driver's first permission request.
export async function refreshTripLocationWithPermission(
  tripId: string,
  deps: LocationDependencies & {
    checkPermission: () => Promise<boolean>;
    requestPermission: () => Promise<Result<boolean>>;
  },
) {
  deps.onPhase?.('permission');
  if (!(await deps.checkPermission())) {
    const permission = await deps.requestPermission();
    if (!permission.success)
      return { title: 'Location permission required', error: permission.error };
    if (!permission.data)
      return {
        title: 'Location permission required',
        error: {
          code: 'ERR_LOCATION_DENIED',
          message: `Allow location access for ${APP_CONFIG.BRAND_NAME} Driver to upload your position to Fleet. Location access in Google Maps does not grant access to ${APP_CONFIG.BRAND_NAME} Driver.`,
          retryable: false,
          timestamp: new Date().toISOString(),
        },
      };
  }
  return refreshTripLocation(tripId, deps);
}
