# Fleet split progress verification — 13 December 2026

[Implementation card](https://trello.com/c/mXObNqHw). [Architecture/API and interpretation](../architecture/fleet-split-progress.md).

## Local evidence

- API unit suite: 632 tests across 97 files. API typecheck/build pass. The API workspace has no lint script.
- Connected PostgreSQL/HTTP/runtime-RLS: 12 journeys across the existing eight active-pooling scenarios and four two/four-gate split scenarios. New reads validate owned Fleet scope, reject unrelated accounts/wrong selected businesses, keep multiple consignments independent, preserve full split-parent planned capacity, and return each gate's measured remainder and confirmed receipt across corrections and shortage accounting. Before a receipt is prepared, a measurement photo is not delivery proof. Responses parse against the published Zod schema. Fixture road geometry is not evidence of live provider or Android behavior.
- Fleet unit suite: 580 tests across 86 files. Six new tests cover split totals, proof/receipts, independent unpicked cargo, conservative leg reservation, remount/reload, changed-version notice, foreign-business rejection, scope-switch isolation non-pooled null state, explicit proof access and rejecting unsafe proof-link schemes. Fleet typecheck/lint pass.
- Production-built Playwright: two desktop/mobile Assignment Details journeys cover current progress, independently pending cargo, expanded leg reservation, refresh revision notice, page reload receipt readback and authorized on-demand proof-link preparation. Serious/critical accessibility checks pass. Browser HTTP uses controlled fixtures, not a hosted API. Screenshots remain in ignored local test output.
- OpenAPI/immutable contract generation/checks, relevant builds, formatting, Markdown links and Gitleaks are required before merge. The new read increases the inventory to 352 operations and 340 typed responses.

## Independent Rohan QA

[Rohan’s assigned QA card](https://trello.com/c/p0EYveFr) is in Review; leave it incomplete until independent evidence passes.

1. Use two Fleet businesses and an unrelated account. Open a pooled/split Assignment Details page; switching business/account must clear previous cargo and must not expose foreign stops/proof/quantities.
2. Use two- and four-gate splits plus another independently assigned consignment. Record IDs, version, booked allocations/prices and existing proof. Planned route order, measured unload, remaining items/weight/packages and per-gate receipts must agree with the Driver and Buyer views.
3. After an intermediate unload/receipt, verify the parent remains open, next gate remains pending, other cargo stays independent, and planned leg reservation retains the full parent until its final gate. Expand leg quantities: measured remainder differs from reserved planning capacity where appropriate.
4. Record a measurement without preparing handover. Its measurement evidence must not become delivery proof or confirmed receipt. Unresolved variance must remain visibly provisional. A shortage accounting entry must stay separate from physically unloaded totals.
5. Verify delayed/unready pickups and open/resolved exceptions. Reload/remount and refresh: saved progress survives, changed revision is explicit and stale open mutation forms cannot act on another stop.
6. Lose a refresh response or return mismatched trip/business IDs: stale/foreign cargo must not display as current. Retry should restore valid data without mutating any receipt.
7. Independently check the complete desktop, narrow/mobile and Android-linked journey. Record commit/accounts/trips, screenshots, proof/receipt evidence and defects on the QA card.

## Release limits

Migration198 passed isolated runtime-RLS journeys and is applied to canonical vt-staging / tester (`aqziacloliklfqxvtzjj`). The actual restricted runtime can execute the fixed-search-path function; an unscoped lookup returns no proof. Apply this migration before the paired API on any new environment. It preserves raw evidence RLS, restricts runtime execution and exposes only linked ready proof to the owning Fleet. No environment/dependency change or shared business write. Only vt-staging / tester / akshaytester5280@gmail.com (`aqziacloliklfqxvtzjj`) is the shared target. Vercel's existing account deployment gate and independent native/hosted acceptance are not resolved by controlled local tests.
