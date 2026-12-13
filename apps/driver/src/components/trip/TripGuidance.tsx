import { Text } from '@/src/i18n/NativeText';
import React from 'react';
import { View } from 'react-native';
import type { Trip } from '@/src/models/trip';
import { useDriverMessages } from '@/src/i18n/useDriverMessages';
import { tripNextStep } from '@/src/presentation/shipmentPresentation';
export function TripGuidance({ trip }: { trip: Trip }) {
  const { messages: m } = useDriverMessages();
  return (
    <View className="m-3 p-4 gap-2 rounded-xl border border-outline-variant bg-surface-lowest">
      <Text
        className="text-base font-space-bold text-on-surface"
        accessibilityRole="header"
      >
        {m.next}
      </Text>
      <Text className="text-sm text-on-surface">{tripNextStep(trip, m)}</Text>
      <Text className="text-xs text-on-surface-variant">
        {m.tripReference}: {trip.tripId}
      </Text>
      {trip.localStatusPending && (
        <Text
          className="text-sm text-on-surface-variant"
          accessibilityRole="alert"
        >
          {m.pendingSync}
        </Text>
      )}
    </View>
  );
}
