# Booked-gate correction verification — 10 December 2026

Scope: [canonical gates, pre-handover reapproval and legacy remediation](../architecture/booked-gate-corrections.md).
Baseline: `d2bc27e` (PR #437). Policy:
[ADR 0016](../decisions/0016-pre-handover-booked-gate-corrections.md).

## Database acceptance design

`apps/api/src/destination-change-db.test.ts` uses one owner connection, one
transaction and restricted-runtime-role switches. Synthetic users/businesses,
orders, quotes, gates, route stops and every uninstalled migration are rolled
back. Uncommitted outbox events cannot be consumed by a live worker. It changes
no existing business rows and is not a whole-database reset/replay.

The connected test passed against the canonical VT target: **vt-staging** in
**tester**, account **akshaytester5280@gmail.com**, ref `aqziacloliklfqxvtzjj`.
It covers:

- Buyer/seller/Fleet explicit approvals and final atomic application.
- Seller pickup correction using its own confirmed gate, preserving destination.
- Same person owning different businesses: separate business approvals required.
- Unrelated account read isolation, forged business approval and non-owner denial.
- SELECT-only runtime grants on approval/archive tables and private SQL helpers.
- Duplicate pending proposals, null/stale versions and stale saved selections.
- Rejection without booking/price mutation; initiator cancellation of stale work.
- Stale trip approval rejection and versioned standalone route remediation.
- Full old stop/leg/membership archive, including persisted illustrative route data.
- Freight supersession, e-way UNDECIDED version advancement and booked contact
  preservation, including null phone values.
- Active-trip and consumed-handover denial, including remediation denial.

This is deterministic integration acceptance with rolled-back fixtures; it is not
evidence of concurrent device behavior, an isolated replay from migration zero,
official e-way issuance or real bank settlement.

## Local checks

- API unit suite: 234 passing tests across 46 files, including selected-business
  HTTP guards and stable conflict responses.
- Connected database/e-way regression: 7 passing tests across two files; a broader
  focused booking/linkage/tariff run also passed 35 tests across five files.
- Full Vendor suite: 252 passing tests across 57 files.
- Full Fleet suite: 377 passing tests across 60 files, including corrected-trip
  preview/commit payload and exact stop/leg identity tests.
- Focused Vendor location/shared-review/notification suites: 10 passing tests.
- Vendor and Fleet TypeScript checks and production Next builds passed, including
  `/operations/address-changes` in both apps.
- Vendor/Fleet lint and API production build passed.
- OpenAPI generation includes all eight new operations and runtime Zod inputs.
  Generated contract drift and the broader final checks are recorded with the PR.

Migrations 165 and 166 were applied with the checksum-ledger runner to the
canonical VT database. The connected fixture test then passed against the
installed functions. No historical business rows were repaired by the migrations.

## Read-only legacy inventory

Run `npm run audit:addresses` for an aggregate-only read-only inventory. It emits
no business identities, contacts, addresses or coordinates and attempts no repair.
The 10 December run observed 553 consignments and 312 trips:

| Observation                                                         | Count |
| ------------------------------------------------------------------- | ----: |
| Consignments missing at least one valid India-bound gate pin        |   544 |
| Consignments without user-confirmed provenance on both booked gates |   550 |
| Persisted DEMO route legs                                           |    93 |
| PLANNED trips with booked-stop contradictions                       |    55 |
| ACKNOWLEDGED trips with booked-stop contradictions                  |     2 |
| DELIVERED trips with booked-stop contradictions                     |     4 |
| PLANNED trips with incomplete route sequence                        |    80 |
| Other statuses with incomplete route sequence                       |   136 |

These include old/test records. An incomplete PLANNED route can be legitimate
before planning; it is not automatically a defect. Counts are a dated inventory,
not proof that these are real active shipments. No legacy business data was
silently repaired. Eligible cases now have an authorized correction path;
historical delivered/loaded records remain unchanged.

## Rohan's independent QA

Use a controlled booking and the same local/hosted API revision with migration 165. Hosted checks wait for the Vercel gate to clear on 13 December.

1. In Vendor, propose a confirmed delivery gate from an order. Verify the booked
   destination does not move before all owners approve. Repeat with a seller's
   pickup gate correction and verify the other side stays unchanged.
2. Select the other participating business and approve explicitly; verify no
   cached proposal/form state crosses accounts or businesses. An outsider must
   see neither inbox nor approval record. Verify Fleet notification read state
   remains scoped to its selected business.
3. Reject one proposal and cancel another; neither may change the booking.
   Change a saved-gate/trip version between reviews; stale approval must fail.
4. Apply a correction. Verify old route geometry/allocations remain in the audit,
   current route and ETA clear, old quote is superseded, old pickup code stops
   working and e-way review is required again. Old bank/e-POD history stays
   unchanged. Confirm booked contacts survive and missing phones stay missing.
5. Recalculate/accept freight, regenerate current evidence as applicable, rebuild
   the provider road route and dispatch again. If the new journey needs a longer
   window, review/save it after reset and before route commit. The Fleet page
   supports explicit stop ordering, server preview, truck/fit acknowledgement,
   road commit and fresh assignment. It does not optimize stop order, invent a
   legacy pin or bypass the six-stop API limit. Inspect the Driver's refreshed
   stop/version on Android. Complete only a controlled shipment with appropriate
   evidence; unavailable real-bank/official-bill acceptance remains separate.
6. Attempt changes after handover/loading and on a live/completed trip. All must
   fail, preserving measured and delivered history. Audit/reset an eligible
   legacy planned route and confirm no coordinates were guessed.

Provider suggestions/road geometry are not physical gate, truck-access or official
document verification. Test ambiguous place/PIN selection, rural manual gates,
reversed/missing coordinates, provider timeout/429 and unavailable geometry on
the release build. Automated provider mocks alone do not prove hosted coverage.
