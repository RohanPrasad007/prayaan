# Pickup measurement correction — 12 December 2026

Task: https://trello.com/c/A0Nlz4vy . Rohan confirmed that the reported Sachin pickup's saved100KG was a typo for1000KG and requested an editing flow.

## Behavior

Before completing pickup, the assigned Driver can choose **Edit saved pickup**, edit actual weight/item quantities/package count and the discrepancy note, supply a correction reason and confirm **Save pickup correction**. Cancel reloads the saved values. Existing Seller PIN and confirmed evidence stay attached; photos are not uploaded again. The previous event, items and weight assessment are retained in `load_event_corrections` under a revision.

The API reuses delivery correction mechanics and re-runs the existing pickup checks. Matching item counts/packages and a valid first profile-based scale measurement can become RECORDED without Fleet review. Genuine differences remain REVIEW_REQUIRED. A saved correction does not itself complete the pickup; use the normal completion action afterward.

Correction permission is server-derived (`can_correct`), not inferred from whole-trip status. This matters for a later pooled pickup on an already moving trip. Corrections close when cargo leaves ASSIGNED status or the pickup is completed, and require the acknowledged Driver and existing verified Seller handover. The API also enforces next-stop ordering, unchanged evidence, complete item counts, expected revision, readiness/freight and normal measurement/capacity checks.

Migration191 extends existing correction policies and the audit trigger to LOAD. Child item/scale updates require an audit revision in the same transaction. Driver cannot resolve a discrepancy directly, change custody/evidence/baselines or edit after pickup. UNLOAD continues using its existing receiver-handover cutoff. Deploy191 before this API. No direct correction of the user's saved100KG was performed.

## Validation

Isolated PostGIS replay through191 succeeded. SQL/runtime-role tests cover audit snapshots, old100 preserved/new1000 saved, original photo retention, wrong Driver/post-custody rejection, and unaudited mutation rejection. Controlled HTTP correction test covers RECORDED/firstMeasurementAccepted for matching values, stale revision409 and a subsequent real shortage remaining REVIEW_REQUIRED. Existing profile recheck regressions run against the new guard; an unaudited raw update is now rejected by the trigger rather than filtered to zero rows.

Driver screen/repository tests cover explicit editing, reason/revision payload, original evidence reuse with no upload, and no edit controls when server permission is false. Existing delivery correction tests remain relevant. Run Driver types/lint and API types/contracts; record known unrelated workspace failures in the PR. Controlled tests do not prove authenticated native/device acceptance.

## Manual use

1. Open Sachin's saved pickup quantities from its pooled stop.
2. Choose **Edit saved pickup**; change the actual item quantity100 to1000KG. Keep actual observed weight/packages accurate.
3. Enter a reason such as “Correct accidental100 instead of1000 entry.”
4. Choose **Save pickup correction**, review the values, and confirm. PIN/photos remain saved; matching valid values clear measurement review.
5. Return to the current pooled stop and complete pickup normally. After completion, reopening quantities must no longer offer editing.

## Driver-role capacity-lock regression

A follow-up real Driver attempt exposed an existing first-measurement capacity query defect: `SELECT ... FOR UPDATE OF vehicles` is filtered by vehicle UPDATE RLS. Drivers can read their assigned truck but cannot update it, so the lock query returned zero rows and incorrectly reported ASSIGNMENT_REQUIRED. Read-only diagnostics under the actual runtime connection/Driver context reproduced plain SELECT=1 and UPDATE/SHARE/KEY SHARE locks=0. The earlier controlled HTTP fixture used owner privileges and did not expose this boundary.

Migration192 adds an owner-executed, fixed-search-path vehicle-lock helper bound to the actor's acknowledged Driver assignment, exact trip/consignment and pre-pickup cargo state. It locks the trip then only that vehicle and exposes capacity fields to the existing capacity validator. Driver vehicle UPDATE permissions remain unchanged. Public execution is revoked. A new restricted-role regression covers the filtered old lock, successful capacity validation through the narrow helper, refused vehicle editing, unrelated cargo and another actor. This change does not alter measurements or approve genuine discrepancies.
