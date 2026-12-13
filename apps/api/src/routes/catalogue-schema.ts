import { z } from 'zod';
import { bookingLocation } from '../booking-location.js';
import { savedLocationSelection } from '../operational-location-snapshot.js';
import { lotPackingLinksSchema } from '../lot-packing.js';
const uuid = z.uuid();
export const unitCode = z.enum([
  'KG',
  'TONNE',
  'MT',
  'QUINTAL',
  'LITRE',
  'PIECE',
  'BAG',
  'BOX',
  'CARTON',
]);
export const unitsPerPack = z.number().positive().multipleOf(0.0001);
export const createLotSchema = z.object({
  sellerBusinessId: uuid,
  commodityId: uuid.optional(),
  categoryId: uuid.optional(),
  subcategoryName: z.string().trim().min(2).max(120).optional(),
  customCategoryName: z.string().trim().min(2).max(120).optional(),
  customCommodityName: z.string().trim().min(2).max(160).optional(),
  title: z.string().trim().min(2).max(180),
  description: z.string().max(4000).optional(),
  unitCode,
  unitsPerPack: unitsPerPack.optional(),
  askingPriceMinor: z.number().int().nonnegative().safe(),
  availableQty: z.number().nonnegative(),
  minimumOrderQty: z.number().positive(),
  supplyMode: z.enum(['STOCKED', 'ON_DEMAND']).default('STOCKED'),
  leadTimeDays: z.number().int().min(1).max(365).optional(),
  originLocation: z.union([savedLocationSelection, bookingLocation]).optional(),
  packingProfiles: lotPackingLinksSchema,
});
