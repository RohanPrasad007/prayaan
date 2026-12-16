# Vendor web

[Final carrier receipt by Buyer PIN](../../architecture/delivery-pin-final-receipt.md): successful assigned-Driver verification completes the exact delivery, with no extra Buyer email action, checkbox or confirmation button. Issuance alone never completes. Split gates, proof/quantity checks, independent payment and resource closure remain protected. Migration196 and paired client/API releases are required; historical pending/disputed receipts stay in reviewed reconciliation.

[Multi-item RFQs](../../architecture/vendor-multi-item-rfqs.md) now open every
requested line and support complete supplier quotations, exact per-line/total
paise, full-versus-partial comparison and Buyer-only awards. Existing one-item
creation and booking gates remain. [Local evidence and Rohan QA](../../testing/vendor-multi-rfq-2026-12-12.md)
are separate from hosted acceptance.

[Profile-confirmed cargo readiness](../../architecture/profile-confirmed-readiness.md) derives saved physical totals after explicit Seller confirmation, with shipment-only edits, atomic assigned-capacity checks and separate Driver measurement provenance. Legacy measured readiness remains available; physical packages have no invented legacy-equivalent conversion. Migrations183–185 are applied; independent Rohan/hosted acceptance remains separate.

[Required setup phone and operational contacts](../../testing/vendor-contact-completion-2026-12-12.md): onboarding requires a valid Indian mobile and saves private default contacts without changing login identity; Profile defaults, explicit Checkout receiver overrides and party-owned booked corrections retain their separate contracts.

[Checkout and fulfilment action guidance](../../architecture/vendor-action-guidance.md) now explains each unavailable primary action with associated visible help, explicit server-blocker fallback, cooldown and safe refresh recovery. Measurement submit-time errors remain discoverable; no API/env changes. [Evidence and Rohan QA](../../testing/vendor-action-guidance-2026-12-12.md).

[Operational gates](../../architecture/vendor-operational-gates.md) now use a stable picker with saved same-business gates, live debounced address suggestions and an optional click/drag Leaflet map. Profile/onboarding, listing create/edit, RFQ/quote planning, checkout/conversion and booked corrections share it. Migrations 181/182 persist quote pickup gates and validate them without exposing the seller library; no new env keys. [Controlled verification and independent QA](../../testing/vendor-operational-gates-2026-12-11.md).

[Trade Chat messenger restoration](../../architecture/trade-chat-messenger-layout.md) restores viewport-constrained conversations/messages, a visible composer/action area, scoped per-thread drafts and optional details while preserving current green styling, complete negotiated terms, revision safeguards and checkout rules. Independent hosted/device QA remains separate.

[Vendor focus revalidation](../../testing/vendor-focus-refresh-2026-12-11.md) now preserves the current authorized view, drafts, Query cache and active request generation. Cold/selection/error recovery stays blocking; real actor/business/permission changes still clear private scope. Independent Rohan/hosted acceptance remains open.

**Direct-bank records** are available in Profile, standard checkout and order/fulfilment. Buyer owners approve exact freight prices before instructions, transfer in their own bank, and report UTR/optional private receipts. Seller owners attest matching bank credit; disputes/reversals and server-only full-credit release remain distinct. [Workflow](../../architecture/vendor-direct-bank.md) and [evidence](../../testing/vendor-direct-bank-2026-12-11.md) do not claim bank settlement or hosted acceptance.

Order/fulfilment now includes the [private party-issued e-way workflow](../../architecture/vendor-party-eway.md) before trip assignment: Seller-owner applicability, authorized generator selection, upload/completion, history and cancellation reporting. It never issues or officially verifies a bill and does not enable pickup enforcement.

