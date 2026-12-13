# ADR 0007: one VT release target

**Status:** Accepted (2026-12-01)

## Context

The first VT hosting plan assumed separate preview and production resources.
The team now wants to prove the core product in one connected environment
before operating a second release stack.

## Decision

Use the existing `vt-staging` database in the `tester` organization and the
connected `vt-api`, `vt-fleet-owner`, and `vt-vendor-web` deployments as VT's
single release target for now. The `staging` branch and Vercel Preview scope
are provider mechanics, not a second product environment. Do not provision a
duplicate `vt-production` database or copy the same application into a second
set of services merely to test a release.

The target remains protected while integrated tests are incomplete. Promotion
means proving the current target works, then deliberately making its supported
entry points available. The native driver must reach the API without embedding
a Vercel bypass secret in the app. Review that public API boundary before
changing deployment protection.

Use synthetic accounts and clearly labelled test records for release tests.
Keep disabled provider features labelled as unavailable or illustrative; do
not describe routing, market data, push, or telematics as live without their
respective provider and device tests.

## Consequences

The release checklist covers hosted email sign-in, a complete vendor/fleet/
driver journey, native build and device checks, and operational recovery on
this one target. An isolated disposable database may still be used for a
restore drill; it is a test fixture, not a second VT environment. Preserve
revision and rollback records in Git. This decision supersedes ADR 0005 only
where it required separate preview and production projects.

## Alternatives

A second database and deployment set would add configuration and test work
before the current three-client journey is known to work. Reconsider that
separation when traffic, data ownership, or release cadence requires it.
