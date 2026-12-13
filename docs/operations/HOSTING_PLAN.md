# VT hosting plan

Current11 December [infrastructure bridge](prayaan-infra-cutover.md): canonical ledger/runtime/worker names use Prayaan; legacy role/view/locks/Vault entries remain for rolling compatibility. Storage copy is verified, but writer cutover and old-resource retirement await the coordinated13 December hosted release.

> Historical/dated record. Use [current status](../status.md)
> and the current workflow for present behavior; old observations are not fresh acceptance.

All hosting for this repository is new. Legacy projects, URLs, root settings,
and environment values are not migration inputs.

**Current-state pointer (2 December 2026):** The `vt-api` staging-branch
`/health` and `/ready` endpoints returned HTTP 200. The web clients remain
protected. The single Supabase target is `vt-staging`
(`aqziacloliklfqxvtzjj`) in `tester` under
`akshaytester5280@gmail.com`; `main` and `staging` have the same code tree.
All nine GitHub Actions workflows were disabled on 4 December because the
account budget is exhausted, and the active `main` branch rule requires no
checks. See the
[status page](../status.md) for the full gate snapshot. Deployment URLs and
build results below are dated history; do not infer that they run the latest
Git revision without checking the provider deployment ID.

**3 December demo-removal configuration:** Generic Vercel Preview variables
for `vt-fleet-owner` and `vt-vendor-web` now select connected API mode
(`NEXT_PUBLIC_DATA_MODE=api`, `NEXT_PUBLIC_USE_MOCK=false`). Both projects also
have generic Preview API URL and server proxy upstream variables, matching
their staging Preview values. Branch-specific `staging` settings still take
precedence. The old local/mock deployment rows below are historical and must
not be used as the current Preview configuration. This configuration change
does not update an already built deployment; verify a new Preview after merge.
The initial vendor PR Preview exposed a missing Turborepo build environment
declaration: strict mode omitted `VT_API_BASE_URL` despite its Vercel
project setting. The web build variables are now declared in `turbo.json`.

Use `vt` as the product or team namespace and keep each deployable unit
independent:

| Project                 | Target root        | Build entry point                                               | Status                                                                                                                                                                                           |
| ----------------------- | ------------------ | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `vt-fleet-owner`        | `apps/fleet-owner` | Root `npm ci`, then `npm run build:fleet`                       | Protected staging preview ready in API mode; same-origin API route returns the expected unsigned-user 401                                                                                        |
| `vt-vendor-web`         | `apps/vendor-web`  | Root `npm ci`, then `npm run build:vendor`                      | Protected staging preview ready with mock mode disabled; same-origin API route returns the expected unsigned-user 401                                                                            |
| `vt-api`                | `apps/api`         | Express preset, root `npm ci`, then `npm run build:api`         | Single VT API target reachable by native clients; `/ready` returned 200 while anonymous business and internal routes returned 401                                                                |
| `vt-admin-web`          | `apps/admin-web`   | Next.js, `npm ci`, then app `npm run build`                     | Corrected Vercel build command on 7 December; deployment `FbkZG9PW73vUSpXxZidUa1N58pyi` at `a3b9892` is READY. Anonymous platform 401 and outsider OTP 403 verified; staff sign-in remains open. |
| `vt-driver-web`         | `apps/driver`      | Root `npm ci`, then `npm run export:web --workspace=@vt/driver` | Paused; disconnected from GitHub                                                                                                                                                                 |
| `vt-driver-web-staging` | `apps/driver`      | `npm run export:web`                                            | Configured, no deployment; disconnected from GitHub                                                                                                                                              |

## Vercel project setup history

On 2026-11-30, the original four Vercel projects were created in the
`akuma-lakshays-projects` team and connected to `LaKsHaY5280/vt` on `main`.
Each project uses the root directory shown above, Node 26, and includes source
files outside its app root for npm workspaces. The fleet and vendor projects
use the Next.js framework preset. The driver project uses a static Expo web
export. Fleet, vendor, and driver previews reached `READY`; their sampled
routes returned HTTP 200 through Vercel's authenticated CLI bypass. This checks
build output and routing only, not sign-in or an integrated API journey.
The paused driver project was later disconnected from GitHub. The separate
`vt-driver-web-staging` project was created with the same root, Node version,
static export, `EXPO_PUBLIC_USE_MOCK=true`, and preview-only build gate. It is
also disconnected from GitHub and has no deployment: Vercel refused its first
preview because the first deployment of a new project must be classified as
production. No production deployment was authorized for this replacement.

