# Database schema catalogue

Migration `20261214020100_recipient_presentation_language.sql` adds
`app.profiles.preferred_language`, constrained to `en`, `hi` or `kn`, defaulting
to English. Existing actor RLS and grants remain unchanged. It passed isolated
recipient authorization/push tests and is applied to the verified canonical
`vt-staging` (`aqziacloliklfqxvtzjj`) in `tester`; the repository ledger is current
through 201. Only the authenticated active profile can change its email/push
preference through `PATCH /api/v1/me/language`.

Migration198 adds `app.fleet_stop_proof_media(uuid)` for [Fleet split progress](../architecture/fleet-split-progress.md). It returns ready media references only for the owning Fleet’s linked stop proof/resolved loading, retains Driver-only raw evidence RLS, fixes the SECURITY DEFINER search path, revokes PUBLIC execution and grants only the restricted runtime role.

[Explicit vehicle holds and booking conversion](../architecture/capacity-hold-booking.md) now provide a Fleet-owned 15-minute reservation, expiry/release/current-state recovery and atomic conversion to a vehicle-protected planned trip. Reading an invitation reserves nothing; Driver assignment and payment remain separate. Shared rollout and independent QA are recorded in the linked verification record.

Migration 196 adds immutable `delivery_pin_receipts`, guarded `finalize_delivery_pin` and the revised split-parent trigger for [final receipt by Buyer PIN](../architecture/delivery-pin-final-receipt.md). Runtime receipt writes are not generally granted; historical repair requires super-admin review and explicit exclusions. [Verification/migration status](../testing/delivery-pin-final-receipt-2026-12-13.md) remains authoritative.

Migrations194–195 add Fleet-scoped `pool_match_attempts` and `pool_match_invitations` for incremental [automatic truck qualification](../architecture/pool-match-invitations.md), expiring advisory suggestions and deduplicated notifications. They explicitly restrict runtime privileges and reserve no capacity. Both are applied to canonical vt-staging. [Verification and shared rollout status](../testing/pool-match-invitations-2026-12-13.md) remain separate from hosted activation.

Migration193 ([split-delivery model and guards](../architecture/split-delivery.md)) adds versioned same-Buyer plans/drops, private per-drop handoffs, explicit shortage accounting and allocation FKs on route stops/measurements. It preserves whole measurements, exact conservation, signed history and final Buyer sign-off. Migration193 is applied to the canonical shared database and restricted runtime checks pass; [evidence and independent QA](../testing/split-delivery-2026-12-12.md) remain distinct from hosted activation.

[Profile-confirmed cargo readiness](../architecture/profile-confirmed-readiness.md) derives saved physical totals after explicit Seller confirmation, with shipment-only edits, atomic assigned-capacity checks and separate Driver measurement provenance. Legacy measured readiness remains available; physical packages have no invented legacy-equivalent conversion. Migrations183–185 are applied; independent Rohan/hosted acceptance remains separate.

Migration 178 adds the restricted `app.document_review_state(text,uuid)` projection. It returns latest owner-facing decision/reason/expiry and separate entity approval without granting owners table access to staff history. [Details](../architecture/document-decision-feedback.md).

**Admin remediation — 11 December:** [the remediation report](../operations/admin-remediation-2026-12-11.md) supersedes the earlier warning. Migration 177 preserves and disables the five extra grants and enforces the four-email/role invariant. The website now has session-safe recovery, exact uncertain retries, a Review Desk, linked records and bounded operations. Four active roster entries does not imply four enrolled verified identities: normal staff OTP and hosted acceptance remain independent.

Current11 December [infrastructure bridge](../operations/prayaan-infra-cutover.md): canonical ledger/runtime/worker names use Prayaan; legacy role/view/locks/Vault entries remain for rolling compatibility. Storage copy is verified, but writer cutover and old-resource retirement await the coordinated13 December hosted release.

**Authority:** `infra/database/migrations`
**Purpose:** Human-readable table map; migrations and constraints remain canonical

## Schemas

| Schema         | Purpose                                                                      |
| -------------- | ---------------------------------------------------------------------------- |
| `better_auth`  | Better Auth identity, sessions, verification, accounts, and auth rate limits |
| `app`          | VT business, fleet, execution, media, integration, and audit data            |
| `prayaan_meta` | Migration filename/version/checksum ledger                                   |

## Identity and tenancy

