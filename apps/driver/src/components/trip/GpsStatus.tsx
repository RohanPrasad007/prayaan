import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/src/i18n/NativeText';
import { driverCopy, useAppLanguage } from '@/src/i18n/copy';
import type { LocationPoint } from '@/src/models/trip';
import { gpsObservation, type GpsPhase } from '@/src/services/gpsPresentation';

/** A shared readout for device observations and their independently confirmed upload. */
export function GpsStatus({
  point,
  phase = 'unknown',
  permission = null,
}: {
  point?: LocationPoint;
  phase?: GpsPhase;
  permission?: boolean | null;
}) {
  useAppLanguage();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);
  const fix = gpsObservation(point, now);
  const status = {
    unknown: 'Upload status not checked',
    permission: 'Checking location permission',
    acquiring: 'Waiting for a fresh device fix',
    uploading: 'GPS fix captured · uploading',
    uploaded: 'GPS uploaded to Fleet',
    queued: 'Saved on device · upload pending',
    failed: 'GPS update not confirmed',
  } as const;
  return (
    <View
      className="gap-3"
      accessibilityLabel={driverCopy('GPS and connectivity status')}
    >
      <View className="rounded-xl border border-outline-variant bg-surface-low p-3 gap-1">
        <Text
          className="text-base font-work-bold text-primary"
          accessibilityLiveRegion="polite"
        >
          {driverCopy(status[phase])}
        </Text>
        <Text className="text-sm font-work text-on-surface-variant">
          {permission === true
            ? driverCopy(
                'Location permission granted · a fresh fix is still required',
              )
            : permission === false
              ? driverCopy('Location permission not granted')
              : driverCopy('Location permission not checked')}
        </Text>
      </View>
      {fix ? (
        <View className="gap-1">
          <Text className="text-sm font-work-bold text-on-surface">
            {driverCopy('Fix captured: {value0}', { value0: fix.capturedAt })}
          </Text>
          <Text
            className="text-sm font-work text-on-surface-variant"
            accessibilityLiveRegion="none"
          >
            {driverCopy('Fix age: {value0} seconds', {
              value0: fix.ageSeconds,
            })}
          </Text>
          <Text className="text-sm font-work text-on-surface-variant">
            {fix.accuracyMeters === null
              ? driverCopy('Accuracy unavailable')
              : driverCopy('Reported accuracy: ±{value0} m', {
                  value0: fix.accuracyMeters,
                })}
          </Text>
          {fix.ageSeconds >= 300 && (
            <Text className="text-sm font-work text-error">
              {driverCopy(
                'This observation is stale. Capture a new GPS fix before sharing your current position.',
              )}
            </Text>
          )}
          {fix.simulated && (
            <Text className="text-sm font-work text-error">
              {driverCopy(
                'Device reports a simulated location. This is not a verified physical position.',
              )}
            </Text>
          )}
        </View>
      ) : (
        <Text className="text-sm font-work text-on-surface-variant">
          {driverCopy(
            'No valid GPS observation is available. Booked gates are not device GPS.',
          )}
        </Text>
      )}
      <Text className="text-sm font-work text-on-surface-variant">
        {phase === 'queued'
          ? driverCopy(
              'Stored locally. Fleet cannot use this fix until the server accepts it.',
            )
          : driverCopy(
              'Permission, GPS capture and map tiles do not confirm upload. Only a successful server response confirms this update.',
            )}
      </Text>
      {phase === 'acquiring' && (
        <Text className="text-sm font-work text-on-surface-variant">
          {driverCopy(
            'Keep this screen open for up to 20 seconds. If no new fix arrives, enable device location and try again.',
          )}
        </Text>
      )}
    </View>
  );
}
