import {
  driverStatus,
  driverError,
  driverCopy,
  useAppLanguage,
} from '@/src/i18n/copy';
import { Text } from '@/src/i18n/NativeText';

import { APP_CONFIG } from '@/src/constants/config';
import React, { useCallback, useRef, useState } from 'react';
import { View, Linking, Alert, Platform } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import {
  ScreenWrapper,
  Header,
  Button,
  LoadingIndicator,
  ErrorState,
} from '@/src/components';
import { tripRepository } from '@/src/repositories';
import { getPoolExecution } from '@/src/services/api/poolExecution';
import { navigationTarget, navigationUrl } from '@/src/services/tripNavigation';
import { useMeasurementSession } from '@/src/hooks/useMeasurementSession';
import { useAuthStore } from '@/src/stores/useAuthStore';
import { GpsStatus } from '@/src/components/trip/GpsStatus';
import { readServerGps } from '@/src/services/serverGps';
import type { LocationPoint } from '@/src/models/trip';
export default function NavigationHandoffScreen() {
  useAppLanguage();

  const { tripId } = useLocalSearchParams<{ tripId?: string }>();
  const driverId = useAuthStore((s) => s.driver?.driverId);
  return (
    <NavigationHandoff
      key={`${driverId ?? ''}:${tripId ?? ''}`}
      tripId={tripId}
    />
  );
}
function NavigationHandoff({ tripId }: { tripId?: string }) {
  useAppLanguage();

  const router = useRouter(),
    { assertCurrent, isCurrent } = useMeasurementSession();
  const [target, setTarget] = useState<
    | (ReturnType<typeof navigationTarget> & {
        lastLocation?: LocationPoint;
        gpsReadFailed?: boolean;
      })
    | null
  >(null);
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [loadedAt, setLoadedAt] = useState('');
  const generation = useRef(0),
    lock = useRef(false);
  const readTarget = useCallback(async () => {
    assertCurrent();
    if (!tripId) throw new Error('Open navigation from an assigned trip.');
    const result = await tripRepository.getTripById(tripId);
    assertCurrent();
    if (!result.success) throw new Error(result.error.message);
    const execution = result.data.hasPooledRoute
      ? await getPoolExecution(tripId)
      : null;
    assertCurrent();
    const next = navigationTarget(result.data, execution);
    try {
      const point = await readServerGps(tripId, result.data.driverId);
      assertCurrent();
      return {
        ...next,
        lastLocation: point ?? undefined,
        gpsReadFailed: false,
      };
    } catch {
      assertCurrent();
      return { ...next, lastLocation: undefined, gpsReadFailed: true };
    }
  }, [tripId, assertCurrent]);
  const refresh = useCallback(async () => {
    const request = ++generation.current;
    setTarget(null);
    setError('');
    setBusy(true);
    try {
      const next = await readTarget();
      if (request === generation.current && isCurrent()) {
        setTarget(next);
        setLoadedAt(new Date().toISOString());
      }
    } catch (e) {
      if (request === generation.current && isCurrent())
        setError(e instanceof Error ? e.message : 'Stop unavailable.');
    } finally {
      if (request === generation.current && isCurrent()) setBusy(false);
    }
  }, [readTarget, isCurrent]);
  useFocusEffect(
    useCallback(() => {
      void refresh();
      return () => {
        generation.current++;
      };
    }, [refresh]),
  );
  const launch = async (apple = false) => {
    if (lock.current || !target) return;
    lock.current = true;
    setBusy(true);
    try {
      const next = await readTarget();
      assertCurrent();
      if (
        next.key !== target.key ||
        JSON.stringify(next.address) !== JSON.stringify(target.address)
      ) {
        setTarget(next);
        setLoadedAt(new Date().toISOString());
        throw new Error(
          'Current stop changed. Review the refreshed stop and launch again.',
        );
      }
      const url = navigationUrl(next.address, apple);
      if (apple && !(await Linking.canOpenURL(url)))
        throw new Error('Apple Maps is unavailable. Use Google Maps instead.');
      assertCurrent();
      await Linking.openURL(url);
    } catch (e) {
      if (isCurrent()) {
        const message =
          e instanceof Error ? e.message : 'Navigation app unavailable.';
        setError(message);
        Alert.alert(driverCopy('Navigation unavailable'), message);
      }
    } finally {
      lock.current = false;
      if (isCurrent()) setBusy(false);
    }
  };
  return (
    <ScreenWrapper
      header={
        <Header
          title={driverCopy('Current-stop navigation')}
          showBack
          onBack={() => router.back()}
        />
      }
    >
      <View className="p-4 gap-3">
        {busy && (
          <LoadingIndicator label={driverCopy('Checking current route…')} />
        )}
        {error ? <ErrorState message={driverError(error)} /> : null}
        {target && (
          <View className="rounded-2xl border border-outline-variant bg-surface-lowest p-4 gap-2">
            <Text>{driverStatus(target.kind)}</Text>
            <Text className="text-lg font-work-bold text-on-surface">
              {target.address.name}
            </Text>
            <Text className="text-sm font-work text-on-surface-variant">
              {[
                target.address.addressLine,
                target.address.city,
                target.address.pincode,
              ]
                .filter(Boolean)
                .join(', ')}
            </Text>
            <Text>
              {driverCopy('Booked coordinates: {value0},  {value1}', {
                value0: target.address.latitude ?? driverCopy('unavailable'),
                value1: target.address.longitude ?? driverCopy('unavailable'),
              })}
            </Text>
            <Text>{driverCopy('Checked: {value0}', { value0: loadedAt })}</Text>
            <Text>
              {driverCopy(
                'Stop context is an online snapshot. Launch rechecks assignment and route; offline launch is unavailable.',
              )}
            </Text>
          </View>
        )}
        {target && (
          <View className="rounded-2xl border border-outline-variant bg-surface-lowest p-4 gap-3">
            <Text className="text-lg font-work-bold text-primary">
              {driverCopy('GPS and Fleet upload')}
            </Text>
            <GpsStatus
              point={target.lastLocation}
              phase={target.lastLocation ? 'uploaded' : 'unknown'}
            />
            {target.gpsReadFailed && (
              <Text className="text-sm font-work text-error">
                {driverCopy(
                  'Fleet GPS readback is unavailable. Refresh to check the stored position; the trip remains available.',
                )}
              </Text>
            )}
            <Button
              title={driverCopy('Open trip GPS controls')}
              variant="outline"
              onPress={() =>
                router.push({
                  pathname: '/(app)/trip/active',
                  params: { tripId },
                })
              }
            />
          </View>
        )}
        <Button
          title={driverCopy('Refresh current stop')}
          variant="outline"
          disabled={busy}
          onPress={() => void refresh()}
        />
        <Button
          title={driverCopy('Open in Google Maps')}
          disabled={busy || !target}
          onPress={() => void launch()}
        />
        {Platform.OS === 'ios' && (
          <Button
            title={driverCopy('Open in Apple Maps')}
            disabled={busy || !target}
            onPress={() => void launch(true)}
          />
        )}
        <Text>
          {driverCopy(
            'External maps choose their own route and do not upload  {value0} GPS or confirm arrival. Road geometry is not truck-certified.',
            { value0: APP_CONFIG.BRAND_NAME },
          )}
        </Text>
      </View>
    </ScreenWrapper>
  );
}
