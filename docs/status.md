# VT project status

[13 December follow-up review](operations/project-review-followup-2026-12-13.md)
adds access-aware idempotent replay, uncertain-key retention and complete unread
notification counts with pagination. The full integration gate exposed stale
fixtures; its repair is tracked separately from passing targeted checks. Hosted
worker activation, independent native/provider acceptance and moderate dependency
advisories remain open. No runtime environment or database migration is added.

[13 December remediation](operations/review-remediation-2026-12-13.md) restores
all159 browser checks, automatic isolated API unit discovery, clean lint,
secret scanning, dependency alignment and official dated PIN reference data.
The shared worker still returns402/DEPLOYMENT_DISABLED; its diagnostic now fails
on stale completion. Moderate transitive advisories and independent acceptance
remain explicit in that record.

[Transaction business authorization](architecture/transaction-business-authorization.md)
now reuses the existing actor-scoped client at all 19 audited transaction call
sites. [Verification](testing/transaction-business-authorization-2026-12-13.md)
covers a saturated four-slot pool, denial boundaries and rollback. No migration,
environment or pool-size changes; worker recovery remains separate.

The [13 December project review](operations/project-review-2026-12-13.md) records
fresh cross-workspace checks, runtime pool starvation, a stale shared worker
heartbeat, five browser regression failures and remaining operational setup.
Implementation completion below is distinct from these review and acceptance gaps.

[Party-supplied e-way packet files](architecture/party-eway-packet-files.md) now open/download as validated PDF, PNG or JPEG in Fleet and Driver, with exact packet identities, expiry and scoped offline handling. [Verification and independent QA](testing/party-eway-packet-files-2026-12-13.md) distinguish local fixtures from hosted/native acceptance. No migration or environment changes.

[Fleet split and consignment progress](architecture/fleet-split-progress.md) now joins planned/actual stop order, measured cargo by load/leg, proof, receipts, readiness delays and exceptions in Assignment Details. [Local verification and independent QA](testing/fleet-split-progress-2026-12-13.md) preserve scope/version and hosted/native evidence boundaries. Migration198 adds a narrow owner-only stop-proof lookup; no environment changes.

[Fleet remaining-stop replanning](architecture/pooled-route-replanning.md) now supports explicit outstanding-stop order, exact versioned preview/claim, completed/current-stop protection and renewed Fleet review. Passenger-car routing limitations are explicit. [Local verification and independent QA](testing/pooled-route-replanning-2026-12-13.md) remain separate from hosted/native acceptance. No migration or environment changes.

