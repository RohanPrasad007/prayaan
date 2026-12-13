# Two-order active pooling MVP

This is the short acceptance map for PR #420. Use the
[full form-by-form journey](pooling-account-to-delivery.md) for execution and
[domain contract](../domain/pooled-freight.md) for pricing, capacity and codes.

## Intended journey

1. Create distinct Seller A/B, Buyer A/B, Fleet and Driver accounts. Set exact
   versioned gates, eligible truck/Driver and required payment/readiness state.
2. Book and dispatch only A. Buyer accepts VT's road-distance/cargo-share price;
   Fleet does not bid. Driver verifies Seller A's code, records A's load and departs.
3. Simulate Driver GPS at Vapi and upload it through VT. Create ready B from
   Surat to Vadodara while A travels from Mumbai/Bhiwandi to Ahmedabad.
4. Fleet selects the travelling truck for B. VT calculates routes, capacity and
   ETAs; no manual detour/driving/waiting numbers are required. Review physical
   fit/access and assign from a valid preview.
5. Verify one retained trip/assignment, B's own pickup and two distinct drops.
6. At each drop save actual quantities and READY unload/signed-proof photos
   **before** Buyer receipt-code issuance. Driver verifies that Buyer's code;
   Buyer completes their separate final sign-off.
7. Refresh all clients. Both deliveries must finish independently before the
   shared trip closes. A code cannot stand in for uploaded evidence.

## Pilot bounds and failure checks

One additional ready whole consignment can join an `IN_PROGRESS` single-load
trip before its first unload. Splitting, scheduled ready-by cargo, repeated
insertion and automatic nearest-truck fan-out remain future work. A preview
reserves nothing. Atomic first-winner assignment claims B; truck opt-out and
Fleet hide/restore are supported. Normal conflicts still prevent a second
simultaneous trip for an occupied truck.

Check stale GPS (over 10 minutes or accuracy worse than 200 m), missing road
geometry, unready cargo, weight/volume/compatibility, delivery deadlines, changed
preview versions, opt-out, concurrent claims, wrong-user access and wrong/expired
codes. Rejection must not change the route/request. Accepted prices stay fixed;
ETAs can change. A real variance needs review even with matching scale weight.

## Connected automated check

These commands exercise HTTP/PostgreSQL/runtime RLS using random synthetic
actors and cleanup. They do not prove email login or camera/storage upload.
Read [test isolation](api.md) first. Use only an explicitly approved
non-production target, never production or general destructive seed helpers.

```sh
node scripts/test-pooling-mvp.mjs
node scripts/test-pooling-mvp.mjs --live-routing
```

Default mode substitutes the road provider. Live mode requires an API-side
routing key and consumes provider credits. Neither is native acceptance.
Check migration status and apply reviewed migrations through `20261210016400`
before deploying this code; see the [database procedure](../database/README.md).

Record revision, target, run time, synthetic actors, order/cargo/trip/assignment
IDs, route revisions, accepted amounts, GPS confirmation and every saved
load/unload/receipt/sign-off result. Mark unexecuted device, hosted, provider
and inbox checks unverified. [Status](../status.md) and the
[dated results](pooling-e2e-results-2026-12-09.md) do not certify later runs.
