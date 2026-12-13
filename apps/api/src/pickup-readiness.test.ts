import { expect, it } from 'vitest';
import {
  projectPickupReadiness,
  type PickupReadinessRow,
} from './pickup-readiness.js';

const ready: PickupReadinessRow = {
  consignment_id: 'consignment',
  trip_status: 'ACKNOWLEDGED',
  assignment_status: 'ACKNOWLEDGED',
  driver_duty_status: 'on_duty',
  consignment_status: 'ASSIGNED',
  cargo_ready: true,
  order_status: 'CONFIRMED',
  freight_accepted: true,
  quote_state: 'ACCEPTED',
  challenge_state: 'VERIFIED',
  latest_code_issued_at: new Date(0),
};

it('keeps arrival independent from commercial and custody blockers', () => {
  const projection = projectPickupReadiness('trip', [
    {
      ...ready,
      order_status: 'PLACED',
      freight_accepted: false,
      quote_state: 'AWAITING_FLEET',
      cargo_ready: false,
      challenge_state: 'NONE',
    },
  ]);
  expect(projection.canRecordArrival).toBe(true);
  expect(projection.canDepart).toBe(false);
  expect(projection.consignments[0]?.canLoad).toBe(false);
  expect(projection.consignments[0]?.blockers.map((item) => item.code)).toEqual(
    ['ORDER_NOT_CONFIRMED', 'CARGO_NOT_READY', 'PICKUP_CODE_REQUIRED'],
  );
});

it('does not mark cancelled cargo or a replaced quote as departure ready', () => {
  expect(
    projectPickupReadiness('trip', [
      { ...ready, consignment_status: 'CANCELLED' },
    ]).canDepart,
  ).toBe(false);
  const revised = projectPickupReadiness('trip', [
    { ...ready, freight_accepted: false, quote_state: 'AWAITING_BUYER' },
  ]);
  expect(revised.canDepart).toBe(false);
  expect(revised.consignments[0]?.canLoad).toBe(false);
  expect(revised.consignments[0]?.blockers.map((item) => item.code)).toContain(
    'FREIGHT_NOT_ACCEPTED',
  );
});

it('assigns an absent or expired current quote to Fleet', () => {
  const missing = projectPickupReadiness('trip', [
    {
      ...ready,
      freight_accepted: false,
      quote_state: 'AWAITING_FLEET',
      challenge_state: 'NONE',
    },
  ]);
  expect(missing.consignments[0]?.blockers[0]).toMatchObject({
    code: 'FREIGHT_PRICE_REQUIRED',
    responsibleRole: 'BUYER',
  });
});

it('requires an active challenge and acknowledged assignment for verification', () => {
  const pending = projectPickupReadiness('trip', [
    {
      ...ready,
      assignment_status: 'PENDING_ACK',
      trip_status: 'AWAITING_ACK',
      challenge_state: 'EXPIRED',
    },
  ]);
  expect(pending.canRecordArrival).toBe(false);
  expect(pending.consignments[0]?.canVerifyCode).toBe(false);
  expect(pending.consignments[0]?.canIssueCode).toBe(true);
  const active = projectPickupReadiness('trip', [
    { ...ready, challenge_state: 'ACTIVE' },
  ]);
  expect(active.consignments[0]?.canVerifyCode).toBe(true);
  expect(active.canDepart).toBe(false);
  expect(active.consignments[0]?.canLoad).toBe(false);
});

it('allows loading only after commercial, cargo and current-driver code checks', () => {
  expect(projectPickupReadiness('trip', [ready]).consignments[0]?.canLoad).toBe(
    true,
  );
  expect(
    projectPickupReadiness('trip', [
      { ...ready, driver_duty_status: 'off_duty' },
    ]).consignments[0]?.canLoad,
  ).toBe(false);
  expect(
    projectPickupReadiness('trip', [
      { ...ready, driver_duty_status: 'off_duty' },
    ]).consignments[0]?.blockers.map((item) => item.code),
  ).toContain('DRIVER_OFF_DUTY');
  expect(
    projectPickupReadiness('trip', [
      { ...ready, challenge_state: 'VERIFIED_OTHER_DRIVER' },
    ]).consignments[0]?.canLoad,
  ).toBe(false);
});

it('keeps departure blocked until every pooled consignment has its own verified handover', () => {
  const pooled = projectPickupReadiness('trip', [
    ready,
    {
      ...ready,
      consignment_id: 'second',
      challenge_state: 'NONE',
    },
  ]);
  expect(pooled.consignments.map((item) => item.canLoad)).toEqual([
    true,
    false,
  ]);
  expect(pooled.canDepart).toBe(false);
});