| Tables                                                                                                     | Purpose                                                                                                                                                                     |
| ---------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `better_auth.user`, `account`, `session`, `verification`, `rateLimit`                                      | Authentication-owned records                                                                                                                                                |
| `app.profiles`                                                                                             | Application profile and account state                                                                                                                                       |
| `businesses`, `business_memberships`, `business_capabilities`                                              | Tenant identity, membership, and buyer/seller/fleet permissions                                                                                                             |
| `onboarding_emails`, `onboarding_phones`                                                                   | Controlled identity migration/onboarding support                                                                                                                            |
| `action_confirmations`                                                                                     | One-time confirmation for sensitive commercial/delivery actions                                                                                                             |
| `platform_admin_roster`, `platform_staff`, `platform_case_triage`, `platform_case_notes`, `platform_audit` | Platform access roster (four-email policy; live drift recorded in the Admin audit), legacy unused grant rows, internal case work, and append-only privileged access history |

## Catalogue, inventory, and reference

| Tables                                                                                | Purpose                                                                                                                                        |
| ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `commodity_categories`, `commodities`                                                 | Product/service taxonomy                                                                                                                       |
| `units`, `packaging_types`                                                            | Quantity and packaging reference                                                                                                               |
| `product_lots`                                                                        | Seller-owned supply/listing root; nullable `units_per_pack` is a seller-declared quantity in the lot sale unit, never inferred for legacy rows |
| `listing_price_versions`, `listing_supply_versions`                                   | Immutable price and supply history                                                                                                             |
| `price_change_counters`                                                               | Enforced price-change quota                                                                                                                    |
| `stock_ledger`                                                                        | Append-only inventory movement history                                                                                                         |
| `pin_directory`                                                                       | Address reference suggestions                                                                                                                  |
| `market_reference_watches`, `market_reference_snapshots`, `market_commodity_mappings` | Attributed market reference data and reviewed mapping                                                                                          |

## Cart, orders, payments, and invoices

| Tables                                               | Purpose                                                                                                                     |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `carts`, `cart_items`                                | Buyer working cart                                                                                                          |
| `orders`, `order_items`                              | Immutable order snapshots and lifecycle; `order_items.units_per_pack_snapshot` preserves the package conversion at purchase |
| `order_payment_records`, `order_payment_adjustments` | Explicitly simulated payment records/adjustments                                                                            |
| `order_invoice_drafts`                               | Draft, non-authoritative invoice artifacts                                                                                  |
| `freight_estimates`, `rate_cards`                    | Freight estimate and demo rate input                                                                                        |
| `seller_dispatches`                                  | Seller fulfilment/dispatch state                                                                                            |
| `business_operation_contacts`                        | Private seller pickup and buyer delivery defaults for future bookings; owner updates do not rewrite booked contacts         |

## RFQs and offers

| Tables                                    | Purpose                                      |
| ----------------------------------------- | -------------------------------------------- |
| `rfqs`, `rfq_items`                       | Buyer request and requested lines            |
| `rfq_bids`, `rfq_bid_items`               | Seller responses and server-calculated lines |
| `offers`, `offer_versions`, `offer_items` | Versioned bilateral negotiation              |
| `offer_messages`, `offer_responses`       | Negotiation communication and decisions      |

## Fleet resources and compliance

| Tables                                             | Purpose                                                                                                              |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `vehicle_categories`, `vehicle_models`, `vehicles` | Fleet asset taxonomy and instances                                                                                   |
| `vehicle_documents`                                | Private, explicitly simulated document review records                                                                |
| `drivers`                                          | Fleet-owned driver business record and states                                                                        |
| `driver_activation_codes`, `driver_sessions`       | Activation and exclusive session binding                                                                             |
| `driver_kyc_assets`                                | Private, explicitly simulated driver evidence                                                                        |
| `fleet_service_corridors`                          | Versioned directed coverage: two same-business confirmed saved-base snapshots, legacy city pairs retained separately |
| `resource_reservations`                            | Conflict prevention for vehicle/driver allocation                                                                    |
| `vehicle_capacity_holds`                           | Private, short-lived vehicle claim evidence                                                                          |

## Transport planning and execution

