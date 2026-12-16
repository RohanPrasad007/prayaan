import { z } from 'zod';
export const feedbackStatus = z.enum([
  'NEW',
  'IN_PROGRESS',
  'AWAITING_RESPONSE',
  'RESOLVED',
]);
export const feedbackCategory = z.enum(['BUG', 'SUGGESTION', 'GENERAL']);
export const feedbackRecord = z.object({
  id: z.uuid(),
  source: z.enum(['vendor', 'fleet', 'driver']),
  reporter_name: z.string(),
  business_name: z.string().nullable(),
  business_id: z.uuid().nullable(),
  category: feedbackCategory,
  subject: z.string(),
  description: z.string(),
  context_path: z.string(),
  reference: z.string(),
  status: feedbackStatus,
  assigned_to: z.string().nullable(),
  version: z.number().int().positive(),
  created_at: z.iso.datetime(),
  updated_at: z.iso.datetime(),
});
export const feedbackDetail = z.object({
  record: feedbackRecord,
  events: z.array(
    z.object({
      id: z.uuid(),
      body: z.string(),
      internal: z.boolean(),
      author_kind: z.enum(['USER', 'ADMIN']),
      status: feedbackStatus,
      created_at: z.iso.datetime(),
    }),
  ),
});
export const feedbackPage = z.object({
  items: z.array(feedbackRecord),
  nextOffset: z.number().int().nonnegative().nullable(),
});
export const feedbackList = z.object({
  businessId: z.uuid().optional(),
  source: z.enum(['vendor', 'fleet', 'driver']).optional(),
  category: feedbackCategory.optional(),
  status: feedbackStatus.optional(),
  since: z.iso.datetime().optional(),
  offset: z.coerce.number().int().min(0).max(10000).default(0),
  limit: z.coerce.number().int().min(1).max(50).default(25),
});
export const feedbackCreate = z
  .object({
    clientRequestId: z.uuid(),
    businessId: z.uuid().optional(),
    category: feedbackCategory,
    subject: z.string().trim().min(5).max(160),
    description: z.string().trim().min(10).max(4000),
    contextPath: z
      .string()
      .max(200)
      .regex(/^$|^\/[a-zA-Z0-9_\-/()[\]]*$/)
      .default(''),
    reference: z.string().trim().max(160).default(''),
  })
  .strict();
export const feedbackAction = z
  .object({
    clientRequestId: z.uuid(),
    expectedVersion: z.number().int().positive(),
    body: z.string().trim().min(2).max(4000).optional(),
    internal: z.boolean().default(false),
    status: feedbackStatus.optional(),
    assignedTo: z.string().min(1).max(128).nullable().optional(),
  })
  .strict()
  .refine((v) => v.body || v.status || v.assignedTo !== undefined, {
    message: 'Enter a reply or change the status or assignee.',
  });
