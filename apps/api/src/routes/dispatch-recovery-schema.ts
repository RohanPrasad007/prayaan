import { z } from 'zod';

export const dispatchRecoverySchema = z.object({
  data: z.object({
    requestId: z.uuid(),
    businessId: z.uuid(),
    mode: z.enum(['NEW', 'RESUME', 'ASSIGNED', 'CLOSED', 'BLOCKED']),
    reason: z.string().nullable(),
    assignmentId: z.uuid().nullable(),
    trip: z
      .object({
        id: z.uuid(),
        publicRef: z.string().nullable(),
        version: z.number().int().positive(),
        status: z.string(),
        plannedStartAt: z.iso.datetime({ offset: true }),
        plannedEndAt: z.iso.datetime({ offset: true }),
        plannedVehicleId: z.uuid().nullable(),
        routeSaved: z.boolean(),
        requestIds: z.array(z.uuid()),
      })
      .nullable(),
  }),
});

export const unfinishedScheduleSchema = z
  .object({
    businessId: z.uuid(),
    expectedTripVersion: z.number().int().positive(),
    plannedStartAt: z.iso.datetime({ offset: true }),
    plannedEndAt: z.iso.datetime({ offset: true }),
    reason: z.string().trim().min(20).max(1000),
  })
  .strict()
  .refine(
    (value) =>
      Date.parse(value.plannedEndAt) > Date.parse(value.plannedStartAt) &&
      Date.parse(value.plannedEndAt) - Date.parse(value.plannedStartAt) <=
        90 * 86_400_000,
    {
      message: 'Choose a positive window no longer than 90 days',
      path: ['plannedEndAt'],
    },
  );
