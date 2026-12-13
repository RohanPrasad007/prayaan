# Pooled route replanning verification — 13 December 2026

Source: [implementation card](https://trello.com/c/AX1N9aS5). [Architecture and exact scope](../architecture/pooled-route-replanning.md).

## Controlled checks

- API unit suite: 632 tests across 97 files. New cases cover exact pending identities, multi-load order/history/gates, missing/duplicate/foreign/completed stops, begun stop locks, pickup-before-drop, per-leg capacity and approved split blocks. Shared lock checks distinguish historical LOAD from current UNLOAD and exact split measurement evidence.
- Real HTTP/PostgreSQL/runtime-RLS: eight active-pooling journeys pass. The three-load cases read the owned route editor, preview and commit explicit order, reject changed order on claim, preserve completed stop identity, retain booked prices, publish Driver route notifications and continue real stop execution through receipts. Other scenarios retain release, expiry and capacity-hold guards. The road provider is deterministic synthetic geometry; this is not live route-provider evidence. No shared operational rows are used.
- Fleet suite: 574 tests across 85 files. New cases cover editing, exact preview/claim order, invalidating previous review after edits and preserving a draft while rejecting background route changes.
- Production-built Playwright: six desktop/mobile ADD, REMOVE and REPLAN journeys pass. REPLAN changes order and sends it in the claim. Existing fit/access acknowledgement, conditional ETA, notification readback and serious/critical accessibility checks pass. HTTP is intercepted; screenshots are local artifacts under ignored test output.
- API and Fleet typechecks; Fleet lint; API build; Fleet production build; generated OpenAPI/immutable contract checks; Markdown links and formatting are required before merge. API has no lint script; do not infer one ran.

## Independent Rohan QA

[Rohan QA card](https://trello.com/c/IPID8HYC) and the merged PR are linked on the implementation card. QA stays in Review and incomplete until independent evidence is attached.

1. Use two Fleet businesses and an unrelated account. Only the selected owned trip/cargo/stops can be read or changed; a foreign trip/request must fail.
2. With several assigned consignments, record current gates, fixed prices, stop IDs, completed proof and truck/Driver assignment. Edit feasible outstanding order on desktop and narrow mobile; preview should show that order, capacity, road geometry and updated ETAs. Confirm and apply once; completed history and prices must stay unchanged.
3. Edit again after preview: Apply must disable until recalculation and renewed fit/access review. Change the route from another session while editing; the draft must not silently change, and explicit reload is required.
4. Try missing/duplicate/foreign IDs, drop before pickup, moving a begun stop, splitting/reversing approved split-gate blocks, excess overlap capacity, late deadlines, unavailable road geometry and stale claims. No partial commit or invented fallback is permitted.
5. Disconnect while applying. Retry/reconcile the original request; do not create a second revision/assignment.
6. On Driver Android, verify route-update notification, latest road revision and exact current stop. A stale queued action must not execute the wrong stop. Complete subsequent valid handovers/receipts.
7. Confirm the passenger-car/truck-access limitation is visible. No current route is labeled truck-certified or claims applied vehicle dimensions.

## Rollout limits

No migration/environment/dependency change. Shared target remains only vt-staging / tester / akshaytester5280@gmail.com (`aqziacloliklfqxvtzjj`). Hosted deployment remains subject to the Vercel account gate; local success is not deployment or native acceptance. No authorized bank transfer or government bill is needed or claimed by this route-only change.
