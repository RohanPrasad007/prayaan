import { expect, it } from 'vitest';
import {
  contactInputSchema,
  contactSnapshot,
  locationWithContact,
  normalizeContactPhone,
} from './shipment-contacts.js';

it('normalizes India mobile and international dial strings without inventing missing numbers', () => {
  expect(normalizeContactPhone('98765 43210')).toBe('+919876543210');
  expect(normalizeContactPhone('09876543210')).toBe('+919876543210');
  expect(normalizeContactPhone('+91 98765-43210')).toBe('+919876543210');
  expect(normalizeContactPhone('+44 20 7946 0958')).toBe('+442079460958');
  expect(normalizeContactPhone('12345')).toBeNull();
  expect(normalizeContactPhone('call me')).toBeNull();
  expect(
    contactInputSchema.safeParse({
      contactName: 'Receiver',
      contactPhone: 'call me',
    }).success,
  ).toBe(false);
  expect(
    contactInputSchema.parse({ contactName: 'Receiver' }).contactPhone,
  ).toBeUndefined();
});

it('replaces untrusted location contact fields with an explicit shipment snapshot', () => {
  const snapshot = contactSnapshot(
    {
      contactName: 'Seller Dispatch',
      contactPhone: null,
      phoneVerification: 'MISSING',
    },
    'PICKUP',
    'BUSINESS_DEFAULT',
    new Date('2026-12-07T00:00:00Z'),
  );
  const location = locationWithContact(
    {
      city: 'jaipur',
      contactPhone: '+911111111111',
      contactPerson: 'Old listing contact',
    },
    snapshot,
  );
  expect(location).toMatchObject({
    city: 'jaipur',
    contactName: 'Seller Dispatch',
    contactPhone: null,
    contactAvailability: 'MISSING_PHONE',
    contactSource: 'BUSINESS_DEFAULT',
  });
  expect(location).not.toHaveProperty('contactPerson');
});
