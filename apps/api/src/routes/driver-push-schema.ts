import { z } from 'zod';

export const registerDriverPushDeviceSchema = z.object({
  expoPushToken: z.string().min(10).max(300),
});
