'use client';
import type { VendorCheckoutFreightPreview } from '@vt/api-contract';
import { useWorkflowMessages } from '@/i18n/workflow-messages';

/** Server version-bound allowances; never a client estimate or measured cargo. */
export function CheckoutPackingSummary({
  preview,
  productNames = {},
  sellerNames = {},
}: {
  preview: VendorCheckoutFreightPreview;
  productNames?: Record<string, string>;
  sellerNames?: Record<string, string>;
}) {
  const vt = useWorkflowMessages();

  return (
    <section
      aria-label={vt('mc57dce524180')}
      className="space-y-3 rounded-xl border border-[#D7E4DC] bg-white p-4 text-sm"
    >
      <h3 className="font-semibold">{vt('m046f6e60a54c')}</h3>
      <p className="text-xs text-[#526A5B]">{vt('m40020b0d65c3')} </p>
      {preview.consignments.map((cargo) => (
        <div
          key={cargo.sellerBusinessId}
          className="space-y-2 rounded-lg border border-[#D7E4DC] p-3"
        >
          <h4 className="font-medium">
            {sellerNames[cargo.sellerBusinessId] || vt('m44cdd395fa2c')}
          </h4>
          <p className="text-[#104426]">
            {cargo.packing.packageCount} {vt('m1d912a79ec92')}{' '}
            {cargo.packing.volumeM3} m³ ·{' '}
            {cargo.packing.grossWeightKgUpperBound} {vt('m14aa53692d33')}
          </p>
          <ul className="space-y-1 text-xs text-[#526A5B]">
            {cargo.selectedProfiles.map((p) => (
              <li key={p.lotId}>
                {productNames[p.lotId] || vt('mfb9ef894175c')}{' '}
                {vt('m18afd5e4698b')} {p.profileVersion} {vt('m527807109d59')}{' '}
                {p.quantity}
              </li>
            ))}
          </ul>
          <details className="text-xs text-[#526A5B]">
            <summary className="cursor-pointer py-1">
              {vt('m5537896a53ae')}{' '}
            </summary>
            {cargo.selectedProfiles.map((p) => (
              <p key={p.lotId} className="mt-2 break-all">
                {vt('mfc7f1aa2054c')} {p.lotId} {vt('m7346f354df0f')}{' '}
                {p.profileId} {vt('m5ca4f3850ccc')} {p.profileVersion}{' '}
                {vt('m527807109d59')} {p.quantity}
              </p>
            ))}
          </details>
        </div>
      ))}
    </section>
  );
}
