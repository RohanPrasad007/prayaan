# Architecture documentation

[Party-supplied e-way packet files](../architecture/party-eway-packet-files.md) now open/download as validated PDF, PNG or JPEG in Fleet and Driver, with exact packet identities, expiry and scoped offline handling. [Verification and independent QA](../testing/party-eway-packet-files-2026-12-13.md) distinguish local fixtures from hosted/native acceptance. No migration or environment changes.

[Fleet split and consignment progress](../architecture/fleet-split-progress.md) now joins planned/actual stop order, measured cargo by load/leg, proof, receipts, readiness delays and exceptions in Assignment Details. [Local verification and independent QA](../testing/fleet-split-progress-2026-12-13.md) preserve scope/version and hosted/native evidence boundaries. Migration198 adds a narrow owner-only stop-proof lookup; no environment changes.

[Fleet remaining-stop replanning](../architecture/pooled-route-replanning.md) now supports explicit outstanding-stop order, exact versioned preview/claim, completed/current-stop protection and renewed Fleet review. Passenger-car routing limitations are explicit. [Local verification and independent QA](../testing/pooled-route-replanning-2026-12-13.md) remain separate from hosted/native acceptance. No migration or environment changes.

[Full Vendor taxonomy selection](vendor-taxonomy-selection.md): reviewed goods-only hierarchy, searchable accessible comboboxes, dependent filter/chip clearing and source-versus-database count boundaries.

[Shared Vendor simulated advance](vendor-shared-advance.md): common review and method/price approval with separate cart/existing-order adapters and safe uncertain-outcome recovery.

[Profile-confirmed cargo readiness](profile-confirmed-readiness.md) derives saved physical totals after explicit Seller confirmation, with shipment-only edits, atomic assigned-capacity checks and separate Driver measurement provenance. Legacy measured readiness remains available; physical packages have no invented legacy-equivalent conversion. Migrations183–185 are applied; independent Rohan/hosted acceptance remains separate.

[Admin review queue navigation](admin-review-queue-navigation.md) defines deterministic server ordering, literal search, current document metadata and safe return/deep-link behavior.

[Vendor checkout/fulfilment action guidance](vendor-action-guidance.md): action-level prerequisites, server fallback, cooldown, accessible help and read-only recovery after uncertain outcomes.

[Vendor operational gates](vendor-operational-gates.md): shared map/autocomplete/library UX, surface-by-surface binding, RFQ pickup persistence, provider fallback and canonical migration 181.

[Shared API runtime cutover](../operations/shared-runtime-cutover.md) now rejects the old runtime login and checks actual restricted-role/document permissions before serving. Local/team configuration is verified; hosted activation and independent Rohan acceptance remain separate.

[Trade Chat messenger restoration](trade-chat-messenger-layout.md) restores viewport-constrained conversations/messages, a visible composer/action area, scoped per-thread drafts and optional details while preserving current green styling, complete negotiated terms, revision safeguards and checkout rules. Independent hosted/device QA remains separate.

[Unified KYC and vehicle review](unified-review-workspace.md) embeds document review and explicit final approval in one Admin workspace. Fleet/Driver summaries and current final-decision feedback are implemented; migrations 178–180 are applied. Hosted and Rohan acceptance remain separate. The earlier [document feedback contract](document-decision-feedback.md) is retained.

See [Vendor party-issued e-way records](vendor-party-eway.md) for private participants, versioned decisions, evidence recovery and honest enforcement/verification boundaries.

See [private Vendor shipment contacts](vendor-shipment-contacts.md) for business defaults, explicit receivers, booked snapshot correction, privacy and calling boundaries.

See [complete negotiated product terms](vendor-negotiated-products.md) for immutable sale units, full counters, payment provenance and proposer-withdrawal rollout.

See [Vendor wholesale quantities, landed cost and safe reorder](vendor-wholesale.md) for current client/server boundaries and release limits.

- [System overview](system-overview.md): runtime topology and request path
- [Repository structure](repository-structure.md): code and ownership boundaries
- [Component model](component-model.md): responsibilities and dependencies
- [Data and event flows](data-and-event-flows.md): synchronous, asynchronous, and offline behavior
- [Authentication and authorization](authentication-and-authorization.md): identity, tenancy, RLS, and sessions
- [Per-app identity context](app-identity-context.md): resolved Vendor, Fleet and Driver identity, merged scoped API/client session boundaries and independent acceptance
- [Packing and capacity](packing-capacity.md): seller declarations, versioning, and remaining transport qualification
- [Booked-gate corrections](booked-gate-corrections.md): writer/reader inventory, reapproval and legacy route remediation
- [Architecture decisions](../decisions/README.md): durable decisions and consequences
- [Monorepo migration plan](MONOREPO_MIGRATION_PLAN.md): historical execution plan; the structural move is complete

The [TRD](../technical/TRD.md) states technical requirements; these documents
explain how the current system satisfies them.

- [Operational Fleet corridors](fleet-operating-corridors.md): confirmed operating bases, directed coverage, ordered booked stops, exact dispatch recovery and printable road provenance

## Current pooling architecture

The [remaining-route pooling architecture](remaining-route-pooling.md) extends the earlier pilot with pre-readiness planning, repeated whole-consignment insertions, history-preserving revisions and explicit recovery. [Pooled freight](../domain/pooled-freight.md) retains commercial and handover boundaries.

- [Vendor seller fulfilment](vendor-seller-fulfilment.md): measured staging, carrier codes, seller-managed carriage, per-cargo proof and buyer confirmation
- [Upfront checkout freight](upfront-checkout-freight.md): listing-derived planning, provider road pricing, historical/new advance schedules, exact quote/total consent and atomic simulated release
