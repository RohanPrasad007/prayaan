import { expect, it } from 'vitest';
import {
  bookingContactInputSchema,
  businessContactInputSchema,
} from '../shipment-contacts.js';
it('pins contact defaults to exact nullable timestamps and booking edits to positive shipment revisions', () => {
  expect(
    businessContactInputSchema.parse({
      contactName: 'Receiver',
      contactPhone: null,
      expectedUpdatedAt: null,
    }).expectedUpdatedAt,
  ).toBeNull();
  expect(
    businessContactInputSchema.parse({
      contactName: 'Receiver',
      contactPhone: '9876543210',
      expectedUpdatedAt: '2026-12-11T00:00:00.123456Z',
    }).contactPhone,
  ).toBe('+919876543210');
  expect(
    businessContactInputSchema.safeParse({
      contactName: 'Receiver',
      expectedUpdatedAt: 'yesterday',
    }).success,
  ).toBe(false);
  expect(
    bookingContactInputSchema.safeParse({
      contactName: 'Receiver',
      expectedVersion: 0,
    }).success,
  ).toBe(false);
  expect(
    bookingContactInputSchema.parse({
      contactName: 'Receiver',
      expectedVersion: 7,
    }).expectedVersion,
  ).toBe(7);
});
