import { z } from 'zod';

export const driverMediaUploadIntentSchema = z.object({
  mimeType: z.enum(['image/jpeg', 'image/png']),
  sizeBytes: z.number().int().positive().max(6_000_000),
});

export const driverEvidenceSchema = z.object({
  kind: z.enum(['LOADING', 'UNLOADING', 'DELIVERY', 'INCIDENT']),
  mediaAssetId: z.uuid(),
  metadata: z.record(z.string(), z.unknown()).default({}),
});
