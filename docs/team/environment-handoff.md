# Run VT locally with the team environment handoff

**12 December superseding cleanup:** [project identifier cleanup](../operations/project-identifier-cleanup-2026-12-12.md) removes retired-name compatibility and normalizes historical source under exact checksum lineage. Local private Storage now uses the verified canonical bucket. Earlier compatibility descriptions below are dated history; they do not establish current aliases, deployed resource names or a completed hosted/native cutover.

Lakshay prepares the private configuration. Rohan tests the matching build. This
guide covers API, Vendor, Fleet, Admin and Android against the shared VT database.
App display names come from env and currently use Prayaan / Prayaan Driver.

## Get the current archive

Current verified bundle: `project-VT/output/vt-full-local-env-handoff-2026-12-12-r3.zip`,
beside the `vt` repository. It supersedes the 12 December r2 and earlier bundles. Optional AUTH_SESSION_RATE_MAX=120 adds the bounded read-only session budget; OTP/sign-in limits are unchanged. The API now uses APP_NAME=Prayaan with optional BRAND_NAME/EMAIL_PRODUCT_NAME blank so email branding derives consistently. SMTP credentials and sender mailbox are unchanged. Local API Storage now uses the hash-verified canonical private bucket. Seven AES-256-encrypted files cover **92 current template variables**:
five env files, `README.md` and `VARIABLES.md`.

Ask Lakshay for the archive through the approved private team channel and its
password separately. The bundle contains backend database, SMTP, Storage and
bank-record credentials. Keep it out of Git, Trello, PR attachments, screenshots
and public folders. Optional empty provider values are not activated integrations.

Use an AES-256 ZIP-compatible extractor. Extract into the `vt` repository root,
preserving `apps/...` folders. This replaces existing private env files; preserve
your local changes securely first. Do not copy templates over the extracted files.
Restart all running apps after an env change.

| App    | Supplied file                 | Local address / API wiring                                                            |
| ------ | ----------------------------- | ------------------------------------------------------------------------------------- |
| API    | `apps/api/.env`               | `http://localhost:4000`                                                               |
| Vendor | `apps/vendor-web/.env.local`  | Browser `http://localhost:3000`; own proxy to API 4000                                |
| Fleet  | `apps/fleet-owner/.env.local` | Browser `http://localhost:3001`; both public bases use that origin; proxy to API 4000 |
| Admin  | `apps/admin-web/.env.local`   | Browser `http://localhost:3003`; server proxy to API 4000                             |
| Driver | `apps/driver/.env.local`      | Emulator API `http://10.0.2.2:4000`                                                   |

