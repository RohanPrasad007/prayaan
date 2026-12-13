import { z } from 'zod';
import { ApiError } from './errors.js';
import { bookingDetails } from './booking-location.js';
import {
  calculatePackingPlan,
  packingProfileDeclarationSchema,
} from './packing-plan.js';
import { addressCoordinate, roadRoute } from './road-routing.js';
import { pricePlatformCargo } from './platform-tariff.js';

const linkedProfile = z.object({
  profileId: z.uuid(),
  profileVersion: z.number().int().positive(),
  isDefault: z.boolean(),
  archived: z.boolean(),
  saleUnitCode: z.string(),
  declaration: z.object({
    unitsPerPack: z.string(),
    packageType: z.string(),
    lengthMm: z.number(),
    widthMm: z.number(),
    heightMm: z.number(),
    grossWeightGrams: z.number(),
    stackable: z.boolean(),
    maxStackHeightMm: z.number().nullable().optional(),
  }),
});
export type CheckoutLotLine = {
  lot: {
    id: string;
    seller_business_id: string;
    unit_code: string;
    origin_location: unknown;
    lead_time_days?: number | null;
    packing_profiles: unknown;
  };
  quantity: string;
};

/** Also used at offer acceptance: validating packing must not require a route
 * provider or a delivery gate that the buyer has not selected yet. */
export function listingPackingDeclaration(item: CheckoutLotLine) {
  const options = z
    .array(linkedProfile)
    .max(20)
    .safeParse(item.lot.packing_profiles);
  const defaults = options.success
    ? options.data.filter((p) => p.isDefault)
    : [];
  const selected = defaults[0];
  if (
    defaults.length !== 1 ||
    !selected ||
    selected.archived ||
    selected.saleUnitCode !== item.lot.unit_code
  )
    throw new ApiError(
      409,
      'LISTING_PACKING_REQUIRED',
      'Each listing needs an active default packing profile matching its sale unit',
    );
  const declaration = packingProfileDeclarationSchema.safeParse({
    ...selected.declaration,
    maxStackHeightMm: selected.declaration.maxStackHeightMm ?? undefined,
  });
  if (!declaration.success)
    throw new ApiError(
      409,
      'LISTING_PACKING_REQUIRED',
      'The linked physical declaration is invalid; ask the seller to repair the listing',
    );
  return {
    lotId: item.lot.id,
    profileId: selected.profileId,
    profileVersion: selected.profileVersion,
    quantity: item.quantity,
    ...declaration.data,
  };
}

/** Shared physical preflight for acceptance and booking. No provider calls or writes. */
export function validateListingPacking(lines: readonly CheckoutLotLine[]) {
  const declarations = lines.map(listingPackingDeclaration);
  const bindings = declarations.map((d, index) => ({
    lotId: d.lotId,
    profileId: d.profileId,
    profileVersion: d.profileVersion,
    saleUnitCode: lines[index]!.lot.unit_code,
    quantity: d.quantity,
    unitsPerPack: d.unitsPerPack,
    lengthMm: d.lengthMm,
    widthMm: d.widthMm,
    heightMm: d.heightMm,
  }));
  const check = (items: typeof declarations) => {
    try {
      return calculatePackingPlan(items);
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.code === 'PACKING_PLAN_TOO_LARGE'
      ) {
        const relevant = bindings.filter((b) =>
          items.some((d) => d.lotId === b.lotId),
        );
        throw new ApiError(
          error.status,
          error.code,
          `${error.message} Linked packing: ${relevant.map((b) => `listing ${b.lotId}, profile ${b.profileId} version ${b.profileVersion}, ${b.unitsPerPack} ${b.saleUnitCode}/pack, ${b.lengthMm}×${b.widthMm}×${b.heightMm} mm`).join('; ')}.`,
          undefined,
          {
            ...(error.details as object),
            bindings: relevant,
            recovery: 'SELLER_REVIEW_LISTING_PACKING',
          },
        );
      }
      throw error;
    }
  };
  // Identify a single bad listing before reporting an aggregate seller load.
  for (const declaration of declarations) check([declaration]);
  return { declarations, plan: check(declarations) };
}

/** Read-only physical/road planning. Callers authorize Buyer and resolve live lot,
 * agreement prices and saved destination before invoking this; no client price,
 * distance or invented measurement is accepted here. No business write occurs.
 */
export async function prepareListingFreight(
  lines: readonly CheckoutLotLine[],
  destination: unknown,
) {
  if (!lines.length || lines.length > 100)
    throw new ApiError(
      400,
      'INVALID_CHECKOUT_ITEMS',
      'Use one to one hundred distinct listing items',
    );
  if (new Set(lines.map((l) => l.lot.id)).size !== lines.length)
    throw new ApiError(400, 'DUPLICATE_LOT', 'A listing must appear only once');
  const groups = new Map<string, CheckoutLotLine[]>();
  for (const line of lines) {
    const list = groups.get(line.lot.seller_business_id) ?? [];
    list.push(line);
    groups.set(line.lot.seller_business_id, list);
  }
  const localPlans = [];
  for (const [sellerBusinessId, items] of [...groups.entries()].sort(
    ([a], [b]) => a.localeCompare(b),
  )) {
    const booking = bookingDetails(
      items.map((i) => i.lot),
      destination,
    );
    const { declarations, plan } = validateListingPacking(items);
    const originPoint = addressCoordinate(booking.origin),
      destinationPoint = addressCoordinate(booking.destination);
    if (!originPoint || !destinationPoint)
      throw new ApiError(
        409,
        'ROUTE_PIN_REQUIRED',
        'Both pickup and delivery gates need real coordinates before freight can be previewed',
      );
    localPlans.push({
      sellerBusinessId,
      booking,
      declarations,
      // A pre-order seller declaration never replaces final packed measurement.
      plan: { ...plan, finalPackedMeasurementRequired: true as const },
      originPoint,
      destinationPoint,
    });
  }
  // Reject the entire invalid cart before spending provider quota on any seller.
  const prepared = [];
  for (const {
    sellerBusinessId,
    booking,
    declarations,
    plan,
    originPoint,
    destinationPoint,
  } of localPlans) {
    let route;
    try {
      route = await roadRoute(originPoint, destinationPoint);
    } catch {
      route = null;
    }
    if (!route)
      throw new ApiError(
        503,
        'ROUTE_UNAVAILABLE',
        'Road distance and travel time are unavailable; no price or order was created',
      );
    const calculation = pricePlatformCargo(
      route.distanceM,
      Number(plan.grossWeightKgUpperBound),
      Number(plan.volumeM3),
      route.durationSeconds,
    );
    prepared.push({
      sellerBusinessId,
      booking,
      declarations,
      plan,
      route,
      calculation,
      measurementSource: 'SELLER_DECLARED_PLANNING' as const,
      finalPackedMeasurementRequired: true as const,
    });
  }
  return prepared;
}
