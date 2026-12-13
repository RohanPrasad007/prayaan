# Vendor weight review and commercial agreements

Implementation: https://trello.com/c/ovnfzKVq. The approved [weight decision](../decisions/0013-weight-tolerance-and-assessment.md) remains authoritative. Each authorized Buyer/Seller consignment on order detail has its own measurements, tolerance version history and commercial adjustment panel. No tolerance, positive history, delivery weight, price reduction or settlement is inferred.

The selected business, viewer and consignment scope the Query and component state. Session expiry blocks reads/actions even when an old user object remains cached. Backend ownership and participation checks authorize mutations; a member without owner authority sees the server denial rather than a fabricated successful approval. Changing business/account remounts drafts and consent.

The service reads all three private endpoints together: `weight-policies` (including `activePolicyId`), `load-events` and `weight-adjustments`. Runtime Zod validation checks complete known record shapes, classification/status enums and consignment IDs. An unavailable/malformed/unauthorized response is an error, not empty history. Measurement decimals retain their server strings; money stays signed integer paise and uses BigInt for display.

## Measurement and evidence

LOAD displays ordered/planned and actual loaded net weight/packages/line quantities. UNLOAD separately displays its actual-loaded baseline and actual unloaded values. Assessments retain their historical `policy_id`/`policy_version`, signed kg and percentage, class, source, optional gross/tare and scale precision. The current active policy never replaces the historical assessment's version. A null percentage stays unavailable. Partial delivery is visible independently of net-weight classification. The original pickup review/note/evidence reference remains visible alongside a later unload.

Evidence shown here is the recorded evidence reference, note and measurement provenance. Existing Fleet/Driver-only media download restrictions remain enforced; this panel does not grant Vendor access to those private files or advertise an inaccessible photo link. It does not certify the reported scale. Missing measurements, assessments and evidence are explicit. Fleet operational resolution and Buyer receiver handover remain separate authorized workflows.

## Decisions and finance

RHF/Zod forms require explicitly entered integer basis points (0–10000, with100bp=1%). No default tolerance is entered. A proposal signs its selected business's side; another owner must approve the exact immutable policy ID/version. Approval requires an unchecked explicit consent to both thresholds. New policy proposals are unavailable for delivered/cancelled cargo or while another proposal is pending. A replacement never rewrites earlier assessments.

For a recorded nonzero measured variance, owners can explicitly propose a signed INR paise adjustment and a10–1000-character reason. The panel shows the precise amount, version, measured event and reason before a counterpart approval; consent resets when the version/status/signatures change. Pending or confirmed agreements can be disputed with a10–1000-character note; prior audit events remain visible. Immutable agreement IDs identify the exact approved version. Read-after-write refresh supplies actual status; failures/conflicts remain visible and never claim confirmation. Unknown transport outcomes require refresh before deciding whether to retry. No adjustment changes the order amount, invoice, bank instruction, payment balance or funds, including after joint confirmation.

## Delivery boundary

No dependency/env/schema change is introduced. Existing migrations122/123/126/127 supply the API contract; no shared ledger edits or migration-gap bypass is needed for these routes. The unrelated missing packing-source incident may still prevent creating/opening newer packing-based order flows on shared VT. See [verification](../testing/vendor-weight-variance-2026-12-11.md); local controlled checks do not establish signed-in browser, real weighing, private-image access, Android or hosted acceptance. Vercel verification remains deferred to13December2026.
