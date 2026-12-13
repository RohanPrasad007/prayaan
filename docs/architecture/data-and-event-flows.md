# Data and event flows

## Authenticated request

1. Client sends a signed session cookie/bearer plus request ID context.
2. API applies CORS/security/size controls and validates input.
3. Better Auth resolves the user session.
4. Route resolves business membership/capability or driver session binding.
5. API opens the appropriate database transaction; actor identity is set for RLS.
6. Domain queries and mutations run under constraints and tenant policies.
7. State change, audit/version/ledger record, and outbox event commit together.
8. API returns canonical server state; client reconciles cache/UI.

## Idempotent mutation

1. Client generates a stable idempotency key for one logical command.
2. API stores a key, actor, route, and body fingerprint claim.
3. Same key and same body replays the stored outcome.
4. Same key with a different body is rejected.
5. Concurrent duplicate is rejected or waits according to route behavior.
6. An ambiguous claimed command without an outcome is not blindly repeated; it
   requires reconciliation because the business transaction may have committed.

## Media upload

1. Client requests an upload intent with metadata.
2. API authorizes the actor and returns a short-lived signed upload URL.
3. Client uploads directly to private storage.
4. Client calls completion; API verifies object metadata before associating it.
5. Worker expires abandoned intents and cleans safe orphaned derivatives.
6. Reads request a new authorized short-lived signed URL.

## Outbox and worker

1. Business transaction inserts an outbox/integration event atomically.
2. Worker claims a bounded batch with lease semantics.
3. Stage records attempts and handles retryable versus terminal failure.
4. Notification/provider effects are idempotent where the provider supports it.
5. Lease and heartbeat state make stalled or duplicated execution visible.
6. Clients refetch canonical API resources; notifications are signals, not truth.

## Driver offline replay

1. Driver action receives a stable local event/idempotency ID.
2. Local queue persists intent and ordering metadata before optimistic display.
3. Connectivity restoration sends bounded batches in order.
4. API validates actor, assignment, state, version, and duplication.
5. Successful replay persists the operation as `confirmed`; explicit confirmed-row cleanup removes it later. Conflicts retain context for user action.
6. Client refreshes trip/assignment state after replay.

## Reference-provider flow

External routes, geocodes, PIN data, and market prices enter as attributed,
timestamped reference data. They can inform display or estimates but never
silently overwrite negotiated price, stock, proof of delivery, compliance, or
assignment authority.

## Pooled execution and receipt ordering

The [pilot](../domain/pooled-freight.md) stores a pricing snapshot, saves a preview
without reservation, then revalidates and commits a route revision/claim under
locks on the existing trip. Driver notifications are durable outbox effects,
not proof of on-device receipt. Per-consignment stop preparation stores unloading
proof; successful Buyer-PIN verification atomically completes that physical stop and exact consignment, without another Buyer email action. Accepted prices remain fixed.

Measurement correction is an online, optimistic-revision operation with an
append-only previous snapshot. Receipt readiness reads current confirmed item
records and READY media; it does not trust local drafts or a pending status alone.
