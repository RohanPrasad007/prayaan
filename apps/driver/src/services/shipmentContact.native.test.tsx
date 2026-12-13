import { Alert, Linking } from 'react-native';
import {
  callablePhone,
  openContactDialer,
  tripContact,
} from './shipmentContact';
import { mapStopAddress } from './api/stopAddress';
import type { Trip } from '@/src/models/trip';
afterEach(() => jest.restoreAllMocks());
it('accepts formatted India/international numbers and rejects dial strings', () => {
  expect(callablePhone('98765 43210')).toBe('+919876543210');
  expect(callablePhone('+44 (20) 7946-0958')).toBe('+442079460958');
  for (const phone of [
    '',
    '123',
    '+91+12345678',
    '9876543210;123',
    '*123#',
    'tel:9876543210',
  ])
    expect(callablePhone(phone)).toBeNull();
});
it('preserves snapshot metadata and uses selected pooled consignment only', () => {
  const trip = {
    consignments: [
      {
        id: 'a',
        origin: {
          contactName: 'Seller A',
          contactPhone: '+919876543210',
          contactSource: 'BOOKING_OVERRIDE',
        },
      },
      {
        id: 'b',
        origin: { contactName: 'Seller B', contactPhone: '+919123456780' },
        destination: {
          contactName: 'Receiver B',
          contactPhone: '+441234567890',
        },
      },
    ],
  } as Trip;
  expect(tripContact(trip, 'origin')).toBeUndefined();
  expect(tripContact(trip, 'origin', 'missing')).toBeUndefined();
  expect(tripContact(trip, 'origin', 'a')).toMatchObject({
    contactPerson: 'Seller A',
    contactSource: 'BOOKING_OVERRIDE',
  });
  expect(tripContact(trip, 'destination', 'b')?.contactPerson).toBe(
    'Receiver B',
  );
});
it('never launches a missing/withheld number and handles rejected dialers without a call', async () => {
  const open = jest
    .spyOn(Linking, 'openURL')
    .mockRejectedValue(new Error('No handler'));
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await openContactDialer(mapStopAddress({ contactPhone: 'bad' }));
  await openContactDialer(
    mapStopAddress({
      contactPhone: '+919876543210',
      contactAvailability: 'MISSING_PHONE',
    }),
  );
  expect(open).not.toHaveBeenCalled();
  await openContactDialer(mapStopAddress({ contactPhone: '98765 43210' }));
  expect(open).toHaveBeenCalledWith('tel:+919876543210');
  expect(alert).toHaveBeenCalledWith(
    'Dialer unavailable',
    expect.stringContaining('+919876543210'),
  );
});