| Tables                                               | Purpose                                                                                          |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `consignments`                                       | Order transport unit                                                                             |
| `consignment_contact_changes`                        | Audited seller pickup and buyer delivery contact changes on active consignments                  |
| `transport_requests`                                 | Freight demand exposed to fleets                                                                 |
| `trips`, `trip_consignments`                         | Planned execution and included consignments                                                      |
| `route_stops`, `route_legs`, `trip_leg_consignments` | Multi-stop/multi-leg plan                                                                        |
| `driver_assignments`                                 | Driver/vehicle assignment and acknowledgement                                                    |
| `trip_events`                                        | Append-oriented execution event history                                                          |
| `load_events`, `load_event_items`                    | Item-level load/unload evidence and variance                                                     |
| `trip_exceptions`, `trip_change_approvals`           | Guarded incident/reassignment state                                                              |
| `driver_location_pings`                              | Retained assigned-driver positions                                                               |
| `delivery_pin_receipts`                              | Immutable exact Buyer/Driver/proof completion witness; runtime SELECT only, guarded finalization |
| `pickup_handoff_codes`, `delivery_handoff_codes`     | Single-use on-site confirmation controls                                                         |
| `demo_eway_bills`, `demo_eway_vehicle_events`        | Nonofficial demo transport records                                                               |

`app.driver_pickup_readiness(trip_id)` is a restricted security-definer read projection for the currently assigned driver. It checks the request actor against the active assignment before returning order, carrier-freight and pickup-challenge eligibility facts. Its `quote_state` distinguishes a missing/expired current Fleet quote from a current quote awaiting buyer acceptance across all active order consignments. It never returns OTP secrets. The underlying owner-only order/freight rows remain behind runtime RLS; pickup code issuance retains its separate order lock and write-time freight check.

`app.booking_operation_contact(order_id,business_id,kind)` permits the order buyer to snapshot a participating seller's `PICKUP` default or its own `DELIVERY` default. The function cannot be used to enumerate unrelated business contacts. Consignment `origin` and `destination` JSONB retain the booked contact snapshot so later business-default edits do not rewrite shipment history.

## Media, incidents, and notifications

| Tables                                         | Purpose                                                                             |
| ---------------------------------------------- | ----------------------------------------------------------------------------------- |
| `media_assets`, `evidence_records`             | Authorized private media metadata and association                                   |
| `listing_images`, `listing_image_derivatives`  | Listing original and derived image lifecycle                                        |
| `incidents`, `incident_updates`                | Participant-scoped issue history                                                    |
| `order_disputes`, `order_dispute_updates`      | Buyer/seller consignment issue intake and append-only discussion; no payment effect |
| `outbox_events`, `notifications`               | Durable event-to-notification pipeline                                              |
| `driver_push_tokens`, `driver_push_deliveries` | Device token lifecycle and delivery attempts                                        |

## Entitlements, idempotency, and integrations

| Tables                                                             | Purpose                                        |
| ------------------------------------------------------------------ | ---------------------------------------------- |
| `subscription_plans`, `subscriptions`, `subscription_transactions` | Demo entitlement/subscription state            |
| `idempotency_records`                                              | Mutation claim, fingerprint, and replay result |
| `integration_provider_configs`                                     | Private provider activation/config metadata    |
| `integration_jobs`, `integration_job_attempts`                     | Durable bounded provider work and attempts     |
| `worker_heartbeat`                                                 | Scheduler/worker liveness observation          |

## Data-shape conventions

- UUIDs identify internal records; selected public references support safe display.
- Monetary amounts are integer paise, normally `bigint`; JSON may expose decimal strings.
- Timestamps are timezone-aware and server-generated for authoritative events.
- Status values are constrained text or checks; unknown client values must not be invented.
- Version, ledger, event, attempt, and audit tables are append-oriented.
- JSONB is used for snapshots or provider metadata where relational columns would
  falsely imply a stable schema; validated boundaries are still required.

For exact columns, keys, checks, indexes, policies, and grants, read the ordered
migrations or inspect a freshly replayed database. This catalogue must be updated
when a migration creates, removes, or materially repurposes a table.

## Current logistics additions

