# Deployment and release

VT has one connected release target for now. Its database is Supabase
`vt-staging` (`aqziacloliklfqxvtzjj`) in the `tester` organization of
`akshaytester5280@gmail.com`. The Vercel projects are in
`akuma-lakshays-projects`. The `staging` Git branch and Vercel Preview scope
are deployment mechanics for that target, not a separate production stack.
See [ADR 0007](../decisions/0007-one-vt-release-target.md) and the
[current status](../status.md).

| Unit          | Provider project                  | Source root        | Build entry point                          | Access state                                                                                                                                                         |
| ------------- | --------------------------------- | ------------------ | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| API           | `vt-api`                          | `apps/api`         | Root `npm ci`, then `npm run build:api`    | Public transport; Better Auth and route authorization protect business data                                                                                          |
| Fleet web     | `vt-fleet-owner`                  | `apps/fleet-owner` | Root `npm ci`, then `npm run build:fleet`  | Vercel-protected preview                                                                                                                                             |
| Vendor web    | `vt-vendor-web`                   | `apps/vendor-web`  | Root `npm ci`, then `npm run build:vendor` | Vercel-protected preview                                                                                                                                             |
| Admin web     | `vt-admin-web`                    | `apps/admin-web`   | `npm ci`, then app `npm run build`         | Production deployment READY on 7 December at `a3b9892`; public shell and anonymous/outsider denial verified. Staff sign-in and workflows await verified VT accounts. |
| Native driver | Expo EAS `@lakshay5280/vt-driver` | `apps/driver`      | EAS Android build from a recorded revision | Internal test builds; current revision needs a repeat device run                                                                                                     |

The paused `vt-driver-web` experiment and unbuilt `vt-driver-web-staging`
project are not release entry points. The native Android app is the driver
client. The [hosting plan](../operations/HOSTING_PLAN.md) records the dated
project setup and preview URLs.

## Fleet corridor schema and matching application release

Migration `20261210016700_canonical_fleet_corridors.sql` was applied on 11 December under Lakshay’s explicit migration-rollout request. The directed gate-pair indexes replace the old full city-pair unique constraint: an older API’s legacy `ON CONFLICT` upsert is incompatible. Use the matching merged API/Fleet revision for corridor writes. This database rollout does not certify the older hosted application. Vercel deployment and acceptance remain deferred to **13 December 2026**. See [shared rollout record](../operations/migration-rollout-2026-12-11.md).

## Release procedure

1. Record the intended Git revision, affected apps, migration IDs, and the
   expected database project ref. Check the [environment matrix](../getting-started/environment.md)
   without putting secret values in Git or release notes.
2. Run the affected local checks from the [testing matrix](../testing/README.md)
   and record exact results and skipped checks for the release revision.
   Recheck Actions and branch protection: the 4 December audit recorded disabled
   workflows due to budget. Do not treat local passes as green CI checks.
3. Apply reviewed, checksum-verified migrations from a trusted operator
   environment only after `npm run db:target:check` confirms the expected VT
   project. Rehearse destructive changes on a disposable database first.
4. Build and deploy the affected unit from the recorded revision. Check
   `/health`, `/ready`, authentication, role and tenant denial, cookie/CORS
   behavior, one affected read and write, and a worker effect as applicable.
5. Run the vendor, fleet, and Android journeys listed in the
   [release checklist](../team/release-checklist.md). Keep the web previews
   protected until those checks and operational recovery are complete.
6. Record the exact deployment URL or build ID, revision, evidence, operator,
   and rollback point in the [release rehearsal](../operations/release-rehearsal.md).

## Recovery

Promote a previously verified application artifact for a code rollback.
Database migrations may require a forward-compatible repair; never assume an
applied migration can be reversed safely. Backup/restore must be rehearsed on
a disposable target before launch. See [incident response](../operations/incident-response.md)
and the [database guide](../database/README.md).

## Current release compatibility

Access states above are dated observations, including the 7 December Admin
result, not fresh health checks. Recheck provider access/artifact/target before
release. This documentation refresh does not deploy or certify those systems.

Apply migrations through `20261210016400` before deploying merged API PR #432;
the new auth adapter reads `better_auth.session.appScope`. The verified VT
database already has this migration, but other targets need their own ledger
check. Configure exact Vendor/Fleet origins and test scoped cookies/proxy
forwarding when the clients migrate. Vercel environment updates and deployment
were blocked by the team fair-use limit on 10 December; hosted acceptance is
deferred to 13 December. Keep tariff JSON and routing keys API-side. Verify the
worker independently of serverless HTTP; deployment does not imply a persistent
background process or socket. Follow the [chat runbook](../operations/realtime-trade-chat.md).
Native module changes need an APK rebuild. Configure FCM/Expo separately before
claiming push works. Repeat the [full journey](../testing/pooling-account-to-delivery.md)
on deployed origins, including cookies/CORS, private media and both sign-offs.

## Listing, checkout and receipt schema

All tracked migrations through `20261211017100` are applied on canonical VT: 168 supplies listing packing, 169 the advance schedule, 170 actual-loaded receipt readiness and 171 proposer withdrawal. Installed-schema HTTP/runtime-RLS tests passed for unloading and standard/offer/RFQ listing/checkout without temporarily replacing their migration functions. [shared rollout record](../operations/migration-rollout-2026-12-11.md) records the narrowly reviewed external-row exception, unchanged original ledger and verification.

Use matching API and Vendor/Fleet/Driver artifacts. New checkout requires real gate coordinates, explicit linked packing, and current version/total/quote consent. The old hosted API and broad legacy fixtures do not establish acceptance. Legacy physical declarations require explicit repair, never guessed profiles. Independent Rohan QA and hosted release remain separate gates.
