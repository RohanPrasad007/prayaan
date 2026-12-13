# Pickup timing and old generated targets

Bookings through cart, offer conversion and RFQ conversion store pickup timing provenance:

- No declared lead time (null/zero): `UNSCHEDULED`, no artificial earliest pickup. Pooling may plan immediately; physical loading still requires Seller readiness and normal handover checks.
- Positive listing lead time: `LISTING_LEAD_TIME`, with a saved earliest time.
- `AGREED_WINDOW`: reserved for explicitly agreed restrictions; not set by the current booking form.
- Existing rows: `LEGACY_UNSPECIFIED`. Their saved times remain binding. Migration190 deliberately does not clear historical dates.

A pooled preview respects travel/service buffers, actual earliest pickup restrictions, delivery deadlines and the saved trip finish. Preview/apply use the current facts and versioned policy; an old preview must be recalculated. This change never extends a trip or changes accepted freight.

## Confirmed old default recovery

Use only after the business owner confirms that a particular generated one-day target was not an agreed appointment. Requires migration190 and the owner database connection. The command checks the configured database target and defaults to a dry run:

```sh
npm run repair:pickup-timing -- <consignment-uuid> <exact-saved-target-ISO> "Owner confirmed pickup on current trip as soon as Seller is ready; remove generated default."
```

Inspect the returned consignment/previous target, then repeat with `--apply` at the end. The repair refuses assigned/trip-linked cargo, genuine declared lead time, targets outside one minute of the old created-at-plus-one-day default, changed targets and already repaired rows. Unknown provenance is never cleared by normal runtime planning.

The transaction stores previous/new timing, reason, database actor and timestamp in `app.consignment_pickup_timing_audits`; runtime cannot read/write that maintenance audit table. It increments the cargo version to invalidate previews and verifies the freight fingerprint is unchanged. No routing revision, route, pricing, readiness, deadline or measurement is rewritten.

Deploy migration190 before the new API. Apply only committed migrations using the normal reviewed migration workflow. If this workspace contains unrelated uncommitted SQL, do not run it against a shared database.

After repair, refresh Driver GPS if required and recalculate the Fleet pooling preview. Assignment can still fail for a real schedule, capacity or route conflict. The correction removes the invented wait; it does not guarantee any route fits.

Validation: booking and remaining-route planner tests cover immediate/no-lead pickups and retained genuine/legacy windows. `pickup-timing-db.test.ts` uses only isolated loopback `*_test` databases to check repair/audit/constraints and freight preservation.
