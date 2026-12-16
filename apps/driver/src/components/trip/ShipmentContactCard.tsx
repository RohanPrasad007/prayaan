import { driverLabel, driverCopy, useAppLanguage } from '@/src/i18n/copy';
import { Text } from '@/src/i18n/NativeText';

import { View, TouchableOpacity } from 'react-native';
import type { StopAddress } from '@/src/models/shipment';
import {
  callablePhone,
  openContactDialer,
  tripContact,
} from '@/src/services/shipmentContact';

export function ShipmentContactCard({
  contact,
  kind,
}: {
  contact?: StopAddress;
  kind: 'pickup' | 'delivery';
}) {
  useAppLanguage();

  const label = kind === 'pickup' ? 'Pickup contact' : 'Delivery contact';
  const phone =
    contact?.contactAvailability && contact.contactAvailability !== 'AVAILABLE'
      ? null
      : callablePhone(contact?.contactPhone);
  return (
    <View className="p-3 bg-surface rounded border border-outline">
      <Text className="text-xs font-space-bold text-primary">
        {driverCopy(label)}
      </Text>
      <Text className="text-sm font-work text-on-surface">
        {contact?.contactPerson || driverCopy('Name not provided')}
      </Text>
      <Text selectable className="text-sm font-mono text-on-surface">
        {phone || driverCopy('Contact unavailable')}
      </Text>
      {contact?.contactSource && (
        <Text className="text-xs text-on-surface-variant">
          {driverCopy('Shipment snapshot ·  {value0}', {
            value0: driverLabel(contact.contactSource),
          })}
        </Text>
      )}
      {phone ? (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={driverCopy('Call {value0} {value1}', {
            value0: driverCopy(label).toLowerCase(),
            value1: phone,
          })}
          onPress={() => void openContactDialer(contact)}
          style={{ minHeight: 48, justifyContent: 'center' }}
        >
          <Text className="font-space-bold text-primary">
            {driverCopy('Open dialer')}
          </Text>
        </TouchableOpacity>
      ) : (
        <Text className="text-xs text-on-surface-variant">
          {driverCopy(
            'Select the shipment, refresh its details or contact your fleet operator for the correct number.',
          )}
        </Text>
      )}
    </View>
  );
}

// Contacts on pooled routes belong to consignments, not the primary route endpoint.
export function TripContactCard({
  trip,
  kind,
  consignmentId,
}: {
  consignmentId?: string;
  trip: import('@/src/models/trip').Trip;
  kind: 'pickup' | 'delivery';
}) {
  useAppLanguage();

  const cargo = trip.consignments ?? [];
  if (consignmentId)
    return (
      <ShipmentContactCard
        kind={kind}
        contact={
          tripContact(
            trip,
            kind === 'pickup' ? 'origin' : 'destination',
            consignmentId,
          ) ??
          (cargo.length === 0 && trip.shipmentId === consignmentId
            ? tripContact(trip, kind === 'pickup' ? 'origin' : 'destination')
            : undefined)
        }
      />
    );
  if (cargo.length > 1)
    return (
      <View>
        {cargo.map((item) => (
          <View key={item.id}>
            <Text className="text-xs font-mono">
              {driverCopy('Shipment {value0}', {
                value0: item.publicRef || item.id,
              })}
            </Text>
            <ShipmentContactCard
              kind={kind}
              contact={tripContact(
                trip,
                kind === 'pickup' ? 'origin' : 'destination',
                item.id,
              )}
            />
          </View>
        ))}
      </View>
    );
  return (
    <ShipmentContactCard
      kind={kind}
      contact={tripContact(trip, kind === 'pickup' ? 'origin' : 'destination')}
    />
  );
}
