import { z } from 'zod';

export const putCartItemSchema = z.strictObject({
  buyerBusinessId: z.uuid(),
  quantity: z.number().positive().multipleOf(0.0001),
});
