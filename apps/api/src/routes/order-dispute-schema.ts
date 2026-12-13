import { z } from "zod";

const uuid = z.uuid();
export const reportOrderDisputeSchema = z.object({
  businessId: uuid,
  orderId: uuid,
  consignmentId: uuid,
  category: z.enum(["QUALITY_MISMATCH", "WEIGHT_SHORTAGE", "TRANSIT_DAMAGE", "DELIVERY_DELAY", "MISSING_EVIDENCE", "OTHER"]),
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(10).max(4000),
  desiredOutcome: z.enum(["PARTIAL_REFUND", "REPLACEMENT", "FREIGHT_ADJUSTMENT", "INVESTIGATION"]),
});
export const updateOrderDisputeSchema = z.object({
  businessId: uuid,
  message: z.string().trim().min(2).max(4000),
});