[Explicit vehicle holds and booking conversion](architecture/capacity-hold-booking.md) now provide a Fleet-owned 15-minute reservation, expiry/release/current-state recovery and atomic conversion to a vehicle-protected planned trip. Reading an invitation reserves nothing; Driver assignment and payment remain separate. Migration197 is applied to canonical vt-staging. [Verification](testing/capacity-hold-booking-2026-12-13.md): 622 API unit, 571 Fleet, 14 PostgreSQL/HTTP checks and 11 Fleet browser journeys pass; independent [Rohan QA](https://trello.com/c/ZIXjd2pZ) remains Review, and paired hosting is still account-gated.

[Final carrier receipt by Buyer PIN](architecture/delivery-pin-final-receipt.md): successful assigned-Driver verification completes the exact delivery, with no extra Buyer email action, checkbox or confirmation button. Issuance alone never completes. Split gates, proof/quantity checks, independent payment and resource closure remain protected. Migration 196 is applied to canonical vt-staging; paired client/API hosted releases remain pending. Historical pending/disputed receipts stay in reviewed reconciliation. [Verification](testing/delivery-pin-final-receipt-2026-12-13.md) records 621 API unit, 753 Vendor, 412 Driver, 12 PostgreSQL/helper checks and 23 production-build browser tests; independent [Rohan QA](https://trello.com/c/XoZJQRAq) remains Review.

[Automatic travelling-truck invitations](architecture/pool-match-invitations.md) add incremental worker qualification, actual road-approach ranking, Fleet-scoped expiring suggestions and deduplicated notifications. Unknown Seller waiting prevents automatic invitations; manual conditional planning remains available. Suggestions reserve no capacity and use the existing fresh preview, physical-fit review and locked claim. Migrations194–195 are applied to canonical vt-staging; matching API/worker/Fleet hosted revisions remain a separate release gate; see the linked verification record for rollout and independent QA.

[Pickup proximity discovery](architecture/pooling-pickup-discovery.md) uses the approved 200 km straight-line range from a selected truck or remaining saved road route. GPS remains within 200 m accuracy and ten minutes; provider preview/locked claim still check actual roads, capacity, timing and accepted prices. See the linked verification record for current evidence and independent QA.

[Fleet interactive route map](architecture/fleet-route-map.md) shows saved road legs with numbered booked stops, street tiles, zoom/pan and Fit route across Assignments, Requests and Operating Areas. Shared geometry budgets remain enforced for longer pooled routes; map navigation does not edit freight or dispatch. See the linked verification record for current checks and independent acceptance.

[Buyer-approved split delivery](architecture/split-delivery.md) is being verified for 2–4 same-Buyer gates approved before the advance, exact per-drop measurements/receipts, conservative capacity and final receipt through each verified Buyer PIN. [Evidence and release/QA gates](testing/split-delivery-2026-12-12.md) distinguish local verification from shared rollout and hosted/device acceptance.

[Vendor full taxonomy selection](architecture/vendor-taxonomy-selection.md) supports full goods-reference search, keyboard/scroll, cascading product choices, consistent chip removal and Other/custom entry. [Verification](testing/vendor-taxonomy-selection-2026-12-12.md) includes 751 Vendor tests, seven production-build browser journeys and read-only coverage of all 1,464 approved goods on the correct vt-staging target; one referenced Weight test entry is recorded separately. Independent [Rohan QA](https://trello.com/c/ScxwrHis) remains in Review; hosted activation is deferred to 13 December. No migration/env/dependency change.

[Shared Vendor advance review](architecture/vendor-shared-advance.md) is implemented for Checkout and Order Details, with explicit method selection, exact historical/current schedule amounts, fresh-price approval and retained uncertain/confirmed recovery. [Verification](testing/vendor-shared-advance-2026-12-12.md): 745 Vendor tests and 21 production-build Vendor fulfilment browser journeys passed; independent [Rohan QA](https://trello.com/c/steWvtg6) remains in Review. No migration/env/dependency change; hosted activation is deferred to 13 December.

[Repeated whole-consignment pooling](architecture/remaining-route-pooling.md) extends the two-order pilot with saved-packing planning before readiness, remaining-leg capacity, repeated audited revisions and explicit Fleet recovery. Pickup authorization, fixed prices, physical history and individual Buyer receipts remain mandatory. See that document for current verification and rollout status.

The [Vendor contact/freight/fulfilment UI slice](design/shared-ui.md) now reuses shared Button/Input/Alert/Field components. [Verification](testing/vendor-shared-ui-2026-12-12.md): 721 Vendor tests and 19 production-build browser journeys pass, including errors, business switching and pinned desktop/mobile snapshots. Independent Rohan QA remains Review; unrelated local UI controls and hosted acceptance keep their own scope. No dependency/API/migration/env changes.

**12 December product decision:** keep fixed VT platform freight and [retire the optional Vendor Fleet-picker/counter-offer proposal](decisions/0017-retire-vendor-freight-bidding-proposal.md). The old raw UUID input is already absent; this reconciliation changes documentation and task status only. Nine existing carrier-panel regressions pass. Independent [Rohan QA](https://trello.com/c/kKm97dht) remains Review; no bidding implementation or hosted acceptance is claimed.

Vendor Profile now groups saved business pickup/delivery defaults under Operational contacts, distinct from Account/login phone, with authorized explicit edits and truthful load-error/retry/missing states. See [contact architecture](architecture/vendor-shipment-contacts.md) and [controlled verification / independent QA](testing/vendor-profile-contacts-2026-12-12.md). No API, migration, environment or dependency changes; hosted activation remains deferred to 13 December 2026.

[Inline Seller pickup](architecture/vendor-inline-pickup.md) unifies packing review, explicit readiness and Driver pickup PIN on Order Details. Non-secret server timing preserves cooldown across reload; legacy fulfilment links retain other delivery functions. [Verification and independent QA](testing/vendor-inline-pickup-2026-12-12.md) remain separate from hosted acceptance. No migration or environment changes.

[Authoritative order assignment visibility](architecture/order-assignment-visibility.md) now separates current Fleet assignments from retired history, missing display details and seller declarations. The minimal shipment-authorized display function is applied on canonical vt-staging; private roster and Fleet phone visibility remain unchanged. [Verification and independent QA](testing/order-assignment-visibility-2026-12-12.md) distinguish connected fixtures from hosted acceptance.

[Order freight visibility](architecture/order-freight-visibility.md) now separates seller-withheld, unknown, estimated and accepted charges, including actual accepted zero. Shared quote/readiness policy and Vendor labels preserve historical totals while withholding an incomplete current landed total. [Verification and Rohan QA](testing/order-freight-visibility-2026-12-12.md) remain separate from hosted acceptance. No migration or environment changes.

[Order financial scope](architecture/order-financial-scope.md) separates seller goods receivables from buyer whole-order simulation records. Sellers receive no aggregate payment history or invented balance; buyers use exact server readback, and direct-bank records remain separate. [Verification and Rohan QA](testing/order-financial-scope-2026-12-12.md) distinguish controlled checks from independent/hosted acceptance. No migration or environment changes.

[Buyer delivery selection](architecture/buyer-delivery-selection.md) now makes pending cargo explicit and freezes each receipt flow across reorder/refresh. Changed identity closes the old form without selecting another delivery; expiry and late-response guards remain shared with fulfilment. [Local evidence and Rohan QA](testing/buyer-delivery-selection-2026-12-12.md) are separate from hosted acceptance. No migration or environment changes.

[Exact consignment trip resolution](architecture/consignment-trip-resolution.md) selects a unique current association and preserves separate history. Missing/ambiguous trips block receipt writes and buyer tracking instead of choosing an order-first trip. [Verification and independent acceptance](testing/consignment-trip-resolution-2026-12-12.md) remain explicit; no database migration or environment changes.

[Vendor Selling mode and pickup actions](architecture/vendor-workspace-identity.md) now share one capability-validated Dashboard selection and expose own-cargo preparation independently of the saved mode. Buyer freight/payment reads require the actual buyer business. [Local verification and independent Rohan QA](testing/vendor-selling-pickup-2026-12-12.md) remain distinct from hosted activation. No API/schema/env changes.

[Unfinished dispatch recovery](architecture/unfinished-dispatch-recovery.md) restores the authoritative saved schedule, resumes the existing trip and provides explicit audited changes for unassigned/unrouted plans. [Verification and independent acceptance](testing/unfinished-dispatch-recovery-2026-12-12.md).

[Long-route geometry and dispatch recovery](architecture/road-geometry-limits.md) preserves provider lines, bounds payloads, upgrades summary caches and retains truthful Fleet failure guidance. [Verification and independent acceptance](testing/long-route-geometry-2026-12-12.md).

[Scoped session budgets and focus recovery](architecture/session-read-budgets.md) isolate app session reads, preserve strict OTP guards and coalesce browser bursts. A 429 pauses verification with timed retry and hidden retained drafts; independent [Rohan acceptance](https://trello.com/c/FkgIVZIV) remains in Review.

[Listing packing version corrections](testing/packing-version-correction-2026-12-12.md) add explicit version adoption, physical/unit review and early acceptance/checkout load errors. Historical snapshots stay pinned; actual participant correction and hosted acceptance remain in [Rohan QA](https://trello.com/c/uOmerNLK).

[Driver full-app Hindi/English localization](testing/driver-app-localization-2026-12-12.md) extends the existing saved language preference to all routes and shared presentation, with typed copy, original business data, stable machine codes and guarded metadata/notifications. Independent [Rohan device/visual QA](https://trello.com/c/mnygfja0) remains in Review.

[Email branding verification —12December](testing/email-branding-2026-12-12.md) records consistent email-product precedence, structured sender display, secret-safe configuration checks, the r2 handoff and fresh controlled SMTP self-inbox receipts. Independent [Rohan QA](https://trello.com/c/hP70WDdO) and hosted API/worker activation remain separate.

[Vendor multi-item RFQs](architecture/vendor-multi-item-rfqs.md) now preserve
every requested/quoted line, support complete mixed-unit supplier forms and exact
paise comparison, and retain Buyer-only award and existing booking gates.
[Local verification and Rohan QA](testing/vendor-multi-rfq-2026-12-12.md) remain
distinct from hosted acceptance. No API/schema/env change is required.

The [Vendor Query follow-up](testing/vendor-query-migration-2026-12-12.md)
migrates freight readiness and direct lookups, shares scoped cart additions and
guards profile/agreement/freight and operational decisions with non-retrying
mutations. Failed refresh retains confirmed freight while blocking stale writes;
old actor completions cannot refresh a replacement view. Independent
[Rohan QA](https://trello.com/c/BXtKSFQh) and hosted acceptance remain separate.

**12 December superseding cleanup:** [project identifier cleanup](operations/project-identifier-cleanup-2026-12-12.md) removes retired-name compatibility and normalizes historical source under exact checksum lineage. Local private Storage now uses the verified canonical bucket. Earlier compatibility descriptions below are dated history; they do not establish current aliases, deployed resource names or a completed hosted/native cutover.

[Android identity migration and rollback](operations/android-identity-migration.md) now defines the current package/EAS/storage/QR boundaries, safe old-outbox reconciliation and a read-only installed-version collector. Storage migration/logout races and credential-copy failure paths are covered by controlled tests. Independent installed-build, deep-link and FCM acceptance remains with Rohan; no physical-device cutover is claimed.

[Profile-confirmed cargo readiness](architecture/profile-confirmed-readiness.md) derives saved physical totals after explicit Seller confirmation, with shipment-only edits, atomic assigned-capacity checks and separate Driver measurement provenance. Legacy measured readiness remains available; physical packages have no invented legacy-equivalent conversion. Migrations183–185 are applied; independent Rohan/hosted acceptance remains separate.

[Vendor contact completion](testing/vendor-contact-completion-2026-12-12.md) now requires a normalized Indian mobile at setup and safely resumes only the selected business’s permitted contact kinds. Existing Profile/Checkout/Order contacts and Driver projections are verified locally; [Rohan QA](https://trello.com/c/ir1S7rBS) and hosted/device acceptance remain separate.

[Admin review queues](architecture/admin-review-queue-navigation.md) now order newest registered/submitted first on the server, search across pages and open exact document previews with queue context preserved. No migration/env change; independent [Rohan QA](https://trello.com/c/AT8U9daF) and13December hosted acceptance remain separate. [Evidence](testing/admin-review-queues-2026-12-12.md).

[Vendor action guidance](architecture/vendor-action-guidance.md) restores checkout, packing, staging and dispatch prerequisites after flow rewrites. Busy/uncertain/stale states, null pickup blockers, cooldown and consent have visible associated help. [Local tests and independent QA](testing/vendor-action-guidance-2026-12-12.md) are separate from hosted release; no migration or env changes.

[Vendor operational gates](architecture/vendor-operational-gates.md) implements saved gates, live autocomplete, interactive map/manual fallback and the remaining address surfaces. RFQ pickup gates now persist and their versions are checked at conversion. Canonical migrations 181/182 are applied; no env changes. [Local evidence and Rohan QA](testing/vendor-operational-gates-2026-12-11.md) remain separate from hosted activation on 13 December.

[Shared API runtime cutover](operations/shared-runtime-cutover.md) now rejects the old runtime login and checks actual restricted-role/document permissions before serving. Local/team configuration is verified; hosted activation and independent Rohan acceptance remain separate.

[Trade Chat messenger restoration](architecture/trade-chat-messenger-layout.md) restores viewport-constrained conversations/messages, a visible composer/action area, scoped per-thread drafts and optional details while preserving current green styling, complete negotiated terms, revision safeguards and checkout rules. Independent hosted/device QA remains separate.

[Vendor focus revalidation](testing/vendor-focus-refresh-2026-12-11.md) now preserves the current authorized view, drafts, Query cache and active request generation. Cold/selection/error recovery stays blocking; real actor/business/permission changes still clear private scope. Independent Rohan/hosted acceptance remains open.

[Unified KYC and vehicle review](architecture/unified-review-workspace.md) implements one Admin workspace, explicit final approval, and Fleet/Driver overall status with current rejection reasons and document detail. The same independent Admin can review and approve. Migrations 179/180 are applied after 178; no new env keys. [Controlled verification and Rohan acceptance](testing/unified-review-workspace-2026-12-11.md) remain distinct from the 13 December hosted gate.

[Admin audit remediation](operations/admin-remediation-2026-12-11.md) implements the 16 findings: fixed-roster migration 177 applied, session/retry safeguards, e-way and rating Review Desk, linked records, operations, internal triage and responsive/URL-backed workflows. Four intended roster entries are active; two ordinary Admin identities are currently verified, while Super Admin enrollment and real SMTP/hosted acceptance remain independent. [Rohan’s QA](https://trello.com/c/yUYTEYGn) remains open.

[Fleet focus revalidation](testing/fleet-focus-refresh-2026-12-11.md) now preserves mounted forms, Query cache and request generation for unchanged authorized identity, while keeping cold initialization, real boundary cleanup and the pending OTP fix. Independent physical tab/app/DevTools acceptance remains on Rohan's QA card.

**Current implementation disposition — 11 December:** the 12 implemented cards and infrastructure bridge were closed on Lakshay’s explicit instruction; independent Rohan QA remains separate. The latest [Admin audit](operations/admin-audit-2026-12-11.md) records the original 16 findings, now addressed by the remediation above, including excess fixture roster access, failed logout, stale private UI and missing review workflows. [Rohan’s audit QA card](https://trello.com/c/yUYTEYGn) is in Review. The audit itself was documentation; remediation is tracked separately above. Hosted release and legacy retirement remain gated for 13 December; see the [documentation audit](operations/documentation-audit-2026-12-11.md).

[Fleet pending OTP regression](testing/fleet-pending-otp-2026-12-11.md) preserves the email through unauthenticated focus/restore and reload while retaining private cleanup and explicit logout. See the [current In Progress review](operations/in-progress-review-after-otp-2026-12-11.md) for implementation versus independent acceptance.

[Prayaan infrastructure compatibility](operations/prayaan-infra-cutover.md) is applied through 176: exact restricted-role grants and integrity guards, one physical ledger with old-name view, dual Realtime claims, renamed worker/Vault and verified private-object copy. Local runtime uses the new role; shared bucket writers/hosted env and final legacy retirement still require the coordinated release.

[Environment-driven product branding](architecture/app-branding.md) uses configured Prayaan names with VT fallbacks, compatible app-local storage/QR changes and separate native/hosted acceptance. The database/runtime/worker bridge is applied; shared Storage writers and hosted
values remain on their coordinated cutover.

[Vendor validated identity](testing/vendor-workspace-identity-2026-12-11.md) now covers canonical account/business resolution, partial capabilities, scoped sessions/proxy, account-change races and immediate logout cleanup. Independent real sign-in and three-app acceptance remain open.

[Vendor packing management](testing/vendor-packing-management-2026-12-11.md)
adds immutable profile revision, confirmed archive, explicit relinking and pinned
saved-plan totals, with scoped late-response protection and independent Rohan QA.

[Current negotiation acceptance](testing/vendor-negotiation-acceptance-2026-12-11.md)
covers participant HTTP/RLS, mixed-unit counters, inbox retry, delayed workspace
replies and browser evidence; independent real-account QA remains open.

The [current local pooling repeat](testing/pooling-local-repeat-2026-12-11.md) refreshes HTTP/RLS fixtures for Admin approval and linked packing, with independent app/device acceptance still required.

Dispatch [explicit review confirmation](architecture/dispatch-review-confirmation.md)
replaces the mandatory20-character note with an unchecked checkbox and optional
text. Schedule editing is collapsed with visible effective values. Migration174
is applied; source172's exact applied bytes are restored without ledger changes.
[Local/connected evidence](testing/dispatch-review-confirmation-2026-12-11.md)
remains separate from Rohan's real dispatch/hosted acceptance.

The [Fleet advisory fit client](architecture/fleet-advisory-vehicle-fit.md) now
displays current static/window reasons in request detail and vehicle selection.
Ordinary continuation requires a current passing candidate; travelling pilot
previews reject unknown/negative/mismatched capacity. [Local evidence](testing/fleet-advisory-fit-2026-12-11.md)
does not establish a reservation or finish general qualified invitations.

The [Fleet workspace identity client](architecture/fleet-workspace-identity.md)
now uses the authorized Fleet projection for Header, protected routes and
business IDs, with explicit ambiguous/denied/retry states and stale-account
guards. [Local checks and independent acceptance](testing/fleet-workspace-identity-2026-12-11.md)
remain distinct from hosted cross-app QA. The [scoped Fleet session companion](architecture/fleet-scoped-sessions.md)
now implements fixed auth paths/headers, Fleet-only proxy cookies, late-result
guards and immediate private logout cleanup with retry. [Local and connected evidence](testing/fleet-scoped-sessions-2026-12-11.md)
does not claim real browser/native acceptance.

Current Driver/Vehicle verification is [Admin-only](architecture/admin-entity-verification.md): current independent document reviews plus explicit entity approval, mandatory reason/audit, stale-revision guards and no Fleet/Driver self-approval. Applied migrations 172/173; matching hosted/device acceptance remains separate.

The [Fleet freight display](architecture/fleet-freight-display.md) now retains
exact paise/current status, suppresses stale/missing totals and provides the
pricing-page handoff. The approved fixed-price pilot continues to supersede
the old required carrier bid form. [Local checks and independent QA](testing/fleet-freight-display-2026-12-11.md)
remain distinct from hosted acceptance and real payment.

The [Active Trip action cleanup](testing/driver-active-actions-2026-12-11.md)
removes redundant direct execution shortcuts while retaining guarded navigation
and compact e-way/report/SOS access for single and pooled trips. Independent
Android acceptance remains on Rohan's QA handoff.

The [Pooled Route UI](testing/driver-pooled-ui-2026-12-11.md) uses the native
design system throughout, including shared six-box seller/buyer codes with
readiness/busy editing guards. Local behavior checks preserve the execution
contract; installed Android layout/keyboard QA remains independent.

The [Driver identity client](architecture/app-identity-context.md) now uses scoped
OTP/session/logout, validates real enrolled Driver/session/dashboard identity,
and rejects cold restoration that would take over a newer login. Logout and
account switching isolate private state and preserve the original Driver's
outbox without cross-account replay. [Local verification](testing/driver-identity-2026-12-11.md)
does not certify installed Android or simultaneous web/native acceptance;
All three scoped client implementations are present; real cross-app acceptance remains open.

The [12 December Driver enrollment follow-up](testing/driver-enrollment-boundaries-2026-12-12.md)
closes stale active-partition and local KYC cleanup gaps on failed restoration.
Unverified queue reads/writes are blocked without deleting the original outbox;
retryable failures retain credentials. Independent installed-device QA remains open.

The [transport-request freight projection](architecture/transport-request-freight.md)
now shares deterministic current-price selection between list/detail, preserves
exact paise, includes planning provenance and blocks retained stale pool detail
links. Booking already derives conservative cargo/road prices from linked
packing; no density fallback or provider call on GET is added. The historical
bidding/discovery proposal remains outside the approved pilot. See
[controlled verification and independent acceptance](testing/transport-request-freight-2026-12-11.md).

The [Admin Document Review client](architecture/admin-document-reviews.md) adds
the submitted Driver/vehicle queue, private image/PDF preview and independent
manual decisions using the existing staff-only API. Four approved staff with Lakshay alone as Super Admin remains the policy; the later Admin audit above identifies live roster drift. No official authenticity or
hosted sign-in acceptance is claimed; see [local verification](testing/admin-document-reviews-2026-12-11.md).

The [Vendor direct-bank UI](architecture/vendor-direct-bank.md) now connects private versioned beneficiaries, direct-bank checkout, exact freight-price consent, per-Seller/carrier instructions, payer claims, payee credit, disputes/reversals/private receipts and server release. It closes the simulated-advance-only price-approval and post-release carrier-instruction gaps without relaxing pickup or settlement rules. [Controlled verification](testing/vendor-direct-bank-2026-12-11.md) is separate from Rohan’s independent QA and unavailable real-bank acceptance; hosted checks remain13December.

The [In Progress completion audit](operations/in-progress-audit-2026-12-11.md) reviewed all19 implementation cards.18 have merged code, affected checks, current docs and assigned Rohan QA handoffs; the direct-bank Vendor UI was the remaining implementation at that audit; the subsequent implementation is recorded below. Fresh clean-source frontend/API suites, all workspace types,15 connected DB cases and25 Chromium journeys passed. Installed withdrawal and the exact catalogue/order incident paths now have stricter assertions. Implementation closure is distinct from independent hosted/device/bank/official-document acceptance.

Fleet duplicate vehicle registration now reaches the plate field and banner with consistent safe guidance, preserved values, focus/error association and corrected retry. Typed HTTP errors retain code/field metadata; unrelated failures are not called duplicate plates. [Evidence](testing/fleet-duplicate-registration-2026-12-11.md) distinguishes local transport/form checks from Rohan's browser/mobile acceptance.

The [Vendor party e-way UI](architecture/vendor-party-eway.md) now records Seller applicability and authorized generator selection, private upload/completion, history, cancellation reports and evidence download on order/fulfilment. Version guards and scoped recovery prevent stale/unknown writes from becoming false readiness. [Controlled Storage/RLS evidence](testing/vendor-party-eway-2026-12-11.md) is synthetic; real official-bill and independent acceptance remain pending and e-way enforcement stays unchanged.

The [private Vendor shipment-contact implementation](architecture/vendor-shipment-contacts.md) adds explicit operational-phone onboarding/defaults, confirmed receiver propagation through direct/offer/RFQ checkout and owner-only active booking corrections with pinned readback. Contacts remain separate from geographic gates and public catalogue fields. [Controlled evidence](testing/vendor-shipment-contacts-2026-12-11.md) proves contact persistence/authorization; matching-schema/device acceptance remains independent.

The [complete negotiated-products implementation](architecture/vendor-negotiated-products.md) preserves every versioned line, exact accepted terms and mixed units, pins response consent and uses only server payment receipts with explicit simulation labels. Proposer-withdrawal migration 171 is applied on canonical VT; matching application artifacts and independent QA remain required. [Evidence](testing/vendor-negotiated-products-2026-12-11.md) separates implementation checks from release acceptance.

The [Vendor wholesale slice](architecture/vendor-wholesale.md) now displays authoritative sale units/current versus purchased pack declarations, explicit canonical unit comparison, scoped optimistic pack edits, honest landed-cost components and reviewed atomic reorder. [Local evidence](testing/vendor-wholesale-2026-12-11.md) includes controlled real HTTP/RLS tests; shared migration recovery is complete; independent acceptance remains separate.

The [RFQ/negotiation mandi comparison](architecture/trade-mandi-reference.md) now uses actual linked-lot or explicit canonical selection, truthful government min/modal/max/freshness and read-only trade-price separation. [Local controlled fixtures](testing/trade-mandi-reference-2026-12-11.md) do not expand the earlier single reviewed live mapping or claim hosted/provider activation for all commodities.

The [Vendor packet panel](architecture/vendor-consignment-documents.md) now covers all document kinds/history, private downloads and open-to-print on order detail and fulfilment, replacing the narrower e-POD-only widget. The new scoped PDF endpoint prints one authorized cargo. [Local evidence](testing/vendor-documents-2026-12-11.md) does not claim official LR/tax-invoice issuance, government e-way verification, real printer/device or hosted acceptance.

The [Vendor weight-review implementation](architecture/vendor-weight-variance.md) adds per-consignment measurements, policy versions, signed variance/provenance/evidence references and explicit policy/adjustment approval/dispute UI. Existing private photo permissions and financial totals are unchanged. Local controlled tests and the canonical real weight HTTP/RLS workflow are separate from [independent browser acceptance](testing/vendor-weight-variance-2026-12-11.md).

The [Vendor verified reviews slice](https://trello.com/c/WBLEn0Wg) adds completed-consignment submission/audited edits, owner-only current review/moderation state, private history and published Buyer/Seller profile summaries. Its additive eligibility projection changes no database policy/schema and retains immediate publication plus server-owned 14-day edit limits. The connected canonical HTTP/RLS fixture verifies hidden-owner recovery, Seller visibility, unrelated-owner denial and closed edits; broader catalogue/order deployment requires matching application artifacts after the completed schema recovery. See [the current evidence](testing/vendor-reviews-2026-12-11.md); Rohan acceptance remains independent.

The [Vendor upfront checkout client](https://trello.com/c/kvrbllcH) implements pinned-gate authoritative preview, Goods + Freight = Total, one explicitly approved simulated 20%-of-total advance, exact current version/quote consent and stable retry/readback. Accepted offers and awarded RFQs confirm the real Buyer gate and open a priced order directly; old cart links hand off without standard-price substitution. Historical schedules and later freight reapproval remain separate. See [client evidence](testing/vendor-upfront-checkout-2026-12-11.md). Shared migration recovery is complete; hosted deployment and independent Rohan QA remain pending; no real bank settlement is claimed.

The [Vendor listing packing client](https://trello.com/c/Ri4NGGO7) implements required multiple profile/default selection, inline measured metric profile creation, fresh-revision listing link replacement and select-only order packing from authorized item-linked versions. Business/unit changes cannot reuse another scope’s draft, stale revisions block saving, and no ad-hoc profile creation remains on Orders. [Client verification](testing/vendor-listing-packing-2026-12-11.md) is separate from the upfront checkout client evidence, coordinated shared migrations and Rohan’s independent connected/device QA.

**Shared database rollout completed (11 December):** canonical `vt-staging` in `tester` / `akshaytester5280@gmail.com` now has all tracked migrations through `20261211017100`, including the earlier Fleet gap. The external listing-default row retains its original checksum and timestamp under a narrowly pinned, live-effect-verified provenance exception; its original SQL remains unavailable. No other history was rewritten. Installed-schema unloading and listing/checkout HTTP/RLS regressions passed. See [rollout evidence and limits](operations/migration-rollout-2026-12-11.md). Matching application artifacts are required; Vercel deployment/acceptance stays deferred to 13 December.

The [actual-loaded delivery card](https://trello.com/c/6Gmnqz1H) has migration 170 applied. UNLOAD compares actual loaded items, weight and packages; exact unloading reaches receiver handover while preserving the pickup review. Transit discrepancy still blocks. The [installed-schema runtime-RLS regression](testing/unload-variance-2026-12-11.md) passed without replacing the receipt function. Independent Android/media/channel acceptance remains on Rohan’s QA card; commercial variance is not auto-approved.

The [10 December full verification](testing/full-verification-2026-12-10.md)
records a dated whole-project pass, not a verification of later merges.
Subsequent [mandi PR #431](https://github.com/LaKsHaY5280/vt/pull/431)
and [app-session PR #432](https://github.com/LaKsHaY5280/vt/pull/432)
are merged. The configured VT database was checked as Supabase project
`aqziacloliklfqxvtzjj` in `tester` and migrated through `20261211017100`.
The table below remains the earlier implementation baseline.

**Pooling baseline: 10 December 2026, [PR #420](https://github.com/LaKsHaY5280/vt/pull/420)
merged to `main` at `5ce5d503`.** The later Fleet cargo-identity guard merged in
[PR #423](https://github.com/LaKsHaY5280/vt/pull/423). This page reports checked-in
code and dated local checks. A Vercel deployment or installed Driver build may
still run a different revision; verify each artifact before release.

## Fleet canonical-road rollout

The [operating-area and dispatch rollout](architecture/fleet-operating-corridors.md)
adds confirmed operating-base/corridor editors, explicit booked stop/leg order,
provider-only request/trip geometry and printable provenance, and exact partial
write recovery. [Local evidence](testing/fleet-canonical-road-rollout-2026-12-10.md)
includes real runtime RLS HTTP/SQL fixtures and controlled Chromium owner/member
acceptance. Independent QA remains separate.

**Migration 167 is applied**; use matching API/Fleet
artifacts on 13 December; its index change is incompatible with an older API's
city-pair upsert. The database rollout is complete, but current hosted builds
are not certified as containing this implementation. See the [release procedure](deployment/README.md).

## Current implemented slice

The [booked-gate workflow](architecture/booked-gate-corrections.md) adds
Vendor/Fleet review screens, owner-approved pickup/destination corrections,
atomic route/freight/e-way invalidation and versioned legacy-route reset.
Changes after handover/loading are blocked. See the
[dated verification and separate QA gates](testing/booked-gate-corrections-2026-12-10.md).

VT has four clients (Vendor, Fleet, Driver, internal Admin) and one Express API
in a single npm workspace. SQL migrations are the database authority; the
restricted runtime role, actor context and RLS protect business requests.

The [pooled-freight workflow](domain/pooled-freight.md) includes canonical goods,
versioned gate and packing snapshots, fixed Buyer-approved platform freight and
provider-derived road provenance. Repeated whole-consignment insertions use the
remaining saved route with versioned preview and atomic capacity checks. Explicit
15-minute capacity holds and atomic booking are implemented; advisory invitations
do not reserve capacity. Same-Buyer split deliveries use two to four approved
stops finalized before the advance. Arbitrary multi-Buyer splitting and
truck-certified routing remain outside this release.

Seller handovers, measured loading/unloading, private proof and receipt codes
are saved per consignment/drop. Final delivery follows verified final-drop receipt;
there is no extra Buyer email-confirmation action. Driver correction preserves
original measurements and does not substitute for Fleet shortage approval.
SQLite replay supports the documented queued mutations; sensitive actions retain
explicit online requirements. Legacy carrier-quote APIs remain available without
requiring a Fleet bid in the fixed-freight flow.

## Latest recorded checks

The [13 December remediation](operations/review-remediation-2026-12-13.md)
records the current local verification, safety guards and unresolved external gates.

| Check                                                                     | Result                   | Boundary                                               |
| ------------------------------------------------------------------------- | ------------------------ | ------------------------------------------------------ |
| API units                                                                 | 747 tests / 127 files    | Synthetic providers, non-serving loopback SQL          |
| Driver                                                                    | 414 tests / 61 suites    | Mocked native environment                              |
| Fleet                                                                     | 582 tests / 86 files     | Components/adapters                                    |
| Vendor                                                                    | 753 tests / 103 files    | Components/adapters                                    |
| Shared UI and DB-target guard                                             | 5 tests each             | Local deterministic checks                             |
| Fleet/Vendor Chromium                                                     | 102/102                  | Controlled production-build browser fixtures           |
| Admin Chromium                                                            | 57/57                    | Controlled production-build browser fixtures           |
| Selected PostgreSQL/HTTP/RLS                                              | 19/19 across eight files | Disposable loopback database, restricted runtime role  |
| Workspace types and available linters                                     | Pass, zero lint warnings | Narrow documented native/Jest require-style exceptions |
| API and three Next builds                                                 | Pass                     | Local artifacts                                        |
| Android JS/Hermes export                                                  | Pass                     | Does not establish physical-device behavior            |
| Contracts, env, versions, localization, lock dry run, history secret scan | Pass                     | Does not establish hosted/provider acceptance          |

The configured canonical database is through migration198. No schema migration
was added by this remediation. Older results remain dated evidence in the
[9 December execution record](testing/pooling-e2e-results-2026-12-09.md) and
[baseline project review](operations/project-review-2026-12-13.md).

## Current release and product gaps

The official OGD variety-wise feed is locally configured with a server-only
key. A normal 50-row Wheat/Madhya Pradesh request and the mapped API route
returned live records; one reviewed mapping and manually triggered refresh snapshot
were saved in the verified VT database. Vendor has a mapped-reference panel.
The [mandi handoff](api/mandi-reference-handoff.md) records the source and
limits. Vercel rejected environment updates with an account fair-use block;
hosted feed configuration and [Rohan's QA](https://trello.com/c/FiNGbErl)
remain unverified. On 13 December the configured worker/API host returns
HTTP402 DEPLOYMENT_DISABLED; the release gate remains open. Other commodities/states are not yet mapped.

The API now supports separate Vendor, Fleet and Driver auth paths, cookie names,
server-recorded session scope and independent app logout. A connected fixture
proved three sessions for one person and scoped logout. Vendor, Fleet and Driver
clients have now migrated, with independent signed-in browser/native acceptance
pending.
The [session handoff](architecture/app-identity-context.md),
[dated API check](testing/app-session-api-2026-12-10.md) and three client
cards cover migration. [Rohan's cross-app QA](https://trello.com/c/cumHmAg1)
needs matching clients and hosted/native evidence. The API card is Done for its
merged implementation; it does not certify end-to-end app isolation.

- Exact-revision signed-in hosted Vendor/Fleet/Admin and native end-to-end
  acceptance remain unverified by these local checks. Provider/account access
  failures in earlier reports must be rechecked, not assumed permanent or fixed.
- Physical camera/GPS, background behavior and push delivery require real-device
  evidence. Firebase/FCM configuration must be supplied by an authorized project
  member before claiming Android push works.
- Real-inbox sign-in, milestone messages and confirmed e-POD email delivery need
  controlled inboxes. Synthetic sender mocks are not proof of SMTP receipt.
- Repeated whole-consignment pooling is implemented. Same-Buyer split delivery is implemented under its separate before-advance policy; arbitrary multi-Buyer splits, globally optimal insertions and truck-certified routing remain outside it. Physical fit still needs Fleet judgement.
- Explicit capacity holds and atomic booking are implemented; invitations remain
  advisory until the explicit booking action. Independent hosted/native QA remains
  separate from local concurrency evidence. App-scoped simultaneous client-session
  acceptance remains described in [identity context](architecture/app-identity-context.md).
- Driver correction is not Fleet approval of a real shortage. Measured quantities,
  exceptions and final approval need independent participant acceptance.
- Outbox/worker health, notification delivery, backups/restore, abuse controls
  and provider quotas require environment-specific release checks. Admin entity review remains nonofficial;
  subscription/payment paths and statutory documents retain their separate labels;
  direct-bank records do not establish bank settlement.

## Release target and historical evidence

[ADR 0007](decisions/0007-one-vt-release-target.md) describes the one configured
VT target. `staging` is a Git/Vercel mechanism, not proof of an independent test
or production database. Use [deployment](deployment/README.md) to verify current
project settings, migration head, origins, artifact revision and workers.

Earlier audits are preserved as dated evidence: [2 December](operations/verification-audit-2026-12-02.md),
[4 December docs](operations/documentation-audit-2026-12-04.md),
[6 December project audit](operations/full-project-audit-2026-12-06.md),
[admin hosting/access](operations/admin-dashboard-audit-2026-12-06.md), and
[Android builds](operations/driver-device-testing.md). The 4 December record
reported disabled GitHub Actions/account budget constraints; workflow files and
local passes alone do not establish today's hosted Actions or branch-protection
state. Recheck those settings before release.

Use the [testing matrix](testing/README.md), [full manual journey](testing/pooling-account-to-delivery.md),
[release checklist](team/release-checklist.md) and [documentation audit](operations/documentation-audit-2026-12-09.md).

## Vendor seller fulfilment rollout

[PR #440](https://github.com/LaKsHaY5280/vt/pull/440) is merged at `23ab8e648521c02ac523226e22a748d16d800eba`; local acceptance does not imply a deployed revision.

The [operational workflow](architecture/vendor-seller-fulfilment.md) now connects measured seller readiness, on-site carrier-code prerequisites, seller self-dispatch settings/transport/proof, and independent per-consignment buyer email sign-off. Direct-bank goods credit works without a fabricated legacy receipt; pooled sibling progress does not mark other cargo picked up. See the [dated evidence and remaining QA](testing/vendor-seller-fulfilment-2026-12-11.md). No migration is added; hosted acceptance remains deferred to 13 December.

## Listing packing foundation

The [version-pinned listing packing contract](api/listing-packing-handoff.md) merged in [PR #442](https://github.com/LaKsHaY5280/vt/pull/442) at `37bb84312b7f4501539ccf68b39b73d2bcf8d33c` for the newly prioritized upfront-checkout API and Vendor cards. Migration 168 is applied; use the merged matching listing and checkout clients. [Local verification](testing/listing-packing-2026-12-11.md) covers the API/DB foundation, not independent QA or completion of the dependent UI/preview/payment release.

## Upfront checkout freight API rollout

The P0 [API card](https://trello.com/c/veZB19VL) merged in [PR #444](https://github.com/LaKsHaY5280/vt/pull/444) at `4c3628977edc61d12f441c3587f742fc3faf8005`: authorized standard-price preview, automatic packing/road-price attachment for standard/offer/RFQ bookings, versioned 20%-of-total schedule, exact current-total/quote consent and atomic simulated advance/quote acceptance/OPEN release. Controlled runtime-RLS HTTP checks cover immediate Fleet visibility, outsider denial, packing changes, reprice/reapproval and duplicate conversion/payment. See [the workflow](architecture/upfront-checkout-freight.md) and [dated evidence](testing/upfront-checkout-freight-2026-12-11.md), including 308 API unit tests, all seven typechecks and API build. Migrations 167–171 are applied; installed-schema listing/checkout verification passed. Matching application deployment and independent hosted acceptance remain separate. Rohan QA and Lakshay's approval to move the original In Progress card to Done remain independent. No real bank settlement is claimed.
[Verified local environment handoff](testing/environment-handoff-2026-12-11.md) covers all five apps with consistent ports, 91 current variables, AES-256 verification, canonical owner/runtime targets and Windows-protected password storage. Use the 11 December r2 archive; hosted/device acceptance remains separate.