Private operational contacts are available in onboarding, Profile and order/fulfilment detail. Checkout confirms a separate receiver alongside the saved gate; explicit payloads pass through direct, accepted-offer and awarded-RFQ conversion. Profile/default edits affect future bookings only; active corrections use owner-authorized, version-pinned snapshots. [Workflow](../../architecture/vendor-shipment-contacts.md) and [tests](../../testing/vendor-shipment-contacts-2026-12-11.md).

Trade Chat now renders every product/revision, edits all intended counter lines with RHF/Zod, pins consent and accepted IDs, and separates simulated receipts from bank settlement. Existing orders use readback; saved-gate direct checkout remains authoritative. [Workflow](../../architecture/vendor-negotiated-products.md) and [evidence](../../testing/vendor-negotiated-products-2026-12-11.md) cover legacy-unit reapproval and applied proposer-withdrawal migration 171.

Vendor wholesale now uses authoritative sale units and nullable pack snapshots, explicit physical-unit comparison, pinned-version pack edits, separate estimated/accepted/unknown freight and original-Buyer atomic reorder with confirmation and cart readback. See [the implemented workflow](../../architecture/vendor-wholesale.md).

**Trade mandi references** reuse the government catalogue panel during RFQ creation/detail/quotation, initial negotiation and Trade Chat product comparisons. Linked lots supply canonical context; free-text requests require an explicit commodity/state selection. Reference reads preserve offer prices, distinguish missing/stale/provider states and never infer kilograms from packages. [Workflow](../../architecture/trade-mandi-reference.md) and [verification](../../testing/trade-mandi-reference-2026-12-11.md).

**Consignment documents** now share a full packet panel on order detail and fulfilment: invoice draft, LR/Bilty, party e-way evidence and e-POD status/history, with private download and open-to-print preparation. Delayed proof generation refreshes actual versions; missing/simulated/restricted entries remain explicit. Printing uses an authorized one-consignment PDF endpoint rather than a whole pooled trip. [Workflow](../../architecture/vendor-consignment-documents.md) and [verification](../../testing/vendor-documents-2026-12-11.md).

**Weight review** is available on authorized consignment order detail: ordered/loaded/unloaded measurements, historical tolerance version, signed kg/percent, partial lines/packages, notes and evidence references. Explicit two-owner policy and signed commercial adjustment/dispute forms retain audit history; no order total or funds change, even after agreement confirmation. Existing Fleet/Driver photo permissions are retained. See [workflow](../../architecture/vendor-weight-variance.md) and [verification](../../testing/vendor-weight-variance-2026-12-11.md).

**Verified transaction reviews** are available from delivered-consignment order detail. The server supplies eligible counterpart businesses and the current owner's review/edit permission. Seller catalogue, Buyer/Seller order detail and selected-business Profile show published sample counts, decimal means and clear missing/limited history. Hidden reviews stay outside public metrics; their owner can see actual moderation state and private audit history. [Workflow](../../architecture/verified-vendor-reviews.md) and [local evidence](../../testing/vendor-reviews-2026-12-11.md) distinguish implementation from independent acceptance.

**Upfront checkout** shows authoritative Goods + Freight = Total and 20% Advance Due after confirming a saved delivery gate. Missing packing/road data blocks payment. Accepted offers and awarded RFQs confirm the real gate and open their priced order directly, where one approved simulated advance releases transport requests; no real bank settlement is claimed. [Workflow](../../architecture/upfront-checkout-freight.md) and [client evidence](../../testing/vendor-upfront-checkout-2026-12-11.md) distinguish implementation from coordinated rollout/QA.

**Listing packing** is managed through Create Listing and Edit Listing: attach multiple matching-unit profiles, choose one default, or create measured profiles inline with explicit metric units. Seller order fulfilment only selects listing-linked profiles and saves a consignment plan separately from final measurements/staging. See [the contract](../../api/listing-packing-handoff.md); shared migration 168 and the matching full checkout release remain deployment prerequisites.

**Gate reviews** (`/operations/address-changes`) lets buyers propose delivery
corrections and sellers propose pickup corrections from an order, then explicitly
approve for the selected business. See the [workflow](../../architecture/booked-gate-corrections.md).