| Preview     | Deployment URL                                                        | Data mode                     |
| ----------- | --------------------------------------------------------------------- | ----------------------------- |
| Fleet owner | `https://vt-fleet-owner-6jmm43neg-akuma-lakshays-projects.vercel.app` | `NEXT_PUBLIC_DATA_MODE=local` |
| Vendor web  | `https://vt-vendor-c1dz0rnsw-akuma-lakshays-projects.vercel.app`      | `NEXT_PUBLIC_USE_MOCK=true`   |
| Driver web  | `https://vt-driver-lmnorqk54-akuma-lakshays-projects.vercel.app`      | `EXPO_PUBLIC_USE_MOCK=true`   |

On 2026-12-01 the `staging` branch produced fresh, protected previews:

| App         | Staging branch URL                                                      | Configuration                                                                                               |
| ----------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| API         | `https://vt-api-git-staging-akuma-lakshays-projects.vercel.app`         | `tester` `vt-staging` owner and restricted runtime connections, auth, SMTP, private Storage; Express preset |
| Fleet owner | `https://vt-fleet-owner-git-staging-akuma-lakshays-projects.vercel.app` | Branch-specific `NEXT_PUBLIC_DATA_MODE=api`, same-origin public API URL, server-only upstream and bypass    |
| Vendor web  | `https://vt-vendor-web-git-staging-akuma-lakshays-projects.vercel.app`  | Branch-specific `NEXT_PUBLIC_USE_MOCK=false`, same-origin public API URL, server-only upstream and bypass   |

The API preview returned HTTP 200 for `/health`, `/ready`, and `/openapi.json`;
the latter served the generated 200-operation contract. An unauthenticated
`/api/v1/businesses` request returned 401. API, fleet, and vendor builds were
`READY`; these checks do not establish a signed-in user journey. The API
project uses the Express framework preset so `src/server.ts` is deployed as a
Vercel Function. The first attempt with the Other preset failed because Vercel
expected a static `public` directory.

At initial staging setup, Vercel Authentication was enabled for all three previews. The API allows
unauthenticated `OPTIONS` requests only under `/api` so browser CORS preflights
can reach Express; a fleet-origin preflight returned 204 with the expected CORS
headers. Browser `POST` requests from the fleet preview initially failed
because cross-origin fetches did not carry usable Vercel authentication to the
separate protected API deployment. The fleet API repository swallowed that
network error and navigated to OTP verification; it now propagates delivery
failure and rejects synthetic `123456` sessions in API mode. Both Next.js
apps now route `/api/*` through a server-side proxy to the then-protected API
origin. Direct browser requests to each app's `/api/v1/me` returned the
backend's expected 401, demonstrating that the proxy reached the API. A full
email OTP and multi-actor journey remains a release gate. Do not put the
Vercel bypass secret in `NEXT_PUBLIC_*` or `EXPO_PUBLIC_*`.

Later on 2026-12-01, Vercel Authentication was disabled for the `vt-api`
project so a native app can reach the single VT API without a bundled bypass
secret. Fleet and vendor web previews remain Vercel-protected. A direct public
probe returned 200 for `/health`, `/ready`, and `/openapi.json`, and 401 for
anonymous `/api/v1/me` and `/internal/status`. The API keeps Better Auth
session checks, browser-origin restrictions, rate limiting for auth, and
secret-gated worker routes. This is a transport-access check, not a completed
driver sign-in or authorization review of every business operation.

The CLI created two temporary API Protection Bypass for Automation secrets
during protected probes. Both were revoked after testing. A separate,
server-only bypass was then created for the fleet and vendor staging proxies;
its value is held in branch-specific Vercel Secret variables and ignored local
staging files. It is no longer required for the public API and can be removed
from the web proxy configuration after regression checks. Do not treat a
bypassed response as proof of public access.

