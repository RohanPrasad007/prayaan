import { describe, expect, it } from 'vitest';
import { bookingDetails } from './booking-location.js';

describe('advance consignment booking', () => {
  const lot = {
    origin_location: { city: ' Jaipur ', locationName: 'Seller dock' },
    lead_time_days: null,
  };

  it('normalizes both cities and leaves delivery unscheduled until a trip window exists', () => {
    const booking = bookingDetails([lot], {
      city: 'Jodhpur',
      address: 'Warehouse sector 5',
      state: 'RJ',
    });
    expect(booking.origin.city).toBe('jaipur');
    expect(booking.destination.city).toBe('jodhpur');
    expect(booking.destination.state).toBe('RJ');
    expect(booking.targetPickupAt).toBeNull();
    expect(booking.pickupTimingSource).toBe('UNSCHEDULED');
    expect(booking.scheduledDeliveryAt).toBeNull();
  });

  it('uses on-demand lead time without inventing delivery from coordinates', () => {
    const booking = bookingDetails(
      [
        {
          origin_location: {
            city: 'Jaipur',
            latitude: 26.9124,
            longitude: 75.7873,
          },
          lead_time_days: 7,
        },
      ],
      { city: 'Delhi', latitude: 28.6139, longitude: 77.209 },
    );
    expect(booking.targetPickupAt!.getTime() - Date.now()).toBeGreaterThan(
      6 * 86_400_000,
    );
    expect(booking.pickupTimingSource).toBe('LISTING_LEAD_TIME');
    expect(booking.scheduledDeliveryAt).toBeNull();
  });

  it('rejects orders whose seller has not supplied a pickup city', () => {
    expect(() =>
      bookingDetails([{ origin_location: null }], { city: 'Delhi' }),
    ).toThrow('pickup location');
  });

  it('does not combine different saved pickup versions with matching text', () => {
    const base = {
      city: 'Mumbai',
      address: 'Same warehouse gate',
      sourceLocationId: 'f22ca8ad-207e-4df2-b742-c15cc437358d',
    };
    expect(() =>
      bookingDetails(
        [
          { origin_location: { ...base, sourceLocationVersion: 1 } },
          { origin_location: { ...base, sourceLocationVersion: 2 } },
        ],
        { city: 'Pune' },
      ),
    ).toThrow('share a pickup location');
  });
});

it('does not invent a delay for zero lead time and rejects invalid lead time', () => {
  expect(
    bookingDetails(
      [{ origin_location: { city: 'Mumbai' }, lead_time_days: 0 }],
      { city: 'Surat' },
    ).targetPickupAt,
  ).toBeNull();
  for (const lead_time_days of [-1, 0.5, NaN])
    expect(() =>
      bookingDetails(
        [{ origin_location: { city: 'Mumbai' }, lead_time_days }],
        { city: 'Surat' },
      ),
    ).toThrow('lead time');
});
