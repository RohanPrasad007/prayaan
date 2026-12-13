# Completed-trip Driver release — 13 December 2026

Task: https://trello.com/c/QvkMXDxf

## Cause

The reported trip and assignment were DELIVERED / COMPLETED, with no active reservations. Driver duty was still `on_trip`. The old Buyer receipt handler updated Driver duty directly under runtime RLS, then completed assignments. Read-only reproduction under the actual Buyer actor showed one visible assignment but zero visible Driver rows. That direct Driver update silently affected zero rows. Fleet converted the stale duty flag into an overlap error with an empty trip reference.

The newer PIN receipt finalizer already runs guarded finalization as a security definer. Migration 199 additionally covers terminal assignment transitions, including the legacy Buyer completion order, without giving Buyers or the runtime role a general Driver-write capability.

## Change and recovery

`app.release_completed_assignment` locks the delivered trip, completed assignment and Driver. It releases only that terminal assignment's reservations, and changes `on_trip` to `on_duty` only if no pending/acknowledged assignment or other active reservation remains. It records `DRIVER_DUTY_RELEASED` only on an actual duty change. Off-duty/break states remain unchanged. The runtime role has no direct execute grant; a narrow assignment-completion trigger calls the helper as its owner.

`apps/api/src/release-completed-driver.ts` defaults to a read-only report for one explicit assignment. `--apply` requires a 20–1000 character reason, rechecks through the same locked helper, and records a separate recovery event when duty changes. Example from the API workspace:

```sh
npx tsx src/release-completed-driver.ts <assignment-id>
npx tsx src/release-completed-driver.ts <assignment-id> --apply '--reason=Reviewed delivered trip, completed assignment and absence of other active work.'
```

Migration 199 was applied to the configured development database through the normal checksummed migration runner; it was the only pending migration. The reported assignment was previewed, then repaired. Readback under the Fleet actor confirms ACTIVE Driver, APPROVED KYC, current manual reviews, `on_duty`, and zero active assignments. Repeat recovery returned `released:false` and retained `on_duty`; exactly one recovery audit event exists. Delivery, receipt, quantity and payment history were not rewritten. No new trip was assigned as a test.

Fleet eligibility remains strict. When duty says on-trip but no trip reference is known, the message now describes the duty state instead of asserting an overlap or printing a dash as a trip ID.

## Validation

- Isolated loopback PostgreSQL: four database tests pass. Restricted caller with zero Driver visibility completes a terminal assignment and triggers cleanup; runtime cannot execute the helper directly; repeat recovery has no duplicate audit; active trip/assignment is retained; another pending assignment prevents duty release; old completed assignment can be recovered after delivery.
- Fleet: 22 focused tests pass, typecheck and lint pass.
- API: tracked-source typecheck passes using a temporary config that excludes the existing untracked `auto-consignment-packing.ts` helper. Full workspace typecheck remains blocked by its pre-existing `nonStackableFloorMm2` error; that unrelated file was untouched.
- Live repair readback and no-op repeat passed. No authenticated browser dispatch journey was performed.

Refresh the Fleet assignment page to reload the repaired duty status. Real schedule overlaps, off-duty status, KYC/document expiry and other eligibility checks remain enforced.
