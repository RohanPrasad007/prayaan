import { z } from 'zod';

export const driverLocationBatchSchema = z.object({
  events: z.array(z.object({
    clientEventId: z.uuid(),
    latitude: z.number().finite().min(-90).max(90),
    longitude: z.number().finite().min(-180).max(180),
    accuracyM: z.number().finite().min(0).max(5000),
    capturedAt: z.iso.datetime({ offset: true }),
  })).min(1).max(50),
});
