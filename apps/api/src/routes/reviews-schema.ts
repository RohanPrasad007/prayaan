import { z } from 'zod';

const uuid = z.uuid();
export const reviewScoresSchema = z.object({
  overall: z.number().int().min(1).max(5),
  communication: z.number().int().min(1).max(5),
  timeliness: z.number().int().min(1).max(5),
  comment: z.string().trim().max(2000).nullable().optional(),
});
export const createReviewSchema = reviewScoresSchema.extend({
  consignmentId: uuid, reviewerBusinessId: uuid, subjectBusinessId: uuid,
});
export const editReviewSchema = reviewScoresSchema.extend({ expectedVersion: z.number().int().positive() });
export const moderateReviewSchema = z.object({
  status: z.enum(['PUBLISHED', 'HIDDEN']),
  reason: z.string().trim().min(5).max(500),
  expectedVersion: z.number().int().positive(),
});