The first driver preview returned 404 on direct requests to extensionless
routes because the Expo static export writes one `.html` file per route. The
app-level `vercel.json` now enables clean URLs and a fallback for dynamic
routes. The corrected preview returned HTTP 200 for `/`, `/sign-in`,
`/shipments`, `/trip/active`, and `/shipments/example`. These HTTP checks do
not verify client hydration or driver authentication.

These previews are protected by Vercel Authentication. The CLI smoke checks
created one Protection Bypass for Automation secret in each web project. All
three secrets were revoked on 2026-11-30 after testing; the Vercel project
settings and CLI both showed a bypass count of zero. Future protected smoke
checks need a new, time-bounded access method.

The API, fleet, vendor, and driver projects use
`node ../../scripts/vercel-preview-only.mjs` to run preview builds while
skipping production and unknown environments. The API's 25 configured values
exist only in Vercel Preview; seven are stored as secrets. The fleet and vendor
API-mode values are scoped to the `staging` branch, preserving other preview
branches' mock settings. Hosted mock previews can build without the
server-only API upstream; their unused `/api` proxies return 503 when no
upstream is configured. Connected previews still require the HTTPS upstream.
See the
[environment matrix](../getting-started/environment.md).

### Hobby deployment and CPU controls — 6 December 2026

The `akuma-lakshays-projects` team remains on Hobby. Vercel reported
`Deployment rate limited — retry in 24 hours` for all three VT projects on the
current `main` and `staging` commits. This is separate from the Active CPU
allowance. Production attempts for Rohan-authored commits were also blocked by
Vercel's private-repository commit-author access rule. The current release
workflow therefore uses Lakshay-reviewed Git changes and the `staging` Preview
target; no paid team seat or plan upgrade was made.

The Vercel **Skip deployments when there are no changes to the root directory
or its dependencies** setting is enabled on `vt-api`, `vt-fleet-owner`, and
`vt-vendor-web`. Each app's `vercel.json` allows automatic Git deployment only
for `staging`; feature branches and `main` do not launch automatic builds.
Manual CLI deployments remain possible when needed. The existing ignored build
step still refuses production builds until the release gate is explicitly
changed. After the rate limit clears, create one reviewed `staging` revision or
deploy the exact tested revision manually, then verify its deployment SHA and
connected journeys. A previous failed Git status does not retry itself.

The team's 30-day Usage page showed 3h 33m of 4h Fluid Active CPU. The
per-project breakdown attributed 2h 44m (77%) to `vt-api` and 47m 49s (22%)
to the legacy `vt` API project; Fleet and Vendor together used less than
one minute. The free VT API Observability view showed only 33 seconds of
Active CPU across 180 invocations in the latest 12 hours, so the historical
total alone does not show a current CPU spike. The old `vt` project
points to the superseded `LaKsHaY5280/VT` repository and its production
traffic was paused on 6 December; it is not a VT release target. Usage from
earlier in the rolling window remains counted until it ages out.

The first `vt-driver-web` CLI deployment was assigned to production by Vercel
despite omitting `--prod` and reached `READY`. It was never an approved release.
The account owner paused the project on 2026-11-30 after the CLI required
interactive project-name confirmation. An unauthenticated request to the former
production URL then returned HTTP 503. The corrected driver preview is separate
and reached `READY` before the pause. Keep the production deployment paused;
unpausing it would restore the existing artifact, not validate it.
An attempted `vt-driver-web` deployment for the next documentation pull request
was blocked while the project was paused. Existing protected preview URLs still
redirect unauthenticated visitors to Vercel sign-in, but new driver previews
cannot be assumed available until this hold is resolved. The GitHub Vercel
status is not among the repository's seven required branch checks.

## Single VT release target gate

Per [ADR 0007](../decisions/0007-one-vt-release-target.md), use the replacement
`vt-staging` database and connected `vt-*` services as one release target. The
`staging` branch and Vercel Preview scope are implementation details. Do not
create a duplicate `vt-production` stack for this phase. Keep the preview-only
build gate and protection until the connected journey passes. A ready mock-data
preview does not qualify as a working release.

1. Complete an email OTP journey through both same-origin web proxies. Keep
   the API's own authentication, origin allowlist, and private Storage controls
   in place; verify cookie persistence and role isolation.
2. Connect the driver to this API through a native-safe access method. The
   current driver always uses API adapters. Pass order, fleet assignment, and driver
   execution journeys.
   Complete the native EAS build and device checks in the
   [release rehearsal](release-rehearsal.md).