| Tables/functions                                                                             | Purpose                                                                                                                                   |
| -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `business_locations`, `business_location_versions`                                           | Business gates and immutable selected-version booking provenance                                                                          |
| `destination_change_requests`, `destination_change_decisions`                                | Versioned pickup/delivery proposals and affected-business owner decisions; participant RLS and function-only writes                       |
| `predeparture_route_revisions`                                                               | Full old stop/leg/geometry/allocation evidence before an authorized planned-route reset                                                   |
| `seller_packing_profiles`, `seller_packing_profile_versions`, `consignment_packing_versions` | Seller reusable physical package declarations and booked planning versions                                                                |
| `consignment_weight_policies`, `load_weight_assessments`                                     | Jointly accepted tolerance policy and independent scale assessment                                                                        |
| `pool_match_attempts`, `pool_match_invitations`                                              | Worker pair leases/retry outcomes and Fleet-scoped expiring advisory road/capacity qualification; no reservation                          |
| `pool_opportunity_dismissals`, `pool_route_revisions`, `pool_route_previews`                 | Fleet visibility preference, committed insertion history and immutable preview evidence                                                   |
| `load_event_corrections`                                                                     | Previous event/items/assessment, actor, reason and revision; audited child writes share its transaction                                   |
| `app.consignment_delivery_receipt_ready(trip,cargo)`                                         | Boolean-only participant-authorized saved-count/READY-photo receipt gate                                                                  |
| `better_auth.session.appScope`                                                               | Server-assigned `legacy`, `vendor`, `fleet` or `driver` scope for auth routing and per-app revocation; not a business authorization grant |

Migrations 152–155 implement the active-pool/preview/platform-price slice; 156
updates Geoapify's internal guard; 157–158 implement correction history and
transaction/role guards; 159 adds receipt readiness; 160–161 restore fixed
measurement-function search paths; 164 adds app session scope. Price provenance is stored
with freight snapshots, not a fabricated independent client quote. Consult the
migration filenames for exact grants/fields and [current workflow](../domain/pooled-freight.md)
for the pilot bounds. A capacity-hold table does not imply a hold-creation API.

The [seller fulfilment rollout](../architecture/vendor-seller-fulfilment.md) reuses existing `seller_dispatches`, `direct_bank_instructions`, `action_confirmations`, cargo/version and outbox tables. It introduces no migration. Seller dispatch rechecks that a current goods credit matches the exact consignment seller, order buyer and full goods amount; receipt consumption and delivery updates share a transaction.

## Applied receipt, checkout and listing packing migrations 168–170

Applied `20261211017000_delivery_receipt_actual_loaded_baseline.sql` replaces only the boolean authorized receipt-readiness function. A recorded LOAD may retain `REVIEW_REQUIRED`; an existing recorded/resolved UNLOAD, complete item records and both READY cargo/signed-proof media remain required. Fixed definer search path, participant checks and restricted execute grants remain intact; no evidence RLS is broadened or pickup assessment resolved. [Runtime-RLS HTTP evidence](../testing/unload-variance-2026-12-11.md) includes a fresh installed-schema run after the shared rollout; test fixtures roll back. See [shared rollout record](../operations/migration-rollout-2026-12-11.md).

Applied `20261211016900_upfront_order_advance_schedule.sql` adds the checked, non-null `orders.advance_schedule` discriminator. Existing rows default to `LEGACY_GOODS_20_FREIGHT_FULL`; new priced bookings explicitly select `UPFRONT_20_TOTAL`. It adds no broad grants, definer functions or participant-visibility changes and rewrites no recorded payment. Migrations 168/169 are applied on shared VT. Fresh installed-schema HTTP verification passed while rolling back synthetic test data. See [the workflow](../architecture/upfront-checkout-freight.md) and [release coordination](../deployment/README.md).

`lot_packing_profiles` pins seller-owned, matching-sale-unit physical versions to a lot, with one default and FK/index/RLS boundaries. `app.lot_packing_view` returns only authorized linked declarations; private seller libraries remain private. `app.initialize_lot_packing` permits the order buyer to derive an immutable initial plan for its new PLACED/PENDING cargo from those real defaults, without caller-supplied totals. Migration 168 is applied on canonical VT; matching application deployment remains separate. See [contract](../api/listing-packing-handoff.md).

## Admin entity verification — migrations 172/173

Applied `20261211017200_admin_entity_verification.sql` and `20261211017300_entity_identity_verification_revision.sql` to canonical VT. Entity revisions, staff update RLS, runtime self-approval denial, document/identity invalidation, Vehicle REJECTED and explicit entity approval in manual readiness are described in [the architecture](../architecture/admin-entity-verification.md). See [connected/browser/device acceptance evidence](../testing/admin-entity-verification-2026-12-11.md). No env, dependency, roster or bulk legacy-record rewrite. Deploy matching API/Admin/Fleet/Driver revisions; hosted acceptance remains deferred to 13 December.
