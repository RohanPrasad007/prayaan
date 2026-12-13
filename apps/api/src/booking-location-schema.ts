import { z } from "zod";

const city = z.string().trim().min(2).max(100).transform((value) => value.toLowerCase().replace(/\s+/g, " "));
export const bookingLocation = z.object({
  locationName: z.string().trim().min(2).max(180).optional(),
  city,
  address: z.string().trim().min(5).max(500).optional(),
  state: z.string().trim().min(2).max(100).optional(),
  pincode: z.string().regex(/^\d{6}$/).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
}).passthrough().refine((value) => (value.latitude === undefined) === (value.longitude === undefined),
  { message: "Latitude and longitude must be supplied together" })
  .transform((value) => ({ ...value, locationName: value.locationName ?? value.city }));
export type BookingLocation = z.infer<typeof bookingLocation>;
