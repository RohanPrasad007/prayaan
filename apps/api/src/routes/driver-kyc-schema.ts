import { z } from 'zod';
import { driverMediaUploadIntentSchema } from './driver-media-schema.js';

export const driverKycUploadIntentSchema = z.strictObject({
  ...driverMediaUploadIntentSchema.shape,
  documentType: z.enum(['AADHAAR_FRONT', 'AADHAAR_BACK', 'DRIVING_LICENSE']),
});

export const driverKycSubmissionSchema = z.strictObject({
  documentAssetIds: z.array(z.uuid()).min(2).max(3),
  consentVersion: z.string().trim().min(2).max(40),
});
