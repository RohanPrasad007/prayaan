import type { PoolClient } from 'pg';
import { ApiError } from './errors.js';

export async function requireEwayForPickup(
  client: PoolClient,
  consignmentId: string,
  tripId: string,
): Promise<void> {
  const decision = await client.query(
    'select applicability,version from app.eway_decisions where consignment_id=$1',
    [consignmentId],
  );
  if (!decision.rows[0] || decision.rows[0].applicability === 'UNDECIDED')
    throw new ApiError(
      409,
      'EWAY_UNDECIDED',
      'Seller must record e-way applicability',
    );
  if (decision.rows[0].applicability === 'NOT_REQUIRED') return;
  const bill = await client.query(
    `select bill_number,valid_until,vehicle_number from app.eway_bill_records
     where consignment_id=$1 and decision_version=$2 and status='MANUALLY_REVIEWED'
     and issued_at<=now() and valid_until>now() order by created_at desc,id desc limit 1`,
    [consignmentId, decision.rows[0].version],
  );
  if (!bill.rows[0])
    throw new ApiError(
      409,
      'EWAY_REQUIRED',
      'Current party-supplied e-way evidence and manual review required',
    );
  const vehicle = await client.query(
    `select v.registration_number from app.trips t join app.vehicles v on v.id=t.planned_vehicle_id
     where t.id=$1`,
    [tripId],
  );
  if (
    !vehicle.rows[0] ||
    bill.rows[0].vehicle_number.replace(/[^A-Z0-9]/gi, '').toUpperCase() !==
      String(vehicle.rows[0].registration_number)
        .replace(/[^A-Z0-9]/gi, '')
        .toUpperCase()
  ) {
    throw new ApiError(
      409,
      'EWAY_VEHICLE_MISMATCH',
      'Bill vehicle does not match assigned vehicle',
    );
  }
}
