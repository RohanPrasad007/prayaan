# Environment matrix

`VT_POOL_PICKUP_SEARCH_RADIUS_KM` is an optional API setting (default 200; integer 1–1000) for [geodesic pickup discovery](../architecture/pooling-pickup-discovery.md). It never changes the 200 m/ten-minute Driver GPS guard or permits a road detour. The API template and generated team handoff include the default; existing local env files can omit it. Restart the API after changing it; saved previews must be recalculated.

[Infrastructure bridge](../operations/prayaan-infra-cutover.md) is applied through 177.
Local `RUNTIME_DATABASE_URL` uses prayaan_api; hosted updates await 13 December.
Run `npm run runtime:check --workspace=@vt/api` before restart; [readiness and rollout](../operations/shared-runtime-cutover.md) explain the fail-closed gate.
Keep the explicit `STORAGE_BUCKET=vt-private` bridge value until all writers
are upgraded and the final verified copy/cutover is coordinated. The code default
is prayaan-private; fleet-documents remains unchanged. Never drop the old role,
view, bucket or Vault entries based only on a successful local check.

Display branding for all five apps is defined in [the branding contract](../architecture/app-branding.md).
Email subjects, bodies and From display names resolve `EMAIL_PRODUCT_NAME > BRAND_NAME > APP_NAME > VT` on the backend. Optional overrides are blank in the API template; `APP_NAME=Prayaan` is sufficient. Public frontend variables do not configure the API/worker. Run `npm run email:brand:check` before startup; [the email contract](../architecture/app-branding.md#email-product-contract-12-december) covers safe overrides and restart requirements.

Admin now also needs public `NEXT_PUBLIC_APP_NAME` (template Prayaan; code fallback VT).
The legacy VT API-origin/bypass aliases are removed; canonical VT keys remain.

The five checked-in `.env.example` files are the variable-name inventory. This
matrix explains what each variable does, where it is exposed, and who must set
it for fresh `vt-*` projects. It contains no deployed values or credentials.
Run `npm run env:check` after changing a variable; it checks that statically
referenced variables appear in the owning app's template. The app's runtime
validation and a deployment smoke test remain necessary: static coverage does
not prove a hosted value is present or valid.

## Team handoff

Follow the [team environment handoff](../team/environment-handoff.md) for
person-by-person local setup, the exact connected API origin, Android build
versus Metro behavior, and what Lakshay keeps private. The five `.env.example`
files are safe to share through Git. Never share an actual `.env` file through
an issue, pull request, chat message, or repository archive. The driver
`EXPO_PUBLIC_*` and web `NEXT_PUBLIC_*` values are visible in client bundles;
keep database, SMTP, auth, service-role, and bypass values server-side.

For a hosted release, set each variable in its owning Vercel project as well;
local files are not uploaded automatically. In particular, the fleet and vendor
projects need `VT_API_BASE_URL` set to the VT API HTTPS origin and
`NEXT_PUBLIC_VT_API_BASE_URL` set to their respective same-origin web
URL. The fleet compatibility variable `NEXT_PUBLIC_API_BASE_URL` should use the
same web URL. Deploy both web apps again after changing build-time public
variables. The release owner must supply a real support address before using
the web handoff files publicly; an empty `NEXT_PUBLIC_SUPPORT_EMAIL` is a
deliberate placeholder.

The API template includes optional integrations that are not configured in the
current VT release. Missing optional values should be provisioned only when
that integration is enabled. Vercel Secret values cannot be recovered through
`env pull`; use Lakshay's secured source or rotate them when needed. Verify
template coverage with `npm run env:check` and validate actual configuration
at application startup.

## Deployment ownership and exposure

| Project                                             | Local template                  | VT release owner        | Exposure                                                                      |
| --------------------------------------------------- | ------------------------------- | ----------------------- | ----------------------------------------------------------------------------- |
| `vt-api`                                            | `apps/api/.env.example`         | API deploy owner        | Server-only, except values deliberately returned by API responses             |
| `vt-fleet-owner`                                    | `apps/fleet-owner/.env.example` | Fleet web deploy owner  | `NEXT_PUBLIC_*` values are browser-visible; `VT_API_*` values are server-only |
| `vt-vendor-web`                                     | `apps/vendor-web/.env.example`  | Vendor web deploy owner | `NEXT_PUBLIC_*` values are browser-visible; `VT_API_*` values are server-only |
| `vt-admin-web` (deployed; staff acceptance pending) | `apps/admin-web/.env.example`   | Platform super admin    | Turnstile site key is public; `VT_API_*` values are server-only               |
| `vt-driver` / optional `vt-driver-web`              | `apps/driver/.env.example`      | Driver release owner    | Every `EXPO_PUBLIC_*` value is embedded in the app bundle                     |

Do not put a database URL, auth secret, SMTP credential, service-role key,
activation pepper, QStash key, or provider token in any public client variable.
Configure the single VT release target described in
[ADR 0007](../decisions/0007-one-vt-release-target.md). Each hosted API and
client receives its own `vt` URL; never copy a legacy deployment value into
these projects.

## Client variables

| App    | Variables                                                                           | Purpose and validation before build                                                                                                                                  |
| ------ | ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fleet  | `NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_BRAND_SHORT_NAME`, `NEXT_PUBLIC_SUPPORT_EMAIL` | Public display text; use a real support address before release                                                                                                       |
| Fleet  | `NEXT_PUBLIC_VT_API_BASE_URL`                                                       | Browser-visible **fleet web origin** in a protected hosted preview, so requests use its same-origin `/api` route; local development can use the loopback API origin  |
| Fleet  | `NEXT_PUBLIC_API_BASE_URL`                                                          | Compatibility fallback; give it the same origin until consumers have been removed, then retire it                                                                    |
| Fleet  | `NEXT_PUBLIC_API_TIMEOUT_MS`                                                        | Positive timeout in milliseconds; default template is `15000`                                                                                                        |
| Vendor | `NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_BRAND_SHORT_NAME`, `NEXT_PUBLIC_SUPPORT_EMAIL` | Public display text; use a real support address before release                                                                                                       |
| Vendor | `NEXT_PUBLIC_VT_API_BASE_URL`                                                       | Browser-visible **vendor web origin** in a protected hosted preview, so requests use its same-origin `/api` route; local development can use the loopback API origin |
| Vendor | `NEXT_PUBLIC_DEFAULT_FLEET_BUSINESS_ID`                                             | Optional public business ID for controlled payment tests; leave empty unless that test journey needs it                                                              |
| Admin  | `NEXT_PUBLIC_TURNSTILE_SITE_KEY`                                                    | Public Cloudflare site key only when API Turnstile is enforced; the secret key stays in API configuration                                                            |
| Driver | `EXPO_PUBLIC_APP_NAME`, `EXPO_PUBLIC_BRAND_NAME`                                    | Public labels in the application bundle                                                                                                                              |
| Driver | `EXPO_PUBLIC_VT_API_BASE_URL`                                                       | Required hosted API origin (HTTPS, no `/api/v1`); test on a device, where `localhost` points to the device                                                           |
| Driver | `EXPO_PUBLIC_DEMO_KYC`                                                              | Deprecated compatibility flag; no timed/skip/self-approval behavior remains, even when true                                                                          |

The vendor app always uses the API. Leave its support email blank to hide the
mail link until a team-owned address is configured. The driver API client reads `EXPO_PUBLIC_VT_API_BASE_URL`; its unused
`EXPO_PUBLIC_API_URL` alias has been removed. The fleet app still accepts its
legacy `NEXT_PUBLIC_API_BASE_URL` fallback. Keep those distinctions when
configuring hosted builds. A variable's public prefix is part of the security
boundary, regardless of whether its current value seems harmless.

The fleet and vendor Next.js apps have server-side `/api/[...path]` routes for
the single VT target. Set `VT_API_BASE_URL` to the `vt-api` branch origin
in each web project. The existing `VT_API_BYPASS_SECRET` is server-only
in those projects; it is no longer required by the now-public API and can be
removed after proxy regression checks. The route forwards the Better Auth
cookie and required request headers to the fixed API origin. Never copy a
bypass secret into a public variable or the driver bundle. The API enforces
its own authentication and authorization for native access.

The fleet app validates public values with T3 Env when its modules load. API
mode is the only application mode and requires a valid `NEXT_PUBLIC_VT_API_BASE_URL`
or its compatibility alias `NEXT_PUBLIC_API_BASE_URL`. Local repositories remain
available to isolated Vitest tests only.
The timeout must be between 1,000 and 120,000 milliseconds. The server-only
fleet proxy validates `VT_API_BASE_URL`; on Vercel, that URL is required.
Copy `apps/fleet-owner/.env.example` to `.env.local` for local connected work.
Do not put the bypass secret in a public
variable.

The vendor app validates its public settings with T3 Env. Connected API mode
requires a valid `NEXT_PUBLIC_VT_API_BASE_URL`; mock mode is allowed
only in isolated tests. The optional default fleet business ID must be a UUID.
The vendor server proxy requires `VT_API_BASE_URL` on Vercel and
validates it as a URL before forwarding requests. Copy
`apps/vendor-web/.env.example` to `.env.local` for local connected development.

## API variables

All variables below are server-side. The API deploy owner enters values for the
single VT release target in the provider; an operator uses a separate trusted environment
for migration and setup commands. `apps/api/src/config.ts` validates the main
runtime fields and conditional requirements at startup. An empty optional
template value does not mean the corresponding feature has been configured.

| Group               | Variables                                                                                   | Purpose and validation                                                                                                                                                                                                                                                                  |
| ------------------- | ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Process             | `NODE_ENV`, `PORT`                                                                          | `production` on hosted runtime; valid listener port, usually provider supplied                                                                                                                                                                                                          |
| Database            | `DATABASE_URL`                                                                              | Owner/system connection used by controlled migration and service operations; valid PostgreSQL URL; restrict access                                                                                                                                                                      |
| Database            | `RUNTIME_DATABASE_URL`                                                                      | Required in production; must authenticate as `prayaan_api`; legacy runtime logins are rejected, using the supported transaction pooler for serverless runtime                                                                                                                           |
| Database target     | `VT_SUPABASE_PROJECT_REF`                                                                   | Required by API startup, migration, runtime-role provisioning, and database tests when their URL points to Supabase; owner, runtime, and Supabase API URLs must match it. The VT release target is `aqziacloliklfqxvtzjj` in the `tester` organization of `akshaytester5280@gmail.com`. |
| Database setup      | `RUNTIME_DB_PASSWORD`, `REPLAY_DATABASE_URL`                                                | Operator-only provisioning password and **disposable** replay database; do not copy a replay URL to a hosted runtime or target live data                                                                                                                                                |
| Auth                | `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`                                                     | Secret at least 32 characters; URL is the fresh HTTPS API origin                                                                                                                                                                                                                        |
| Auth delivery       | `OTP_MODE`, `EMAIL_OTP_MODE`                                                                | Phone console delivery is local-only; email delivery uses `smtp` in every environment                                                                                                                                                                                                   |
| Email identity      | `APP_NAME`, `BRAND_NAME`, `EMAIL_PRODUCT_NAME`                                              | App display name defaults to VT; brand derives from it, with an optional explicit SMTP product-name override; templates configure Prayaan                                                                                                                                               |
| SMTP                | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`                         | All required when `EMAIL_OTP_MODE=smtp`; verify an actual email journey                                                                                                                                                                                                                 |
| Browser origins     | `WEB_ORIGIN`, `WEB_ORIGINS`, `VENDOR_WEB_ORIGIN`, `VENDOR_WEB_ORIGINS`, `FLEET_WEB_ORIGINS` | General CORS origins plus exact per-app origins for scoped auth. Add each production/Preview host to the matching app list; the two web proxies must force their scope header and forward only their matching cookie. See [session contract](../architecture/app-identity-context.md).  |
| Worker              | `CRON_SECRET`, `WORKER_PUBLIC_URL`, `VT_API_BYPASS_SECRET`                                  | Protected schedule secret and HTTPS API origin without a path; the optional bypass is operator-only for protected staging and is stored in Supabase Vault by the Cron setup script                                                                                                      |
| QStash              | `QSTASH_URL`, `QSTASH_TOKEN`, `QSTASH_CURRENT_SIGNING_KEY`, `QSTASH_NEXT_SIGNING_KEY`       | Alternative scheduling path; both signing keys must be present together; token is for trusted setup                                                                                                                                                                                     |
| Driver verification | `DRIVER_ACTIVATION_PEPPER`, `ALLOW_DEMO_KYC`, `VERIFICATION_MODE`                           | Pepper at least 32 characters. Legacy simulation flags confer no Driver/Vehicle approval authority; independent Admin verification is required                                                                                                                                          |
| E-way bill          | `EWAY_BILL_MODE`, `EWAY_GATE_ENABLED`                                                       | Keep demo mode `disabled` for real operations. Keep the party-issued pickup/departure gate `false` until migration, connected checks and seller/Fleet/Driver clients are ready.                                                                                                         |
| Direct bank records | `BANK_DETAILS_ENCRYPTION_KEY`                                                               | Required before configuring real beneficiaries: one stable 64-character hex key on all API instances. Keep server-only and back up securely; changing it without a tested rotation path makes old encrypted account numbers unreadable.                                                 |
| Turnstile           | `TURNSTILE_MODE`, `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`                              | Both keys required in `enforce` mode; verify a challenged auth request                                                                                                                                                                                                                  |
| Private storage     | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `STORAGE_BUCKET`, `FLEET_DOCUMENT_BUCKET`      | Provider URL, server-only role key, private bucket names; verify a controlled upload/read                                                                                                                                                                                               |
| Realtime            | `SUPABASE_JWT_SECRET`, `SUPABASE_PUBLISHABLE_KEY`                                           | Required outside tests alongside `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. Use the VT project's legacy JWT secret while Supabase still accepts it. Verify an authorized private subscription and message delivery.                                                                |
| Push                | `EXPO_PUSH_ENABLED`, `EXPO_ACCESS_TOKEN`                                                    | Enable only with configured push credentials and a delivery smoke test                                                                                                                                                                                                                  |
| WhatsApp            | `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_BUSINESS_ACCOUNT_ID`         | Optional provider integration; keep token server-only and test only if enabled in the selected workflow                                                                                                                                                                                 |
| Routing             | `GEOAPIFY_API_KEY`, `ORS_API_KEY`, `ORS_BASE_URL`, `ORS_GEOCODE_URL`                        | Optional server-side routing and geocoding. Geoapify takes precedence when set; validate local coverage, quota and required attribution before hosted enablement.                                                                                                                       |
| Market data         | `DATA_GOV_IN_API_KEY`, `AGMARKNET_RESOURCE_ID`                                              | Server-only OGD key and variety-wise resource `35985678-0d79-46b4-9ed6-6f13308a1d24`. Working locally for one Wheat/Madhya Pradesh mapping; not set on blocked Vercel `vt-api`. Never use the public sample key or expose the private key in team docs.                                 |
| Observability       | `SENTRY_DSN`, `POSTHOG_PROJECT_KEY`, `POSTHOG_HOST`                                         | Optional error and analytics integrations; verify intended data collection and a test event                                                                                                                                                                                             |
| Rate limiting       | `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`                                        | Optional Redis pair; when unset, the API uses its database-backed auth rate-limit table                                                                                                                                                                                                 |

## Controlled live-mail acceptance

`VT_LIVE_MAIL_ACCEPTANCE=0` is the safe test default. Setting it to `1` permits the controlled document-packet test to send real SMTP mail. Use only approved test recipients and unset it after the test. It is not a runtime delivery mode or a requirement for ordinary email delivery. See the [acceptance record](../testing/milestone-email-epod-acceptance-2026-12-10.md).

## Fresh deployment check

1. Copy the appropriate example locally for development. Keep `.env`,
   `.env.local`, provider files, and secret exports untracked.
2. Run `npm run env:check`; inspect the matrix whenever code introduces a new
   setting. Do not use this command as a substitute for runtime validation.
3. In each fresh `vt-*` preview environment, set only that project's variables.
   Replace local API URLs in every client and align `BETTER_AUTH_URL`,
   `WORKER_PUBLIC_URL`, and `WEB_ORIGIN(S)` with the new HTTPS origins.
4. Build each app, start the API with its production validation, and run the
   app-specific smoke journey in the [deployment guide](../deployment/README.md).
   Check API requests, login/CORS, and any enabled provider feature.
5. Promote only the verified configuration and artifact on the single VT
   target. Record secret owners and rotation locations in the provider,
   without copying values into Git.

## Pooling-specific configuration

`GEOAPIFY_API_KEY` or `ORS_API_KEY` belongs only in the API environment. Missing
road geometry/provider access blocks pilot pricing/matching. The optional
`VT_PLATFORM_TARIFF_JSON` overrides the complete validated tariff; the
[pilot workflow](../domain/pooled-freight.md) documents capacities, paise rates,
minimums and ETA buffer. Never put provider secrets in public client variables.

Geoapify's internal daily guard is 2,900 credits after migration 156; reservations
and actual route-credit settlement are tracked in PostgreSQL. Do not reset usage
or disable the guard to pass a test. Quota/provider failures and credential state
must be checked for the actual environment, not copied from dated audit results.
[Local team setup](../team/environment-handoff.md) uses the verified 11 December r2 archive, consistent ports and 91 current template variables. Creation and verification commands never print passwords; hosted configuration is separate.

## Read-only session budget

Optional API `AUTH_SESSION_RATE_MAX` defaults to 120 session reads per 60 seconds per trusted IP/app; valid range 30–600. Blank uses the default. It changes only `/get-session`, never strict OTP/sign-in limits. Existing environments do not need a new secret or provider. See [scope, retry and rollout](../architecture/session-read-budgets.md). The verified team bundle is 12 December r3.
