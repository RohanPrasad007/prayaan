import { z } from 'zod';

export const createTripSchema = z.object({
  requestId: z.uuid(),
  capacityHoldId: z.uuid().optional(),
  fleetBusinessId: z.uuid().optional(),
  plannedStartAt: z.iso.datetime({ offset: true }),
  plannedEndAt: z.iso.datetime({ offset: true }),
});

export const attachTripConsignmentSchema = z.object({ requestId: z.uuid() });

export const assignTripSchema = z.object({
  driverId: z.uuid(),
  vehicleId: z.uuid(),
});

export const reassignTripSchema = z.object({
  currentAssignmentId: z.uuid(),
  driverId: z.uuid(),
  vehicleId: z.uuid(),
  reason: z.string().trim().min(3).max(500).optional(),
});
