import { Text } from '@/src/i18n/NativeText';
import { driverCopy, useAppLanguage } from '@/src/i18n/copy';
import React from 'react';
import { View, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import type { Trip } from '@/src/models/trip';
import { validCoordinates } from '@/src/services/tripNavigation';

/** Booked shipment context never substitutes for a device GPS observation. */
export function TripLocationContext({ trip }: { trip: Trip }) {
  useAppLanguage();

  const router = useRouter();
  const fix = trip.lastLocation;
  const realFix =
    fix &&
    !fix.isSimulated &&
    validCoordinates(fix.latitude, fix.longitude) &&
    Number.isFinite(Date.parse(fix.capturedAt));
  return (
    <View accessibilityLabel={driverCopy('Shipment location context')}>
      <Text>
        {driverCopy('Booked journey:  {value0} →  {value1}', {
          value0:
            trip.origin.addressLine ||
            trip.origin.city ||
            driverCopy('Pickup unavailable'),
          value1:
            trip.destination.addressLine ||
            trip.destination.city ||
            driverCopy('Delivery unavailable'),
        })}
      </Text>
      <Text>
        {realFix
          ? driverCopy(
              'Last GPS observation: {value0}, {value1} · {value2} · {value3}',
              {
                value0: fix.latitude,
                value1: fix.longitude,
                value2: fix.capturedAt,
                value3:
                  Number.isFinite(fix.accuracyMeters) && fix.accuracyMeters >= 0
                    ? '±' + fix.accuracyMeters + 'm'
                    : driverCopy('accuracy unavailable'),
              },
            )
          : driverCopy(
              'GPS unavailable. Booked addresses are not the current device location.',
            )}
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={() =>
          router.push({
            pathname: '/(app)/trip/navigation',
            params: { tripId: trip.tripId },
          })
        }
      >
        <Text>{driverCopy('Check current stop')}</Text>
      </Pressable>
    </View>
  );
}
