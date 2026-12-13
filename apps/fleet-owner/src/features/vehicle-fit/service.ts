import { z } from 'zod';
import { httpClient } from '@/api/client/httpClient';
const version = z.number().int().positive();
const candidate = z.object({
  vehicleId: z.uuid(),
  cargoVersion: version,
  packingVersion: version.nullable(),
  staticChecksPassed: z.boolean(),
  reasons: z.array(z.string().min(1)),
  windowAssessment: z.enum([
    'NOT_CHECKED',
    'RECORDED_CONFLICT',
    'NO_RECORDED_CONFLICT',
  ]),
  physicalFitReviewRequired: z.literal(true),
  scheduleAndReservationReviewRequired: z.literal(true),
  binding: z.literal(false),
});
const snapshot = z
  .object({
    requestId: z.uuid(),
    requestStatus: z.string().min(1),
    consignmentId: z.uuid(),
    cargoVersion: version,
    packingVersion: version.nullable(),
    window: z
      .object({
        plannedStartAt: z.iso.datetime({ offset: true }),
        plannedEndAt: z.iso.datetime({ offset: true }),
      })
      .nullable(),
    assessedAt: z.iso.datetime({ offset: true }),
    binding: z.literal(false),
    candidates: z.array(candidate).max(100),
  })
  .superRefine((value, ctx) => {
    if (
      new Set(value.candidates.map((x) => x.vehicleId)).size !==
      value.candidates.length
    )
      ctx.addIssue({
        code: 'custom',
        message: 'Duplicate vehicle fit records',
      });
    for (const item of value.candidates)
      if (
        item.cargoVersion !== value.cargoVersion ||
        item.packingVersion !== value.packingVersion ||
        (item.staticChecksPassed &&
          (item.reasons.length > 0 || !item.packingVersion))
      )
        ctx.addIssue({
          code: 'custom',
          message: 'Inconsistent fit revision/results',
        });
  });
export type FitSnapshot = z.infer<typeof snapshot>;
export type FitWindow = { plannedStartAt: string; plannedEndAt: string };
export async function readVehicleFit(
  requestId: string,
  businessId: string,
  window?: FitWindow,
): Promise<FitSnapshot> {
  const response = await httpClient.get<unknown>(
    `/api/v1/transport-requests/${encodeURIComponent(requestId)}/vehicle-fit-preview`,
    { params: { businessId, ...window }, cache: 'no-store' },
  );
  const parsed = snapshot.safeParse(response);
  if (!parsed.success)
    throw new Error(
      'Vehicle fit information is incomplete. Refresh this request; no fit or reservation is confirmed.',
    );
  const result = parsed.data;
  if (
    result.requestId !== requestId ||
    JSON.stringify(result.window) !== JSON.stringify(window ?? null)
  )
    throw new Error('Vehicle fit context changed. Refresh this request.');
  if (
    result.candidates.some((item) =>
      window
        ? item.windowAssessment === 'NOT_CHECKED'
        : item.windowAssessment !== 'NOT_CHECKED',
    )
  )
    throw new Error(
      'Vehicle planning-window assessment is inconsistent. Refresh this request.',
    );
  return result;
}
const reasons: Record<string, string> = {
  PACKING_DECLARATION_REQUIRED: 'Seller packing declaration is missing.',
  CARGO_MEASUREMENTS_REQUIRED:
    'Cargo weight or volume is missing; ask the Seller to record it.',
  VEHICLE_NOT_AVAILABLE: 'Vehicle is not currently available.',
  VEHICLE_DOCUMENT_REVIEW_REQUIRED:
    'Current Admin vehicle/document approval is required.',
  PAYLOAD_EXCEEDED: 'Gross weight exceeds payload capacity (kg).',
  VOLUME_EXCEEDED: 'Packed volume exceeds cargo capacity (m³).',
  VEHICLE_CARGO_LENGTH_REQUIRED:
    'Fleet must declare this vehicle’s usable cargo length in Vehicles → Edit before this package can be matched.',
  VEHICLE_INCOMPATIBLE:
    'Body, refrigeration, hazardous-cargo or package-length constraint is incompatible or unknown.',
};
export const fitReason = (code: string) =>
  reasons[code] ?? `Additional review required (${code}).`;
