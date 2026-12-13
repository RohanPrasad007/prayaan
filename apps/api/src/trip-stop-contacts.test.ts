import { expect, it } from 'vitest';
import { projectStopContacts } from './trip-stop-contacts.js';

it('maps pooled pickup and drop contacts to the cargo that joins or leaves each leg', () => {
  const stops = [
    { id: 'a', sequence: 0, kind: 'PICKUP' },
    { id: 'b', sequence: 1, kind: 'PICKUP' },
    { id: 'c', sequence: 2, kind: 'DROP' },
    { id: 'd', sequence: 3, kind: 'DROP' },
  ];
  const legs = [
    { from_stop_id: 'a', to_stop_id: 'b', allocations: [{ consignmentId: 'one' }] },
    { from_stop_id: 'b', to_stop_id: 'c', allocations: [{ consignmentId: 'one' }, { consignmentId: 'two' }] },
    { from_stop_id: 'c', to_stop_id: 'd', allocations: [{ consignmentId: 'two' }] },
  ];
  const cargo = [
    { id: 'one', origin: { contactName: 'Seller One', contactPhone: '+919876543210', contactSource: 'BUSINESS_DEFAULT' },
      destination: { contactName: 'Buyer One', contactPhone: '+919876543211', contactSource: 'BOOKING_OVERRIDE' } },
    { id: 'two', origin: { contactPerson: 'Legacy Seller', contactPhone: '9876543212' },
      destination: { contactName: 'Buyer Two', contactPhone: '+919876543213', contactSource: 'BUSINESS_DEFAULT' } },
  ];
  const projected = projectStopContacts(stops, legs, cargo);
  expect(projected.map((stop) => stop.contactCandidates.map((item) => item.consignmentId)))
    .toEqual([['one'], ['two'], ['one'], ['two']]);
  expect(projected[1]?.contactCandidates[0]?.contact).toMatchObject({
    contactName: 'Legacy Seller', contactPhone: '+919876543212',
    contactSource: 'LEGACY_LOCATION', contactPhoneVerification: 'UNVERIFIED',
  });
  expect(projected[3]?.contactCandidates[0]?.contact).toMatchObject({ contactName: 'Buyer Two' });
});

it('keeps every contact candidate when two shipments share a stop', () => {
  const stops = [{ id: 'a', sequence: 0, kind: 'PICKUP' }, { id: 'b', sequence: 1, kind: 'DROP' }];
  const legs = [{ from_stop_id: 'a', to_stop_id: 'b', allocations: [
    { consignmentId: 'one' }, { consignmentId: 'two' },
  ] }];
  const cargo = ['one', 'two'].map((id) => ({ id,
    origin: { contactName: `Seller ${id}`, contactPhone: null, contactSource: 'MISSING' },
    destination: { contactName: `Buyer ${id}`, contactPhone: null, contactSource: 'MISSING' },
  }));
  const projected = projectStopContacts(stops, legs, cargo);
  expect(projected[0]?.contactCandidates).toHaveLength(2);
  expect(projected[1]?.contactCandidates).toHaveLength(2);
});