The buyer and seller portal is the Next.js 16 App Router app in
`apps/vendor-web`. It uses React 19, TypeScript, Tailwind CSS 4, shared
shadcn components from `@vt/ui`, Better Auth sessions, TanStack
Query for selected server data, and person/business-scoped mode preferences validated against current capabilities. See [identity and scoped sessions](../../architecture/vendor-workspace-identity.md).
See [project status](../../status.md) for verified and open journeys.

The sign-in entry welcomes new and returning accounts. OTP actions are locked
while pending and display server-provided cooldowns. New businesses enter a
labelled business/contact form and then focused location setup at
`/profile?setup=gates`; returning members keep their validated intended route.
Saved location selection and entrance confirmation retain the existing booking
rules. See the [auth/client contract](../../development/vendor-auth-client.md)
for implementation and the remaining controlled-inbox/device QA boundaries.

## User routes

| Area                 | Routes                                                                                                  |
| -------------------- | ------------------------------------------------------------------------------------------------------- |
| Identity and account | `/login`, `/onboarding`, `/profile`, `/subscription`, `/notifications`                                  |
| Buying               | `/catalogue`, `/catalogue/[id]`, `/cart`, `/checkout`, `/rfqs`, `/rfqs/[id]`, `/orders`, `/orders/[id]` |
| Selling              | `/dashboard/seller`, `/listings`, `/orders/[id]/fulfilment`                                             |
| Shared workflows     | `/dashboard`, `/dashboard/buyer`, `/negotiations`, `/issues`, `/issues/[id]`, `/support`                |

The `apps/vendor-web/src/app` route tree is authoritative. Feature code
lives under `src/features`, data adapters under `src/services`, and the
Next `/api/*` route proxies requests to the VT API.

## Connected behavior

Vendor web uses the VT API in every runtime. Isolated tests use controlled
fixtures. Better Auth owns identity and sessions. The API decides business
capabilities and tenant authorization. See the
[cleanup and verification plan](vendor-web-cleanup-plan.md).
Query keys include user and business for migrated reads and mutations. Other
vendor service paths still await that migration. See the
[query guide](../../development/vendor-query-and-preferences.md) and
[API integration guide](api-integration.md).

Payments, freight quotes, verification, and illustrative market data are demo
or provider-dependent unless a current test explicitly proves otherwise. The
vendor preview is protected, and a complete signed-in browser journey on the
current revision remains open.

## Work locally

From the repository root:

```sh
npm ci
npm run dev:vendor
npm run typecheck --workspace=@vt/vendor-web
npm run lint --workspace=@vt/vendor-web
npm run test --workspace=@vt/vendor-web
npm run build:vendor
```

Use the [environment guide](../../getting-started/environment.md), the
[shared UI guide](../../design/shared-ui.md), and the
[testing matrix](../../testing/README.md). The root lockfile controls versions;
do not install a second app-local lockfile.

## Current transport journey

[Pooled freight](../../domain/pooled-freight.md) joins listing/checkout pins,
Seller packing/readiness, Buyer VT-calculated freight acceptance, Fleet dispatch,
and per-order delivery. Order receipt is quantities/photos first, receipt code
second, final receipt on successful assigned-Driver PIN verification, without an extra carrier email sign-off. **Refresh receipt status** restores this
state rather than relying on a code held only in the browser. See the
[full testing guide](../../testing/pooling-account-to-delivery.md).

## Seller fulfilment controls

The connected `/orders/[id]/fulfilment` screen now handles measured staging, pickup prerequisites/code issuance, owner self-dispatch settings, actual seller-managed transport and proof, and independent buyer confirmation. See the [exact workflow and limitations](../../architecture/vendor-seller-fulfilment.md). These controls are selected-business scoped and reload server state after writes; no order-wide pickup inference or browser mock checklist drives them.
