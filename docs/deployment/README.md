# Deployment and release

[Public workspace links](prayaan-links.md) cover Vendor, Fleet, Android Driver and Admin.
The [judge test accounts](../testing/judge-demo.md) share the staging database.
All seven judge accounts have hosted access until 23 December 2026 at 05:39 UTC. The temporary Admin can access shared staging records without an email code. The owner approved publishing all seven synthetic emails on the public hub for this window. Verify access is denied at expiry and remove the public list after judging.

VT uses Supabase `vt-staging` (`aqziacloliklfqxvtzjj`) in the `tester` organization
of `akshaytester5280@gmail.com`. The Vercel team is `lakshay-goyal1` (BEFALL).
Production follows main. See the [deployment record](../operations/fresh-hosting-2026-12-16.md)
for origins, install commands and the server proxy configuration.

| Unit   | Project                      | Root                | Access                             |
| ------ | ---------------------------- | ------------------- | ---------------------------------- |
| API    | vt-api                       | apps/api            | Authenticated business routes      |
| Fleet  | vt-fleet-owner               | apps/fleet-owner    | Public login                       |
| Vendor | vt-vendor-web                | apps/vendor-web     | Public login                       |
| Admin  | vt-admin-web                 | apps/admin-web      | Staff and time-limited judge Admin |
| Driver | Expo @lakshay52800/vt-driver | apps/driver         | Android internal distribution      |
| Links  | vt-links                     | sites/prayaan-links | Static workspace directory         |

The paused `vt-driver-web` experiment and unbuilt `vt-driver-web-staging`
project are not release entry points. The native Android app is the driver
client. The [hosting plan](../operations/HOSTING_PLAN.md) records the dated
project setup and preview URLs.

## Fleet corridor schema and matching application release

Migration `20261210016700_canonical_fleet_corridors.sql` was applied on 11 December under Lakshay’s explicit migration-rollout request. The directed gate-pair indexes replace the old full city-pair unique constraint: an older API’s legacy `ON CONFLICT` upsert is incompatible. Use the matching merged API/Fleet revision for corridor writes. This database rollout does not certify the older hosted application. The 16 December release supersedes the old deployment target. See [shared rollout record](../operations/migration-rollout-2026-12-11.md).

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
