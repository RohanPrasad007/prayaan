# Vendor dashboard UX verification — card 394

Trello: https://trello.com/c/eYfDRlfa

## Changes and correctness

The Buyer/Seller dashboard now prioritizes review work, then compact counts and per-consignment order rows. Selling includes packing/readiness/pickup work and the existing listing editor. Green branding remains. Mobile action labels stack below readable descriptions.

Movement counts use authoritative consignment/self-dispatch status. A moving pooled trip does not imply every load was collected. Unknown raw cargo status stays unknown. Counts explicitly describe loaded records.

Dashboard order reads now select the requested Buyer or Seller list before hydrating up to 15 recent records. The shared Orders-list implementation previously combined Buyer records first and hydrated only its first 15, potentially hiding Seller work in dual-role businesses. This dashboard-only read reports partial detail failures, withholds incomplete totals and never converts missing details to an empty successful view. Existing Orders-page behaviour is unchanged.

Open/countered conversations exclude expired and closed records. Known counterparty proposals get a review link; the exact authorized thread is selected through the offer query. An unrecognized thread does not fall back to another conversation. Seller pickup links target the existing pickup panel. Buyer delivery links target the exact consignment card; receipt selection/authorization still happens on Order Details. No dashboard shortcut issues codes, accepts freight or records payments.

Missing money snapshots remain unavailable rather than zero. The recorded goods-value metric excludes cancelled orders; Seller values use only their own non-cancelled consignments. Missing order timestamps no longer become a fabricated current timestamp.

## Validation

- PASS: Vendor typecheck, lint and regression suite (final command results recorded on the card/PR).
- PASS: selector tests for mixed pooled stages, role/business scoping, supported next actions, active/expired conversations, deterministic ordering and unknown monetary data.
- PASS: component tests for failed/stale requests, independent recovery, delayed business switch, hidden unavailable capability switches and partial detail failure.
- PASS: order-service tests for Buyer-heavy/Seller-role hydration and a bounded 15-detail read with explicit failures.
- PASS: conversation deep links select only the requested authorized record.
- PASS: isolated browser fixture checked Buyer/Seller switching, work rows, links, counts and desktop/mobile layout. Both mobile views had no horizontal overflow; no API write requests occurred.

Browser API/session responses were synthetic, read-only and isolated to the test tab. Final screenshots were taken after a full page navigation to avoid stale development refresh output. Before screenshots use the main-branch dashboard with the same fixtures. These screenshots verify UI presentation, not live authentication or fulfilment policy.

NOT RUN: live authenticated two-order pooled fulfilment, live payment/freight/PIN operations, screen-reader or physical-device walkthrough. No real business records were changed. A 10/10 UX score remains a user-testing ambition, not a self-awarded guarantee.

## Buyer

Before desktop:
![Before Buyer desktop](before-buyer-desktop.png)

After desktop:
![After Buyer desktop](after-buyer-desktop.png)

Before mobile:
![Before Buyer mobile](before-buyer-mobile.png)

After mobile:
![After Buyer mobile](after-buyer-mobile.png)

## Seller

Before desktop:
![Before Seller desktop](before-seller-desktop.png)

After desktop:
![After Seller desktop](after-seller-desktop.png)

Before mobile:
![Before Seller mobile](before-seller-mobile.png)

After mobile:
![After Seller mobile](after-seller-mobile.png)

## Independent merge review — 14 December 2026

Reviewed on main 14224ae5 merged into the dashboard branch (local revision 16fe7ca5). Full Vendor regression: 106 files / 789 tests passed; Vendor typecheck, lint and production build passed. Reviewed role-first bounded hydration, business isolation, per-consignment movement, partial and stale reads, unknown monetary values and exact authorized conversation links. The browser screenshots above are the author's isolated fixture evidence; this review did not repeat live or device acceptance. Vercel deployment checks remain blocked by the account limit, not established as passing.
