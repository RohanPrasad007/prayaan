import type * as Location from 'expo-location';
import { validCoordinates } from './tripNavigation';
export const GPS_FIX_TIMEOUT_MS = 20_000;
export const GPS_FIX_MAX_AGE_MS = 15_000;
const noFix =
  'Location is on, but no fresh GPS fix was received. Keep this screen open, update the device location and try again.';
/** Foreground-only bounded capture. Stale callbacks never become new telemetry. */
export function freshDevicePosition(
  location: Pick<typeof Location, 'watchPositionAsync' | 'Accuracy'>,
): Promise<Location.LocationObject> {
  const requestedAt = Date.now();
  return new Promise((resolve, reject) => {
    let finished = false;
    let subscription: Location.LocationSubscription | undefined;
    const finish = (error?: Error, position?: Location.LocationObject) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      subscription?.remove();
      if (error) reject(error);
      else resolve(position!);
    };
    const timer = setTimeout(
      () => finish(new Error(noFix)),
      GPS_FIX_TIMEOUT_MS,
    );
    // Subscribe at high accuracy so Android activates its GPS provider, rather
    // than relying on a network-only balanced fix on an emulator/device.
    Promise.resolve()
      .then(() =>
        location.watchPositionAsync(
          {
            accuracy: location.Accuracy.High,
            timeInterval: 1000,
            distanceInterval: 0,
            mayShowUserSettingsDialog: true,
          },
          (position) => {
            const age = Date.now() - position.timestamp;
            const accuracy = position.coords.accuracy;
            if (
              !Number.isFinite(age) ||
              position.timestamp < requestedAt ||
              age < -5000 ||
              age > GPS_FIX_MAX_AGE_MS ||
              !validCoordinates(
                position.coords.latitude,
                position.coords.longitude,
              ) ||
              typeof accuracy !== 'number' ||
              !Number.isFinite(accuracy) ||
              accuracy < 0
            )
              return;
            finish(undefined, position);
          },
          () => finish(new Error(noFix)),
        ),
      )
      .then((watch) => {
        // Native registration can resolve after a fix or timeout already fired.
        if (finished) watch.remove();
        else subscription = watch;
      })
      .catch((error) =>
        finish(error instanceof Error ? error : new Error(noFix)),
      );
  });
}
