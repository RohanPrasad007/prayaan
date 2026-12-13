import type { StopAddress } from '@/src/models/shipment';

// Booking snapshots use locationName/address/pincode. Older stop projections
// use name/line1/postalCode. Preserve both without inventing a hub or contact.
export function mapStopAddress(address: any, location?: any): StopAddress {
  const value = address && typeof address === 'object' ? address : {};
  const coordinates =
    value.latitude != null || value.longitude != null ? value : location;
  const latitude = coordinates?.latitude;
  const longitude = coordinates?.longitude;
  const hasCoordinates =
    typeof latitude === 'number' &&
    Number.isFinite(latitude) &&
    Math.abs(latitude) <= 90 &&
    typeof longitude === 'number' &&
    Number.isFinite(longitude) &&
    Math.abs(longitude) <= 180;
  return {
    name:
      value.locationName ||
      value.name ||
      value.address ||
      value.line1 ||
      value.city ||
      'Address unavailable',
    addressLine: value.address || value.line1 || '',
    city: value.city || '',
    pincode: value.pincode || value.postalCode || '',
    contactPerson: value.contactName || value.contactPerson || '',
    contactRole: value.contactRole,
    contactSource: value.contactSource,
    contactAvailability: value.contactAvailability,
    contactPhoneVerification: value.contactPhoneVerification,
    contactCapturedAt: value.contactCapturedAt,
    contactPhone: value.contactPhone || '',
    latitude: hasCoordinates ? latitude : undefined,
    longitude: hasCoordinates ? longitude : undefined,
  };
}

export function tripEndpointStops(trip: any) {
  const stops = Array.isArray(trip.stops)
    ? [...trip.stops].sort((a, b) => (a.sequence ?? 0) - (b.sequence ?? 0))
    : [];
  const consignments = Array.isArray(trip.consignments)
    ? trip.consignments
    : [];
  // A single shipment's booked endpoints remain authoritative even when an
  // older Fleet client saved demo route stops. Multi-stop trips use route order.
  const cargo = consignments.length === 1 ? consignments[0] : undefined;
  return {
    origin: cargo?.origin
      ? { address: cargo.origin }
      : (stops[0] ?? {
          address: {
            name: trip.origin_hub_name,
            city: trip.origin_city,
            address: trip.origin_address,
            contactPhone: trip.origin_contact_phone,
          },
        }),
    destination: cargo?.destination
      ? { address: cargo.destination }
      : (stops[stops.length - 1] ?? {
          address: {
            name: trip.destination_hub_name,
            city: trip.destination_city,
            address: trip.destination_address,
            contactPhone: trip.destination_contact_phone,
          },
        }),
  };
}
