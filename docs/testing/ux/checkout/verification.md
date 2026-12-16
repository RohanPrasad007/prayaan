# Checkout — card 400

Card: https://trello.com/c/Eh5UzA3o
Base: origin/main 78c241ad. Existing checkout endpoints, exact money, shared method dialog, consent fingerprint, duplicate-write locks and durable order/payment recovery retained.

## Changes

Checkout now follows Delivery → Goods & freight → Confirmation, with a concise progress row and one primary action for the selected flow. Goods, estimated freight, preview total and demo advance remain distinct. Seller/product names lead the review; packing IDs remain in an accessible disclosure. Action checks name the responsible Buyer, Seller or Support rather than showing undirected failure prose.

Accepted checkout previously collected delivery on the page and then collected it again in the conversion dialog. The dialog now validates and reuses the confirmed page gate/receiver. Its standalone Trade Chat entry still collects delivery itself. Closing/retrying retains the same destination. Every conversion still checks for an existing durable order; no automatic payment is introduced. Accepted checkout opens the priced order, where its exact advance is reviewed.

A cached preview could remain displayed as current during refresh/error or after expiry. Summary and packing now display only a current, matching-business preview. Cart price changes also change the preview query key, so a same-quantity price refresh does not reuse an old amount. Existing payment code independently retains its freshness and consent checks.

Saved gate/address search appears before manually editable address/city fields. Empty untouched fields no longer show red validation; invalid entered values still do. Mobile grid constraints and wrapped receiver buttons prevent horizontal overflow. Session/business/checkout-mode scope remounts the page so an old delivery draft/dialog cannot carry into a different checkout.

The shared UPI/NEFT/RTGS review dialog is retained and visually grouped, with advance money prominent. Current Buyer name replaces its initial raw business ID when available. No method is selected automatically, no write happens merely by opening/selecting a method, and changed money/method requires fresh consent.

## Verification

PASS: full Vendor suite, 114 files / 831 tests. Final focused checkout/payment/packing suite, 7 files / 63 tests, including new price-change, provider retry and supplied-destination checks. Final typecheck, lint and diff check.

Coverage includes direct and accepted checkout, mixed cart/own-Seller blocks, expired/wrong-business/unavailable previews, changed cart price invalidation, retained gate on provider retry, supplied destination validation, standalone accepted gate entry, reuse of existing orders after failed conversion, account unmount during lookup, pending payment dialog retention, payment method/cancel/consent and reconciliation.

Browser PASS: isolated read-only fixture at 1280×900 and 390×844. Selected an existing confirmed Vadodara gate from the saved-gate control; address/city filled without manual coordinates. Confirmed the saved receiver and reviewed a synthetic preview. Shared dialog displayed ₹10,000 goods, ₹1,067.11 freight, ₹11,067.11 total and ₹2,213.42 advance. NEFT selection without consent kept Confirm disabled; Cancel retained checkout. No horizontal overflow after mobile sizing fix.

Injected a synthetic provider 503 after a successful preview: old total disappeared, payment disabled, recovery named Support and retained the selected gate. Accepted agreement checkout reused the page-confirmed address and receiver; its dialog contained no second input/select form. No order conversion or payment was submitted. Freight preview POSTs were fulfilled locally with synthetic data; all other write endpoints were locally rejected.

NOT RUN: live authenticated order/payment or location mutations, live geocoder selection, true lost network/database response, full Playwright end-to-end checkout, physical device/virtual keyboard and screen reader/full keyboard audit. Tests/fixtures do not certify a 10/10 usability score.

## Manual review steps

1. Enter from standard-only Cart. Identify the current step and goods subtotal; freight/total must be unavailable before calculation, never zero.
2. Choose a saved confirmed gate, or Find an address and confirm its actual entrance. Confirm the named receiver. Changing address/city must invalidate the gate; incomplete receiver prevents confirmation.
3. Check goods by Seller, quantities with exact sale units, packing allowances and linked versions. Confirm preview-only pricing is distinct from accepted freight and measured cargo.
4. Fail packing: identify Seller correction and Buyer refresh. Fail road geometry: retain the gate and retry; do not invent straight-line geometry or change addresses automatically.
5. Refresh a preview, let it expire, or change same-quantity cart prices. Old total must disappear while a fresh quote is unconfirmed. Payment remains blocked.
6. Open the demo dialog: no method selected, UPI/NEFT/RTGS available, explicit consent required. Cancel and reopen. Changing method or current terms clears approval. Confirm only against an authorized test fixture; preserve retry/reconciliation after ambiguous outcomes.
7. Open accepted checkout. Confirm gate/receiver once on the page. The review dialog reuses them; no second form. Its standalone Trade Chat entry still collects them. Existing orders reopen their original booked snapshots and payment state.
8. Test conversion lost-response recovery and reload using the same agreement; never create a duplicate. Switch business/mode while a dialog is open: no old delivery/offer context may leak.
9. Review mobile scrolling, button reachability, map, modal focus return and screen reader labels on actual devices before final sign-off.

## Screenshots

Synthetic fixture records; actual rendered web UI.

- [Before desktop](before-desktop.png)
- [Before mobile](before-mobile.png)
- [After desktop](after-desktop.png)
- [After mobile](after-mobile.png)
- [Shared advance review](advance-dialog.png)
- [Provider failure](provider-failure.png)
- [Accepted order uses the confirmed destination once](accepted-delivery.png)