The archive configures local processes. It does not update Vercel secrets, EAS
profiles or a teammate's already running server. Hosted activation remains behind
the [13 December release gate](https://trello.com/c/9h7BYM2W).

## Start the local stack

Use Node/npm versions from `.nvmrc` and the root `packageManager`. From `vt`:

```powershell
npm ci
npm run env:check
npm run runtime:check --workspace=@vt/api
```

Readiness must pass as restricted `prayaan_api`. Start each command in its own terminal:

```powershell
npm run dev:api
npm run dev:vendor
npm run dev --workspace=@vt/fleet-owner -- --port 3001
npm run dev:admin
```

Open the three browser addresses above. API health is `http://localhost:4000/health`.
The explicit Fleet port prevents a collision with Vendor. If you change a port,
update that app's public origin, API scoped origin and proxy settings together,
then restart.

Email sign-in uses SMTP. Use your real account; no seeded password or console OTP
is supplied. Admin still requires a verified identity in the approved four-member
roster; [authorization](../apps/admin-web/overview.md) is enforced by the API.
Anonymous protected requests should return JSON 401, not a hosted Vercel page,
proxy 503 or document-function permission error.

## Android

Install the matching development APK supplied by Lakshay, start the emulator, then:

```powershell
npm run dev:driver
```

This archive uses emulator gateway `10.0.2.2` for the API. A physical phone cannot
use that gateway. Set `EXPO_PUBLIC_VT_API_BASE_URL` to your computer's reachable
LAN API origin, or connect via USB, run `adb reverse tcp:4000 tcp:4000` and set it
to `http://localhost:4000`. Restart Metro after changing public env.
`npm run start:dev-client --workspace=@vt/driver` serves a development APK over Wi-Fi.
`npm run start --workspace=@vt/driver` is the explicit Expo Go alternative; it does
not establish native development-build or remote-push acceptance.

The `development` / `vt-test` EAS profiles currently choose a hosted origin at
build time, separately from this local handoff. New native modules/package changes
need a new APK; Metro cannot replace installed native code. The legacy KYC flag is
false in this bundle and cannot grant self-approval.
See [device setup](../operations/driver-device-testing.md).

## One shared database; no setup writes

The only approved target is **vt-staging**, organization **tester**, account
**akshaytester5280@gmail.com**, project **aqziacloliklfqxvtzjj**. Local apps use
this shared database and Storage; this is not an isolated sandbox.

`DATABASE_URL` is the owner session/direct connection. Keep it separate from
`RUNTIME_DATABASE_URL`, which uses restricted `prayaan_api` on the transaction
pooler. Never put owner credentials into runtime or frontend settings.
See the [runtime runbook](../operations/shared-runtime-cutover.md).

Starting apps needs no seed, migration, password reset, worker tick or scheduler
setup. Those commands can change shared data or deliver queued work. Preserve the
current private bucket until the [writer cutover](../operations/prayaan-infra-cutover.md).
Keep the bank-record encryption key stable; changing it can make existing records
unreadable. Optional payment/e-way/provider fields are not proof of live integration.

## Lakshay: create and verify a handoff

Use Python with pinned `pyzipper` and the installed Node dependencies. Creation
and password access use Windows current-user DPAPI. From `vt`:

```powershell
python -m pip install -r scripts/requirements-env-handoff.txt
npm run env:handoff:test
npm run env:handoff:create
```

The builder checks current key coverage, actual database targets/roles/ports,
local origins, required SMTP/bank settings and the API config schema. It writes
the encrypted ZIP directly, without plaintext staging. Existing files are preserved;
repeat builds get `-r2`, `-r3`, etc., dated in India time. Output contains only
archive path, hash and count. The password is protected in the adjacent
`.zip.password.dpapi` file and is not printed.

Verify without extracting:

```powershell
npm run env:handoff:verify -- ../output/vt-full-local-env-handoff-2026-12-12-r3.zip --check-current --check-runtime
```

This authenticates every member, rejects plaintext/unexpected/duplicate members,
checks keys/inventory, compares current local values, parses the API schema, and
checks owner/runtime connections read-only. It reports counts and SHA-256, with
no OTP emails or operational worker ticks. `--check-current` is for the preparer's
machine; the recipient must still extract and restart. Omit that flag only when
intentionally checking an earlier bundle against its own settings and current templates.

Only its creating Windows user can unlock the DPAPI file. It is not a portable
password for Rohan. To retrieve the password for the separate approved private channel:

```powershell
npm run env:handoff:verify -- ../output/vt-full-local-env-handoff-2026-12-12-r3.zip --copy-password
```

This explicitly copies it to the local clipboard without printing it. Keep
clipboard/history private. No archive or password has been sent automatically.
After future env changes, build another revision, verify it and update the current
reference here. A matching date alone does not make an older bundle current.

## If something fails

Send Lakshay the app, revision, command, variable **name** and redacted error.
Do not send values, connection URLs, cookies, OTPs or signed document links.

- `RUNTIME_NOT_READY`: run readiness, correct role/migrations and restart.
- Vercel page from a local app: its proxy still targets hosted API; use the local
  archive settings and restart.
- Wrong business/denied account: choose the authorized app session/business; do
  not grant yourself Admin or change membership to silence the error.
- Android network error: check emulator gateway or USB/LAN routing. Phone
  localhost points to the phone unless `adb reverse` is active.
- Unreadable ZIP: use an AES-256-compatible extractor and matching revision password;
  ask Lakshay to verify it without pasting secrets into the error report.

See the [full variable matrix](../getting-started/environment.md) and
[verification evidence](../testing/environment-handoff-2026-12-11.md). Real-account,
SMTP delivery and physical-device acceptance remain separate from config validation.

## Check email branding before startup

Run `npm run email:brand:check`; no values or credentials are printed. Frontend
public names do not set the backend name. The API/worker resolve
`EMAIL_PRODUCT_NAME > BRAND_NAME > APP_NAME > VT`; the current private bundle
sets APP_NAME to Prayaan with blank overrides. Explicit overrides are allowed;
unintended app/frontend mismatches are rejected during handoff validation.
Check inherited shell variables and restart API **and** worker after edits.
[Email branding verification](../testing/email-branding-2026-12-12.md) records the
fresh controlled self-inbox evidence and remaining hosted/app QA. Do not run
`email:delivery:check` as part of ordinary startup: it sends three messages to
the configured SMTP mailbox and requires Gmail IMAP access.
