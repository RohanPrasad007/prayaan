import { z } from 'zod';

export const createBusinessSchema = z.object({
  name: z.string().trim().min(2).max(160),
  kind: z.enum(['VENDOR', 'FLEET_OWNER']),
  capabilities: z.array(z.enum(['BUYER', 'SELLER', 'FLEET_OPERATOR'])).min(1),
});

export const selfDispatchSettingsSchema = z.object({
  enabled: z.boolean(),
});
