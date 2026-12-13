import type { VendorCheckoutFreightPreview } from '@vt/api-contract';

/** The server's version-bound preview, never a client estimate or cargo acceptance. */
export function CheckoutPackingSummary({
  preview,
}: {
  preview: VendorCheckoutFreightPreview;
}) {
  return (
    <section aria-label="Version-bound packing preview">
      <h3>Packing used for this freight preview</h3>
      {preview.consignments.map((cargo) => (
        <div key={cargo.sellerBusinessId} className="my-2 rounded border p-3">
          <p>
            {cargo.packing.packageCount} outer packages ·{' '}
            {cargo.packing.volumeM3} m³ ·{' '}
            {cargo.packing.grossWeightKgUpperBound} kg gross allowance
          </p>
          {cargo.selectedProfiles.map((p) => (
            <p key={p.lotId}>
              Listing {p.lotId} · profile {p.profileId} version{' '}
              {p.profileVersion} · quantity {p.quantity}
            </p>
          ))}
          <p>
            Seller-declared planning only. Partial packages consume a full outer
            package. Review any seller correction before refreshing freight; KG
            and BAG cannot be silently substituted.
          </p>
        </div>
      ))}
    </section>
  );
}
