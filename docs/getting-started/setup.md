# Local setup

## Prerequisites

- Node.js 26, matching `.nvmrc`
- npm 11.17.0, matching the root `packageManager`
- Git
- PostgreSQL 17 with the extensions and roles expected by the migrations, or a
  disposable Supabase project/local stack for API database work
- Android Studio/emulator or an attached Android device and a matching Driver
  development build for the native journey; Expo Go is an explicit alternate smoke target

## Install

```sh
git clone <repository-url> vt
cd vt
npm ci
```

The root lockfile is authoritative. Do not install independently inside an app
or introduce another package manager lockfile.

## Configure

Copy only the templates needed by the applications you run:

```sh
cp apps/api/.env.example apps/api/.env
cp apps/vendor-web/.env.example apps/vendor-web/.env.local
cp apps/fleet-owner/.env.example apps/fleet-owner/.env.local
cp apps/driver/.env.example apps/driver/.env.local
cp apps/admin-web/.env.example apps/admin-web/.env.local
```

Replace placeholders locally and never commit secrets. See the complete
[environment guide](environment.md).

## Start applications

```sh
npm run dev:api
npm run dev:vendor
npm run dev --workspace=@vt/fleet-owner -- --port 3001
npm run dev:admin
adb reverse tcp:4000 tcp:4000
npm run dev:driver
```

Run each long-lived process in its own terminal. API is normally port 4000,
Vendor 3000, Fleet 3001 with the explicit argument above, and Admin 3003.
`dev:fleet` alone otherwise defaults to Next's port 3000 and can collide with
Vendor. Keep origins/proxies consistent with the actual ports.

`dev:driver` starts Metro with `--dev-client --android --localhost` and opens an
installed development APK. A browser loading page is not native acceptance.
Install a matching native build first; after adding native modules, a Metro
reload cannot update the APK. For the local API, repeat `adb reverse` after
reconnection. A physical phone may instead need a reachable LAN/HTTPS API origin.
Use `npm run start --workspace=@vt/driver` only when explicitly choosing Expo Go.
See the [Driver guide](../apps/driver/development-reference.md).

## Prepare the database

Against a fresh disposable database:

```sh
npm run migrate -- apply
npm run --workspace=@vt/api set-runtime-password
```

Set `RUNTIME_DB_PASSWORD` before provisioning and then configure the resulting
restricted `RUNTIME_DATABASE_URL`. Never run a migration command against an
unknown or production database while following local setup.

## Verify the checkout

```sh
npm ls --workspaces --depth=0
npm run typecheck
npm test
npm run openapi:check
npm run build
```

Database-backed API tests require the isolated database setup described in
[testing](../testing/README.md).

## Run the pooling demonstration

Use [the account-to-delivery guide](../testing/pooling-account-to-delivery.md)
for six synthetic actors, four gates, packing, pricing, moving GPS, later pickup
and independent receipts. For the current API, check migrations through
`20261210016400`; do not
reset existing data. Provider keys stay in the API environment. A worker is a
separate process locally (`npm run worker`); starting the API alone does not
establish notification/email delivery. Do not run a second scheduler or replay
unrelated shared-target jobs to prepare a demo.

## Driver app language

Choose App language on the sign-in screen, Profile or work queue. English/Hindi cover the full app; names, addresses, records, phone numbers and product branding stay as entered. The preference is public device UI state and does not change the signed-in Driver. No extra env/provider setup or native dependency is needed. [Developer rules and safe copy boundaries](../architecture/driver-app-localization.md) and [device QA](../testing/driver-app-localization-2026-12-12.md) describe current verification limits.

## Explicit listing packing corrections

A library revision stays separate from its listing binding. Review linked/current versions and dimensions, choose **Use version N for this listing**, then **Save listing packing** with the expected listing revision. New/revised links require current active profiles; valid unchanged historical links may remain pinned. Accepted commercial units and booked snapshots are never rewritten. Offer acceptance and checkout preflight reject oversized physical loads before route calls, with version-bound metrics and seller recovery.

For a controlled example use KG, 50 KG/pack, 80 × 50 × 25 cm, 51 kg gross/pack: 1000 KG reserves 20 packages, 2 m³ and 1020 kg gross allowance. KG and BAG are distinct; changed trade terms need participant consent. See [current contract, tests and remaining acceptance](../testing/packing-version-correction-2026-12-12.md).