3. Review the public API boundary, then deliberately expose only the supported
   entry points on this target. Verify the connected journey again after each
   access change; retain the previous artifact for rollback.
4. After core workflows pass, rehearse database backup/restore on a disposable
   fixture and check worker alert delivery and rollback. Record revisions,
   URLs, and evidence in Git. Git stores the code and records; it does not
   replace a database backup.

The VT database owner and restricted runtime connections are in the
ignored local `apps/api/.env` file and configured as preview-only Vercel
secrets. EAS CLI is logged in and `@lakshay5280/vt-driver` is linked. An
Android development build launched and completed sign-in on an emulator;
connected trip actions and a physical-device journey remain pending.
Never paste credentials into repository documentation.

The hosted worker tick and protected status endpoint returned 200 on
2026-12-01. Status moved from `WORKER_NOT_STARTED` to `ok` with no alerts after
one manual tick. The VT database's Supabase Cron job is scheduled
every two minutes; its URL, CRON secret, and staging bypass are held in Vault.
The first scheduled run succeeded at 07:28 UTC and `/internal/status` showed
its worker heartbeat at 07:28:04 UTC with no alerts. An external alert
destination and a failure drill remain release gates.

## Database staging status

The sole VT release target is `vt-staging` (`aqziacloliklfqxvtzjj`) in the
`tester` organization of `akshaytester5280@gmail.com`. It was created on
2026-12-01 in Mumbai (`ap-south-1`). Its API URL is
`https://aqziacloliklfqxvtzjj.supabase.co`. The first 91 checked-in
migrations were applied to the empty database. On
2026-12-02, `20261202009100_order_dispute_intake.sql` was applied to this
project, bringing it to 92 checksum-recorded migrations. The separate
`prayaan_api` runtime role connected through the transaction pooler; it has
no superuser, role creation, or RLS
bypass privilege. The Data API returned HTTP 401 without credentials.
Both the locally built and hosted API returned HTTP 200 with
`{"status":"ready"}` at `/ready` using this database and the restricted runtime
connection. The private `vt-private` and `fleet-documents` Storage
buckets were created; signed upload/download/read/delete smokes passed for
both buckets using their respective allowed MIME types.

On 2026-12-02, `VT_SUPABASE_PROJECT_REF=aqziacloliklfqxvtzjj` was added to
the `vt-api` Vercel Preview environment. Its visible `SUPABASE_URL` matches
that project. Vercel masks the owner and runtime database URL values in the
CLI. The PR #131 API Preview built with a startup check for all three project
references, reached `READY`, returned 200 at `/ready`, and returned 401 for an
anonymous `/api/v1/me` request. The `staging` branch was synchronized with
`main` at commit `0733175`, with an identical file tree. Vercel rejected its
new API, fleet, and vendor deployments under the free team's deployment rate
limit, so the staging aliases still serve older artifacts until a fresh
Preview deployment succeeds.

The connected Supabase tool now lists `vt-staging` in the `tester`
organization as project `aqziacloliklfqxvtzjj`. Confirm that exact ref for
every VT schema operation; the guarded local owner connection remains the
operator path for repository migrations.

The Supabase security advisor findings for this schema are reviewed during
database deployment. Five `app` tables intentionally have RLS enabled with no
client policy because they are server-only. The `btree_gist` extension remains
in `public` for the existing schema and needs a compatibility review before
relocation. The Realtime bridge privilege and three function search-path
findings are addressed by the function privilege and search-path forward
migration.

Every project must use Node 26 and receive only its documented environment
variables. Use Vercel Preview to verify a proposed revision of the single VT
target. Opening the target to users requires app-specific verification, a
connected smoke journey, and the [release checklist](../team/release-checklist.md).
GitHub Actions remains disabled while the account budget is exhausted; record
local gate evidence with each PR and release revision. Re-enable workflows and
restore required checks only if a budget becomes available.
Provider-generated project metadata and credentials remain untracked.

Do not reuse a legacy hostname in source defaults or checked-in environment
examples. Local development defaults to loopback services; each fresh hosted
project receives its new `vt` URL through the hosting provider's environment
configuration after that project is provisioned.
