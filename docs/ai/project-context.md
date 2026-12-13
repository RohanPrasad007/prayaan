# Project context for AI agents

**Admin remediation — 11 December:** [the remediation report](../operations/admin-remediation-2026-12-11.md) supersedes the earlier warning. Migration 177 preserves and disables the five extra grants and enforces the four-email/role invariant. The website now has session-safe recovery, exact uncertain retries, a Review Desk, linked records and bounded operations. Four active roster entries does not imply four enrolled verified identities: normal staff OTP and hosted acceptance remain independent.

Current 11 December [infrastructure bridge](../operations/prayaan-infra-cutover.md): canonical ledger/runtime/worker names use Prayaan; legacy role/view/locks/Vault entries remain for rolling compatibility. Storage copy is verified, but writer cutover and old-resource retirement await the coordinated 13 December hosted release.

Use this as the compact orientation before changing VT.

## Mission

VT coordinates B2B commerce and transport across vendor, fleet-owner, and
driver clients backed by an Express/PostgreSQL platform. Correctness, auditability,
tenant isolation, recoverable offline execution, and honest simulation labels
matter more than clever abstractions.

## Current repository facts

- Node 26, npm 11, one root lockfile.
- Workspaces: API at `apps/api`, driver at `apps/driver`, fleet at
  `apps/fleet-owner`, vendor at `apps/vendor-web`, admin at `apps/admin-web`.
- SQL migrations under `infra/database/migrations` are schema authority.
- All maintained docs are under `docs/`; root README is only an entry point.
- The single VT release target uses the `vt-staging` Supabase project in
  `tester` and fresh `vt-*` Vercel projects. Read the
  [dated status](../status.md) before assuming a release gate passed.
- Better Auth is identity authority; Supabase Auth is not used.
- Restricted `prayaan_api` plus transaction-local actor context and RLS protect
  request-path data.
- Demo payment/subscription and verification/document paths require honest labels.
  Direct-bank records are party attestations, not verified settlement. Pilot
  freight uses real provider road inputs with a configured demonstration tariff;
  do not label it as a surveyed market quote or truck-certified route.

## Read before common tasks

| Task                         | Required context                                                     |
| ---------------------------- | -------------------------------------------------------------------- |
| Product behavior             | `docs/product/PRD.md`, domain workflow/state docs                    |
| Cross-cutting implementation | `docs/technical/TRD.md`, architecture docs, ADRs                     |
| API route                    | endpoint reference, OpenAPI, auth architecture, affected route/tests |
| Database                     | database docs, every relevant migration, RLS tests                   |
| Vendor/fleet/driver UI       | app docs, API adapters, route structure, design docs                 |
| Environment/deployment       | environment guide, deployment and operations docs                    |
| Security/auth                | security guide, auth architecture, database roles/RLS                |

## Non-negotiable invariants

- Do not expose secrets or privileged credentials to clients.
- Do not bypass membership/driver authorization or RLS.
- Do not use floating-point currency for authoritative calculations.
- Do not mutate or reorder applied migrations.
- Do not silently coerce unknown states into successful actions.
- Do not add another scheduler for the same worker.
- Do not let reference-provider data rewrite commercial truth.
- Do not reuse legacy hosting or treat a ready deployment as proof of a
  signed-in client journey.
- Do not turn demo verification or documents into official claims.

## Expected change shape

A good change is focused, typed, validated, tested at the right boundary,
documented, reversible or recoverable, and explicit about assumptions. Structural
moves, dependency upgrades, schema changes, hosting cutovers, and features should
normally be separate reviewable changes.

## Current pooling context

There are four clients (including `apps/admin-web`) plus the API. For the current
branch, read [pooled freight](../domain/pooled-freight.md) before changing dispatch,
freight or Driver flows. VT's configured pilot price is calculated from cargo
share and its own road distance, then accepted by the buyer; it is not a Fleet
bid. One additional ready consignment joins an existing travelling assignment.
Seller OTP precedes loading; buyer receipt OTP follows saved unload quantities
and both photos. Corrections are audited and only allowed before handover
preparation. Do not "fix" a review by changing saved business data or fabricating
GPS, photos, approval, bank credit or delivery state. See [status](../status.md)
for actual verification and remaining acceptance gates.
