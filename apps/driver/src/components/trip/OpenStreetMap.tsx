import { Text } from '@/src/i18n/NativeText';
import { driverCopy, useAppLanguage } from '@/src/i18n/copy';
import React, { useMemo, useState } from 'react';
import { View, Platform, Pressable } from 'react-native';
import { WebView } from 'react-native-webview';
import type { StopAddress } from '@/src/models/shipment';
import type { LocationPoint } from '@/src/models/trip';
import { roadMapHtml } from '@/src/services/roadMapHtml';
import { validCoordinates } from '@/src/services/tripNavigation';
export interface OpenStreetMapProps {
  origin: StopAddress;
  destination: StopAddress;
  currentLocation?: LocationPoint;
  roadGeometry?: [number, number][][];
  vehicleId?: string;
  height?: number;
  onRefreshLocation?: () => void;
  isRefreshing?: boolean;
}
export function OpenStreetMap({
  origin,
  destination,
  currentLocation,
  roadGeometry = [],
  height = 260,
  onRefreshLocation,
  isRefreshing,
}: OpenStreetMapProps) {
  const language = useAppLanguage();

  const [failed, setFailed] = useState(false),
    [attempt, setAttempt] = useState(0);
  const html = useMemo(
    () =>
      roadMapHtml(origin, destination, roadGeometry, currentLocation, {
        failure: driverCopy('Map or tiles unavailable. Retry when online.'),
        lastFix: driverCopy('Last GPS fix:'),
        language,
      }),
    [origin, destination, roadGeometry, currentLocation, language],
  );
  const hasFix =
    currentLocation &&
    !currentLocation.isSimulated &&
    validCoordinates(currentLocation.latitude, currentLocation.longitude) &&
    Number.isFinite(Date.parse(currentLocation.capturedAt));
  return (
    <View>
      <Text>
        {roadGeometry.length
          ? driverCopy('Backend road route · not truck-certified')
          : driverCopy('Road geometry unavailable · no route drawn')}
      </Text>
      <Text>
        {hasFix
          ? driverCopy('Last GPS fix: {value0} · {value1}', {
              value0: currentLocation.capturedAt,
              value1:
                Number.isFinite(currentLocation.accuracyMeters) &&
                currentLocation.accuracyMeters >= 0
                  ? '±' + currentLocation.accuracyMeters + 'm'
                  : driverCopy('accuracy unavailable'),
            })
          : driverCopy('GPS unavailable · truck position unknown')}
      </Text>
      {failed ? (
        <View className="rounded-xl border border-outline-variant bg-surface-low p-3 gap-2">
          <Text>
            {driverCopy('Map unavailable. Stop details remain available.')}
          </Text>
          <Text>
            {driverCopy(
              'Map loading and GPS upload are separate. A tile error does not change the GPS record above.',
            )}
          </Text>
          <Pressable
            accessibilityRole="button"
            className="min-h-[48px] justify-center px-3"
            onPress={() => {
              setFailed(false);
              setAttempt((x) => x + 1);
            }}
          >
            <Text>{driverCopy('Retry map')}</Text>
          </Pressable>
        </View>
      ) : (
        <View style={{ height }}>
          {Platform.OS === 'web' ? (
            <iframe
              key={attempt}
              title={driverCopy('Backend road route')}
              srcDoc={html}
              style={{ width: '100%', height: '100%', border: 0 }}
              onError={() => setFailed(true)}
            />
          ) : (
            <WebView
              key={attempt}
              originWhitelist={['about:blank']}
              source={{ html }}
              javaScriptEnabled
              onError={() => setFailed(true)}
              onHttpError={() => setFailed(true)}
              onMessage={(event) => {
                if (event.nativeEvent.data === 'map-error') setFailed(true);
              }}
            />
          )}
        </View>
      )}
      {onRefreshLocation && (
        <Pressable
          accessibilityRole="button"
          disabled={isRefreshing}
          onPress={onRefreshLocation}
        >
          <Text>
            {isRefreshing
              ? driverCopy('Refreshing GPS…')
              : driverCopy('Refresh GPS')}
          </Text>
        </Pressable>
      )}
      <Text>
        {driverCopy(
          'Map tiles require connectivity. No offline tile download is provided.',
        )}
      </Text>
    </View>
  );
}
