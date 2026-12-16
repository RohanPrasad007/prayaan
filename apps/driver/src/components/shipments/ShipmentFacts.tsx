import React, { useState } from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Text } from '@/src/i18n/NativeText';
import { driverCopy, driverLocale, driverLabel } from '@/src/i18n/copy';
import { useDriverMessages } from '@/src/i18n/useDriverMessages';
import { formatSchedule } from '@/src/presentation/shipmentPresentation';
import { isProfileAllowance } from '@/src/services/weightMeasurement';
import type { Shipment } from '@/src/models';

export function ShipmentCargoFacts({
  shipment,
  compact = false,
}: {
  shipment: Shipment;
  compact?: boolean;
}) {
  const { messages: m } = useDriverMessages();
  const weight =
    typeof shipment.weightKg === 'number' &&
    Number.isFinite(shipment.weightKg) &&
    shipment.weightKg >= 0
      ? shipment.weightKg
      : null;
  const packages =
    typeof shipment.packageCount === 'number' &&
    Number.isSafeInteger(shipment.packageCount) &&
    shipment.packageCount >= 0
      ? shipment.packageCount
      : null;
  return (
    <View className="gap-1">
      <Text className="text-xs font-work-bold text-on-surface-variant">
        {driverCopy(
          isProfileAllowance(shipment.cargoMeasurementSource)
            ? 'Packing allowance'
            : 'Saved cargo totals',
        )}
      </Text>
      <Text className="text-sm font-work text-on-surface">
        {weight == null
          ? m.unknownWeight
          : driverCopy('{value0} kg', {
              value0: weight.toLocaleString(driverLocale()),
            })}{' '}
        ·{' '}
        {packages == null
          ? m.unknownPackages
          : driverCopy('Packages: {value0}', {
              value0: packages.toLocaleString(driverLocale()),
            })}
      </Text>
      {!compact && isProfileAllowance(shipment.cargoMeasurementSource) && (
        <Text className="text-xs font-work text-on-surface-variant">
          {driverCopy(
            'Seller-confirmed packing allowances, not scale measurements. Driver records actual pickup and delivery measurements separately.',
          )}
        </Text>
      )}
      {shipment.cargoMeasurementSource === 'PROVISIONAL' && (
        <Text className="text-xs font-work text-on-surface-variant">
          {m.provisional}
        </Text>
      )}
    </View>
  );
}
export function ShipmentRecordDetails({ shipment }: { shipment: Shipment }) {
  const [open, setOpen] = useState(false);
  const { language, messages: m } = useDriverMessages();
  return (
    <View className="gap-3">
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((v) => !v)}
        className="min-h-[48px] justify-center rounded-xl border border-outline-variant px-4"
      >
        <Text className="font-work-bold text-primary">
          {driverCopy('Schedule & record details')} {open ? '−' : '+'}
        </Text>
      </TouchableOpacity>
      {open && (
        <View className="gap-2 rounded-xl bg-surface-container p-3">
          <Text selectable className="text-sm font-work text-on-surface">
            {m.reference}: {shipment.publicRef || shipment.shipmentId}
          </Text>
          <Text
            selectable
            className="text-xs font-work text-on-surface-variant"
          >
            {driverCopy('Consignment ID')}: {shipment.shipmentId}
          </Text>
          <Text
            selectable
            className="text-xs font-work text-on-surface-variant"
          >
            {m.tripReference}: {shipment.tripId || m.missingTrip}
          </Text>
          {Boolean(shipment.orderReference) && (
            <Text
              selectable
              className="text-xs font-work text-on-surface-variant"
            >
              {driverCopy('Order')}: {shipment.orderReference}
            </Text>
          )}
          <Text className="text-sm font-work text-on-surface">
            {driverCopy('Assignment status')}:{' '}
            {driverLabel(
              shipment.assignmentStatus?.toUpperCase().replace(/_/g, ' ') ||
                'Unknown',
            )}
          </Text>
          <Text className="text-sm font-work text-on-surface">
            {m.pickupTime}:{' '}
            {formatSchedule(shipment.plannedPickupAt, language, m)}
          </Text>
          <Text className="text-sm font-work text-on-surface">
            {m.deliveryTime}:{' '}
            {formatSchedule(shipment.plannedDeliveryAt, language, m)}
          </Text>
        </View>
      )}
    </View>
  );
}
