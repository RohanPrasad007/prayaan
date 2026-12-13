import { describe, expect, it } from 'vitest';
import { assertAssignedPickupUnchanged } from './assigned-pickup.js';

const pickup = {
  city: 'Jaipur', state: 'Rajasthan', address: 'Warehouse A',
  pincode: '302001', latitude: 26.91, longitude: 75.79,
};

describe('assigned pickup location', () => {
  it('allows measurement confirmation without a location edit', () => {
    expect(() => assertAssignedPickupUnchanged(pickup, undefined)).not.toThrow();
    expect(() => assertAssignedPickupUnchanged(pickup, { ...pickup })).not.toThrow();
  });

  it('requires dispatch replanning for a different address in the same city', () => {
    expect(() => assertAssignedPickupUnchanged(pickup, {
      ...pickup, address: 'Warehouse B',
    })).toThrowError(expect.objectContaining({ code: 'PICKUP_LOCATION_CHANGED' }));
  });

  it('rejects changed coordinates even when the address text is unchanged', () => {
    expect(() => assertAssignedPickupUnchanged(pickup, {
      ...pickup, latitude: 26.92,
    })).toThrowError(expect.objectContaining({ code: 'PICKUP_LOCATION_CHANGED' }));
  });
});
