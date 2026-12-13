import { config } from './config.js';
export interface PickupReadinessRow {
  consignment_id: string;
  trip_status: string;
  assignment_status: string;
  driver_duty_status: string;
  consignment_status: string;
  cargo_ready: boolean;
  order_status: string;
  freight_accepted: boolean;
  quote_state: 'ACCEPTED' | 'AWAITING_FLEET' | 'AWAITING_BUYER';
  challenge_state: string;
  latest_code_issued_at: Date | null;
}

interface Blocker {
  code: string;
  responsibleRole: 'BUYER' | 'SELLER' | 'DRIVER' | 'FLEET';
  action: string;
}

export function projectPickupReadiness(
  tripId: string,
  rows: PickupReadinessRow[],
  now = Date.now(),
) {
  const trip = rows[0];
  const canRecordArrival =
    ['ACKNOWLEDGED', 'IN_PROGRESS'].includes(trip?.trip_status ?? '') &&
    trip?.assignment_status === 'ACKNOWLEDGED';
  const consignments = rows.map((row) => {
    const blockers: Blocker[] = [];
    if (row.order_status !== 'CONFIRMED')
      blockers.push({
        code: 'ORDER_NOT_CONFIRMED',
        responsibleRole: 'BUYER',
        action: 'Complete the order advance and confirmation',
      });
    else if (!row.freight_accepted)
      blockers.push(
        row.quote_state === 'AWAITING_FLEET'
          ? {
              code: 'FREIGHT_PRICE_REQUIRED',
              responsibleRole: 'BUYER',
              action: `Calculate ${config.APP_NAME} freight after the seller confirms packing and final measurements`,
            }
          : {
              code: 'FREIGHT_NOT_ACCEPTED',
              responsibleRole: 'BUYER',
              action:
                'Accept the calculated freight for every active order consignment',
            },
      );
    if (row.consignment_status !== 'ASSIGNED')
      blockers.push({
        code: 'CONSIGNMENT_UNAVAILABLE',
        responsibleRole: 'FLEET',
        action: 'Resolve the consignment assignment',
      });
    if (!row.cargo_ready)
      blockers.push({
        code: 'CARGO_NOT_READY',
        responsibleRole: 'SELLER',
        action: 'Confirm packaged cargo is ready at pickup',
      });
    if (
      !['AWAITING_ACK', 'ACKNOWLEDGED', 'IN_PROGRESS'].includes(row.trip_status)
    )
      blockers.push({
        code: 'TRIP_NOT_AWAITING_PICKUP',
        responsibleRole: 'FLEET',
        action: 'Check the active trip state',
      });
    if (row.assignment_status !== 'ACKNOWLEDGED')
      blockers.push({
        code: 'ASSIGNMENT_NOT_ACKNOWLEDGED',
        responsibleRole: 'DRIVER',
        action: 'Acknowledge the current assignment',
      });
    if (!(
      row.driver_duty_status === 'on_duty' ||
      (row.trip_status === 'IN_PROGRESS' &&
        row.driver_duty_status === 'on_trip')
    ))
      blockers.push({
        code: 'DRIVER_OFF_DUTY',
        responsibleRole: 'DRIVER',
        action: 'Go on duty before loading or departure',
      });
    if (row.challenge_state !== 'VERIFIED')
      blockers.push({
        code:
          row.challenge_state === 'ACTIVE'
            ? 'PICKUP_CODE_AWAITING_VERIFICATION'
            : 'PICKUP_CODE_REQUIRED',
        responsibleRole: 'SELLER',
        action:
          row.challenge_state === 'ACTIVE'
            ? 'Ask the seller for the current pickup code'
            : 'Ask the seller to issue a new pickup code',
      });
    const commercialReady =
      row.order_status === 'CONFIRMED' && row.freight_accepted;
    const cargoReady = row.consignment_status === 'ASSIGNED' && row.cargo_ready;
    const pickupTripReady = [
      'AWAITING_ACK',
      'ACKNOWLEDGED',
      'IN_PROGRESS',
    ].includes(row.trip_status);
    const codeRateLimited =
      row.latest_code_issued_at !== null &&
      now - new Date(row.latest_code_issued_at).getTime() < 60_000;
    return {
      consignmentId: row.consignment_id,
      consignmentStatus: row.consignment_status,
      orderStatus: row.order_status,
      cargoReady: row.cargo_ready,
      freightAccepted: row.freight_accepted,
      quoteState: row.quote_state,
      challengeState: row.challenge_state,
      blockers,
      canIssueCode:
        commercialReady &&
        cargoReady &&
        pickupTripReady &&
        row.challenge_state !== 'VERIFIED' &&
        !codeRateLimited,
      canVerifyCode:
        commercialReady &&
        cargoReady &&
        canRecordArrival &&
        row.challenge_state === 'ACTIVE',
      canLoad:
        commercialReady &&
        cargoReady &&
        canRecordArrival &&
        (row.driver_duty_status === 'on_duty' ||
          (row.trip_status === 'IN_PROGRESS' &&
            row.driver_duty_status === 'on_trip')) &&
        row.challenge_state === 'VERIFIED',
      codeVerified: row.challenge_state === 'VERIFIED',
    };
  });
  const canDepart =
    trip?.trip_status === 'ACKNOWLEDGED' &&
    canRecordArrival &&
    trip?.driver_duty_status === 'on_duty' &&
    consignments.length > 0 &&
    consignments.every(
      (item) =>
        item.codeVerified &&
        item.cargoReady &&
        item.consignmentStatus === 'ASSIGNED' &&
        item.orderStatus === 'CONFIRMED' &&
        item.freightAccepted,
    );
  return {
    tripId,
    tripStatus: trip?.trip_status ?? null,
    canRecordArrival,
    canDepart,
    consignments,
  };
}
