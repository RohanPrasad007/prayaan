import { expect, it } from 'vitest';
import type { Driver, DriverAssignment } from '@/models';
import { mapDriverFromDb } from '@/api/mappers/driver.mapper';
import {
  accountState,
  driverDuty,
  recordedKyc,
  driverAssignments,
  maskedDriverPhone,
} from './model';
const raw = {
  id: 'driver',
  status: 'ACTIVE',
  duty_status: 'off_duty',
  kyc_status: 'APPROVED',
};
it('keeps account activation separate from duty and does not invent contact, licence or creation data', () => {
  const d = mapDriverFromDb(raw);
  expect(accountState(d)).toBe('active');
  expect(driverDuty(d, [])).toBe('OFF_DUTY');
  expect(d.phoneE164).toBe('');
  expect(d.licenseNumber).toBeUndefined();
  expect(d.createdAt).toBe('');
  expect(maskedDriverPhone(d.phoneE164)).toBeNull();
  const pending = mapDriverFromDb({
    ...raw,
    status: 'PENDING_ACTIVATION',
    duty_status: 'on_duty',
  });
  expect(accountState(pending)).toBe('pending');
});
it('uses exact non-terminal assignment identity and treats incomplete checks as unknown', () => {
  const d = mapDriverFromDb({ ...raw, duty_status: 'on_duty' });
  const active = {
    id: 'a',
    driverId: 'driver',
    status: 'IN_PROGRESS',
  } as DriverAssignment;
  expect(
    driverAssignments(d, [
      active,
      { ...active, id: 'b', status: 'COMPLETED' },
      { ...active, id: 'c', driverId: 'another' },
    ]),
  ).toEqual([active]);
  expect(driverDuty(d, [active])).toBe('ON_ASSIGNMENT');
  expect(driverDuty(d, [])).toBe('AVAILABLE');
  expect(driverDuty(d, null)).toBe('UNKNOWN');
  expect(
    driverDuty(
      d,
      Array.from({ length: 100 }, () => ({ ...active, driverId: 'other' })),
    ),
  ).toBe('UNKNOWN');
  expect(
    accountState({
      ...d,
      activationStatus: null,
      status: 'AVAILABLE',
    } as Driver),
  ).toBe('unknown');
});

it('does not infer on duty or missing documents from an unpopulated projection', () => {
  const d = mapDriverFromDb({ id: 'driver', status: 'ACTIVE' });
  expect(accountState(d)).toBe('active');
  expect(driverDuty(d, [])).toBe('UNKNOWN');
  expect(recordedKyc(d)).toBe('unknown');
  const empty = mapDriverFromDb({ id: 'driver' });
  expect(driverDuty(empty, [])).toBe('UNKNOWN');
  expect(accountState(empty)).toBe('unknown');
});
