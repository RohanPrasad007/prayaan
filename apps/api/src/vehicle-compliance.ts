import type { PoolClient } from 'pg';
import { ApiError } from './errors.js';

export const requiredVehicleDocuments = [
  'REGISTRATION_CERTIFICATE',
  'FITNESS_CERTIFICATE',
  'INSURANCE_POLICY',
  'POLLUTION_UNDER_CONTROL',
] as const;

export async function vehicleCompliance(
  client: Pick<PoolClient, 'query'>,
  vehicleId: string,
): Promise<{
  ready: boolean;
  missing: string[];
}> {
  const result = await client.query(
    `select distinct on (document_type) document_type,status,valid_until::text as valid_until from app.vehicle_documents
     where vehicle_id=$1 and document_type=any($2::text[])
     order by document_type,created_at desc,id desc`,
    [vehicleId, requiredVehicleDocuments],
  );
  const latest = new Map(
    result.rows.map((row) => [row.document_type as string, row]),
  );
  const today = await client.query(
    "select (now() at time zone 'Asia/Kolkata')::date::text as day",
  );
  const day = today.rows[0].day as string;
  const missing = requiredVehicleDocuments.filter((kind) => {
    const doc = latest.get(kind);
    return (
      !doc ||
      doc.status !== 'DEMO_VERIFIED' ||
      (doc.valid_until && String(doc.valid_until).slice(0, 10) < day)
    );
  });
  return { ready: missing.length === 0, missing };
}

export async function requireDemoVehicleCompliance(
  client: Pick<PoolClient, 'query'>,
  vehicleId: string,
): Promise<void> {
  const compliance = await vehicleCompliance(client, vehicleId);
  if (!compliance.ready)
    throw new ApiError(
      409,
      'VEHICLE_DOCUMENTS_REQUIRED',
      `Current demo-reviewed RC, fitness, insurance and PUC documents are required: ${compliance.missing.join(', ')}`,
    );
}
