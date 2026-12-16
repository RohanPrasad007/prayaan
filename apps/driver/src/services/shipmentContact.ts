import { driverCopy } from '@/src/i18n/copy';
import { Alert, Linking } from 'react-native';
import type { Trip } from '@/src/models/trip';
import type { StopAddress } from '@/src/models/shipment';
import { mapStopAddress } from './api/stopAddress';

export function callablePhone(value?: string): string | null {
  if (!value || !/^[+\d\s().-]+$/.test(value)) return null;
  const compact = value.replace(/[\s().-]/g, '');
  if (/^[6-9]\d{9}$/.test(compact)) return `+91${compact}`;
  return /^\+[1-9]\d{7,14}$/.test(compact) ? compact : null;
}

export function tripContact(
  trip: Trip,
  kind: 'origin' | 'destination',
  consignmentId?: string,
): StopAddress | undefined {
  const cargo = trip.consignments ?? [];
  if (consignmentId) {
    const selected = cargo.find((c) => c.id === consignmentId);
    return selected?.[kind] ? mapStopAddress(selected[kind]) : undefined;
  }
  // A route endpoint cannot identify one seller/receiver on a pooled trip.
  if (cargo.length > 1) return undefined;
  return cargo[0]?.[kind] ? mapStopAddress(cargo[0][kind]) : trip[kind];
}

export async function openContactDialer(contact?: StopAddress): Promise<void> {
  const phone =
    contact?.contactAvailability && contact.contactAvailability !== 'AVAILABLE'
      ? null
      : callablePhone(contact?.contactPhone);
  if (!phone) return;
  try {
    await Linking.openURL(`tel:${phone}`);
  } catch {
    Alert.alert(
      driverCopy('Dialer unavailable'),
      driverCopy(
        'Dial {value0} manually on a phone. No call was placed by this app.',
        { value0: phone },
      ),
    );
  }
}
