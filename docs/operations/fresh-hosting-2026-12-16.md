# Fresh hosting — 16 December 2026

## Prayaan public domains

Share [Prayaan Links](https://prayaan-links.vercel.app) and [Prayaan Driver](https://prayaan-driver.vercel.app/driver.html). Both use the static `vt-links` project. The four app origins below are canonical for browser sessions, proxies, links and the worker. Existing provider project IDs and Android signing identity stay unchanged. Rebuild both Android profiles after changing the API origin. Use the [release procedure](../deployment/prayaan-links.md) to refresh the download.

## Ownership and scope

The fresh Vercel team is `lakshay-goyal1` (Lakshay Goyal), signed in through
BEFALL as `lakshaygoyal5280-1802`. The old `akuma-lakshays-projects` team is paused
after consuming its free Active CPU quota; it is not the release destination.
No paid plan or resource upgrade is authorized.

The single database remains **vt-staging**, organization **tester**, account
**akshaytester5280@gmail.com**, project **aqziacloliklfqxvtzjj**. No database was
copied or reprovisioned for this move.

| Project          | Root               | Release origin                      |
| ---------------- | ------------------ | ----------------------------------- |
| `vt-api`         | `apps/api`         | <https://prayaan-api.vercel.app>    |
| `vt-fleet-owner` | `apps/fleet-owner` | <https://prayaan-fleet.vercel.app>  |
| `vt-vendor-web`  | `apps/vendor-web`  | <https://prayaan-vendor.vercel.app> |
| `vt-admin-web`   | `apps/admin-web`   | <https://prayaan-admin.vercel.app>  |

All four projects use Node.js 26, a single Mumbai (`bom1`) function region near
the database, and the repository workspaces outside the project root. Explicit
install command: `cd ../.. && npm ci --include=dev`; build: `npm run build` within
each app root. This avoids the detected Turbo default and retains build-time
type dependencies even with API `NODE_ENV=production`.
Git deployments permit main and staging; other branches remain disabled.
The production origins above were registered and verified before deployment.
Deployment completion and HTTP acceptance are recorded below when verified.

## Environments and data

Environment values were imported through the official authorized CLI/API, without
committing secrets. API has the canonical owner/runtime database credentials,
SMTP, storage, routing, mandi, authentication and worker secrets from local
configuration. Production auth/CORS/worker origins point to this team.
Admin, Fleet and Vendor browsers call their own origin; their server proxies use
`VT_API_BASE_URL` to reach the new API. Old deployment bypass secrets are not
required by this configuration.

The feedback migration `20261215170222` failed safely and rolled back when its
original SQL referenced an absent `vt_api` role. Before its first shared apply,
it was corrected to target existing restricted roles (`prayaan_api` and/or
`vt_api`). Its original access predicates and minimum privileges are preserved.
The corrected SQL passed an isolated real-PostgreSQL HTTP regression and applied
successfully to canonical `prayaan_meta.schema_migrations`; the restricted
runtime can query the RLS-protected feedback table. Do not edit it again after
this shared application; subsequent changes require forward migrations.

Existing simulated document/e-way modes and disabled SMS/Turnstile are retained.
Hosting does not establish official document verification or production readiness.
Optional observability services without local credentials are not newly activated.

## Driver

Expo organization owner `lakshay52800`, project `vt-driver`, project ID
`8c33a3ea-db96-4233-b618-6110e81cd7c3` (organization managed by the AKSHAY account). The Android development
profile now uses the API origin above. The [standalone build](https://expo.dev/accounts/lakshay52800/projects/vt-driver/builds/da73f25e-791b-4ee9-b80d-71f6929de45c) and [development build](https://expo.dev/accounts/lakshay52800/projects/vt-driver/builds/c42c2b40-f0aa-449b-972f-78a332931cbf) predate the transfer and retain their original IDs.

The current Android identifier is `com.prayaan.drivers`; an APK is required,
because an OTA update cannot change the native package identity. Preserve queued
work in any old installed package until it is reconciled. Follow the
[identity migration guide](android-identity-migration.md).

## Release evidence

Environment import: API 36 keys, Fleet 7 keys, Vendor 5 keys; no import failures.
Registered release domains are verified. Initial releases from merged PR#665
reached READY. The subsequent Mumbai release from merged PR#666, source
`0180630e274d8ffe39a13fca1852cdae7c64df4b`, also reached READY for all three:

| Project | Mumbai deployment ID               |
| ------- | ---------------------------------- |
| API     | `dpl_Hg7HuSPv5A58ECDP2GGKdorbLkod` |
| Fleet   | `dpl_HxYP6Ca98bTiJccuWixkPwyNfhGq` |
| Vendor  | `dpl_AhtDLLVNNFLrVuUCtNvqsDAL3Ex2` |

All 17 public/protected HTTP checks passed at 05:22 UTC: API health/readiness/contract 200,
unsigned business/internal 401, authorized operational status 200, both web
login 200 and same-origin unsigned API 401, both frontend CORS preflights 204,
and anonymous app-scoped session reads 200 for Fleet/Vendor/Driver plus both web
proxies. Those anonymous responses do not prove authenticated sign-in.
BEFALL browser verified both hydrated login forms without Vercel authentication.
API and Vendor response region headers confirm Mumbai function execution.

The single existing `prayaan-worker` Supabase Cron schedule now targets the new
API every two minutes. No second scheduler was created. Initial execution
completed and updated the heartbeat, but exceeded the old 8-second pg_net timeout;
the setup now allows 30 seconds. One subsequent pg_net response reported an
HTTP/2 transport error. Scheduled requests at 05:12,05:16 and05:20 UTC returned
HTTP 200 after the timeout correction; intervening attempts reported HTTP/2
framing errors. The worker heartbeat is current, but pg_net transport reliability
remains a follow-up. A successful cron SQL invocation alone is not HTTP success.

The operational endpoint initially reported 37 pre-existing dead-letter events
(26 `LOAD_RECORDED`, 11 `E_POD_AVAILABLE`) and one market watch with
`PROVIDER_UNAVAILABLE`. Nothing was cleared or requeued to hide those alerts.

The initial Android artifacts predate the Prayaan domain change. Use the [Driver download page](https://prayaan-driver.vercel.app/driver.html) for the current standalone APK.

The existing free account accepted both builds and signing credentials without
an upgrade. Both record source
`1442a4d6719802864cd1157c14ac4ac3d1dd4df3`; the later hosting commit changes no
Driver or shared-package source. Package: `com.prayaan.drivers`, version 1.0.0,
versionCode 1. Cloud build success and reachable artifacts do not establish
physical-device or authenticated journey acceptance.
[Independent release QA](https://trello.com/c/Ng6C0vJi) is in Review with Rohan
assigned as an actual card member, plus Owner:Rohan/Quality/Hosting labels.

Local ignored environment files now use the new release origins. Comparing the
old project's variable names found no extra active integration credentials to
carry over; retired aliases and old preview bypass keys were intentionally not
copied. The temporary browser file-URL permission is no longer needed because
CLI/API import succeeded; turn it off in BEFALL's extension settings. This browser
connection cannot operate that internal settings page.

Authenticated business journeys and physical-device acceptance remain separate
from public health/proxy checks and cloud build success.

## Admin rollout and worker recovery

Admin uses the same Git repository and production branch. Configure only the
public app name and server-side VT_API_BASE_URL on Admin. Append its exact
release origin to API WEB_ORIGINS, preserving the existing origins. Redeploy
the API after editing this setting. Never add Admin to Fleet or Vendor scopes.
Verify /login (200), anonymous /api/auth/get-session (200), unsigned
/api/v1/platform/me (401), non-roster OTP rejection (403), and a matching
CORS preflight on the API. Check staff sign-in separately.

Recovery on 16 December used the current milestone enqueue handler inside a
repeatable-read transaction with row locks. Only the 37 unprocessed December
7–8 failures with ten attempts and the two identified kinds were eligible.
22 had no remaining consignment and 15 had no eligible recipients. A rollback
rehearsal and the committed run both checked that no delivery existed or was
created. The handler completed all 37 with no outbound mail. Event rows, previous
error and attempt history were retained. Do not mass-requeue stale notifications.

A targeted refresh through the normal worker saved 50 official Wheat prices for
Madhya Pradesh at 05:41 UTC. The previous snapshot was retained. Operational
status returned ok with zero alerts. From 05:24 through 05:42 UTC all ten
scheduled requests returned HTTP 200. Verify net._http_response and heartbeat
together if framing errors recur. No transport root cause was established.
