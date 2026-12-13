import { z } from 'zod';

export const markFleetNotificationReadSchema = z.object({
  read: z.literal(true),
});
