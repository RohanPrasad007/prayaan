import type { ProductListing } from '@/types/product';
export type ListingFilter =
  'all' | 'published' | 'draft' | 'out_of_stock' | 'inactive';
export type ListingSort = 'newest' | 'oldest' | 'name';
export function publication(listing: ProductListing): string {
  return (
    listing.publicationStatus ??
    ({
      active: 'PUBLISHED',
      out_of_stock: 'PUBLISHED',
      draft: 'DRAFT',
      inactive: 'INACTIVE',
    }[listing.status] ||
      'UNKNOWN')
  );
}
export function publicationLabel(listing: ProductListing) {
  return (
    {
      PUBLISHED: 'Published',
      DRAFT: 'Draft',
      PAUSED: 'Paused',
      ARCHIVED: 'Archived',
      INACTIVE: 'Inactive',
    }[publication(listing)] || 'Status unavailable'
  );
}
export function stockLabel(listing: ProductListing) {
  if (listing.supplyMode === 'ON_DEMAND') return 'Made to order';
  if (
    !Number.isFinite(listing.availableQuantity) ||
    listing.availableQuantity < 0
  )
    return 'Stock unavailable';
  return listing.availableQuantity === 0 ? 'Out of stock' : 'In stock';
}
export function matchesFilter(listing: ProductListing, filter: ListingFilter) {
  return (
    filter === 'all' ||
    (filter === 'published'
      ? publication(listing) === 'PUBLISHED'
      : filter === 'draft'
        ? publication(listing) === 'DRAFT'
        : filter === 'out_of_stock'
          ? stockLabel(listing) === 'Out of stock'
          : ['PAUSED', 'ARCHIVED', 'INACTIVE'].includes(publication(listing)))
  );
}
export function visibleListings(
  listings: readonly ProductListing[],
  filter: ListingFilter,
  search: string,
  sort: ListingSort,
) {
  const query = search.trim().toLowerCase();
  const date = (listing: ProductListing) => {
    const value = Date.parse(listing.createdAt);
    return Number.isFinite(value) ? value : 0;
  };
  return listings
    .filter(
      (listing) =>
        matchesFilter(listing, filter) &&
        (!query ||
          [listing.title, listing.commodity, listing.originLocation].some(
            (value) => value.toLowerCase().includes(query),
          )),
    )
    .sort(
      (a, b) =>
        (sort === 'name'
          ? a.title.localeCompare(b.title)
          : sort === 'oldest'
            ? date(a) - date(b)
            : date(b) - date(a)) || a.id.localeCompare(b.id),
    );
}
export function packingSummary(listing: ProductListing): {
  label: string;
  detail: string;
  needsReview: boolean;
} {
  const profiles = listing.packingProfiles;
  if (!profiles)
    return {
      label: 'Check packing',
      detail: 'Linked declaration details unavailable',
      needsReview: true,
    };
  if (!profiles.length)
    return {
      label: 'No packing linked',
      detail: 'Choose a declaration for this listing',
      needsReview: true,
    };
  const defaults = profiles.filter((profile) => profile.isDefault);
  if (defaults.length !== 1)
    return {
      label: 'Review packing selection',
      detail: `${profiles.length} linked declaration(s); one default needed`,
      needsReview: true,
    };
  const profile = defaults[0];
  if (
    profile.archived ||
    profile.saleUnitCode?.toUpperCase() !== listing.unit.toUpperCase()
  )
    return {
      label: 'Review linked packing',
      detail: 'Archived declaration or different sale unit',
      needsReview: true,
    };
  const d = profile.declaration;
  if (
    !d ||
    !Number.isInteger(profile.profileVersion) ||
    profile.profileVersion < 1 ||
    !Number.isFinite(Number(d.unitsPerPack)) ||
    Number(d.unitsPerPack) <= 0 ||
    !d.packageType ||
    [d.lengthMm, d.widthMm, d.heightMm, d.grossWeightGrams].some(
      (value) => !Number.isFinite(value) || value <= 0,
    )
  )
    return {
      label: 'Check packing details',
      detail: 'Linked declaration is incomplete',
      needsReview: true,
    };
  return {
    label: `${profile.name} · v${profile.profileVersion}`,
    detail: `${d.unitsPerPack} ${profile.saleUnitCode} per ${d.packageType}`,
    needsReview: false,
  };
}
