# Hackathon judge access on existing VT staging

The project owner chose the existing `vt-staging` database
(`aqziacloliklfqxvtzjj`) and explicitly authorised judge Admin to view and manage
**all staging records**. Do not create another database. This is shared staging,
and judge Admin has the same normal ADMIN authority over staging records.

## Judge accounts and starting data

| App    | Account  | Starting point                                                                   |
| ------ | -------- | -------------------------------------------------------------------------------- |
| Vendor | Buyer A  | Ahmedabad delivery gate                                                          |
| Vendor | Buyer B  | Vadodara delivery gate                                                           |
| Vendor | Seller A | Bhiwandi Rice, 10,000 KG available                                               |
| Vendor | Seller B | Sachin Fish Feed, 10,000 KG available                                            |
| Fleet  | Fleet    | One synthetic 19-tonne, 58 m³ closed-container truck; 12 m usable length         |
| Driver | Driver   | Enrolled/on duty, prepared through normal review APIs                            |
| Admin  | Admin    | Normal ADMIN access to all staging records; no SUPER_ADMIN/staff-grant authority |

Use Judge-labelled businesses/listings for the test journey. Demo emails use
`.invalid`; phone numbers use the fictional `+1 202 555 01xx` range. Do not call
them. Document images are visibly marked synthetic, with no claim of official
identity or roadworthiness verification.

Both listings use **KG**, **50 KG/pack**, **800 × 500 × 250 mm** and **51,000 g
gross/pack**. Booking 1,000 KG reserves 20 packs, 1,020 KG and 2 m³. Existing
accounts, memberships, bookings and packing versions are preserved by the seed.
Running it again does not reset activity or extend the installation expiry.

Enter one of the seven designated emails into the existing Login email field
and press Continue. The server creates a real scoped Better Auth session without
a login OTP. Other emails keep their ordinary OTP flow. There is no separate
judge page, account chooser, password or universal OTP. The designated emails are:

- buyer-a@judge.prayaan.invalid
- buyer-b@judge.prayaan.invalid
- seller-a@judge.prayaan.invalid
- seller-b@judge.prayaan.invalid
- fleet@judge.prayaan.invalid
- driver@judge.prayaan.invalid
- admin@judge.prayaan.invalid

Judge sessions last at most four hours and expire with the installation. Ordinary
sessions keep their normal refresh behavior. Normal OTP login, pickup/delivery
PINs, evidence, road routing, capacity checks and financial records retain their
existing behavior. Admin actions retain the normal audit trail.

## Operator setup

1. Use the existing staging owner/runtime connections and Storage configuration.
   Keep existing Better Auth secrets, SMTP, integration configuration and runtime
   role. Confirm the API, owner/runtime connections and Supabase URL all identify
   `aqziacloliklfqxvtzjj`; do not substitute an unrelated project.
2. Apply the reviewed judge migration with the repository migration runner from
   a **clean checkout**. The untracked local packing migration is not part of
   this change and must not be applied. Check migration status/checksums first.
3. For operator commands, set the following privately. The installation UUID must
   match the API configuration. Owner connections use direct/session pooling on
   5432; hosted runtime may use transaction pooling on 6543.

```dotenv
JUDGE_DEMO_DATABASE_URL=<existing-vt-staging-owner-URL>
JUDGE_DEMO_PROJECT_REF=aqziacloliklfqxvtzjj
JUDGE_DEMO_INSTALLATION_ID=<new-UUID>
JUDGE_DEMO_DATABASE_MODE=SHARED_STAGING
JUDGE_DEMO_ALLOW_STAGING_ADMIN=true
```

4. Run `npm run seed:judge -w @vt/api` for a preflight, then
   `npm run seed:judge -w @vt/api -- --apply`. Save the non-secret manifest of
   account/business/listing IDs. The command permits existing data only in the
   explicitly selected shared mode with the Admin-access confirmation. It inserts
   its own deterministic IDs and refuses a different installation or conflicting
   IDs; it does not reuse existing users. Initial expiry is seven days.
5. Enable `JUDGE_DEMO_ENABLED=true` and the same installation UUID in the intended
   API environment. Do **not** disable SMTP or change normal login secrets.
6. Run `npm run prepare:judge -w @vt/api -- --apply`. This starts a temporary
   loopback API and uses normal role sessions to configure the judge Fleet's
   operating bases/corridors, upload labelled synthetic evidence, and approve
   the judge Driver/truck through normal document-review APIs. It operates on
   IDs belonging to this installation. Run before handing accounts to judges:
   Driver sign-in binds a new session. Unmet prerequisites remain real blockers.
7. Deploy/rebuild the reviewed branch and verify the existing Login pages before
   sharing them. Only the API needs the judge enable/installation configuration;
   clients recognize the fixed demo emails and the server authorizes them.

The default isolated mode remains available for disposable tests; it still
refuses ordinary users/businesses. Shared remote seeding is restricted to the
explicitly authorised VT staging project. Judge metadata stays owner-only, with
RLS and no browser/Data API grants.

## Hosted and localhost entry points

Use the existing Login screen in Vendor, Fleet, Admin and Driver. Enter the
matching demo email and press Continue. No `/judge` page is used. A successful
API sign-in must be followed by the normal authoritative app-context resolution;
Vendor must show its seeded business and load catalogue records, rather than
remaining an unregistered merchant with a missing session.

Use the existing same-origin proxies: each frontend's
`NEXT_PUBLIC_VT_API_BASE_URL` should be its own origin without an `/api` suffix;
server-only `VT_API_BASE_URL` points to the selected API deployment. Configure
the exact frontend origins in that API's existing origin allowlists.

Build/export Driver with `EXPO_PUBLIC_VT_API_BASE_URL` pointing to the selected
hosted API. Hosted Driver web also needs its origin in `WEB_ORIGINS` and
`DRIVER_WEB_ORIGINS`. Native login uses normal credential storage, session
binding and authoritative restoration.

For localhost, use the existing staging database/Storage credentials in the local
API, `BETTER_AUTH_URL=http://localhost:4000`, Fleet origin
`http://localhost:3001`, Vendor origin `http://localhost:3000`, and Admin origin
`http://localhost:3003` in `WEB_ORIGINS`. Keep existing OTP settings and enable
the API judge flag/installation UUID. Use each frontend's localhost origin as
its public API base so its proxy handles cookies. Android Emulator reaches the
local API at `http://10.0.2.2:4000`; physical devices use the reachable computer
address. Changed public environment variables require a rebuild/restart.

## Judge walkthrough

1. Vendor Login → `buyer-a@judge.prayaan.invalid`. Catalogue → Judge Rice → **1,000 KG**. Checkout
   with the saved Ahmedabad gate and explicitly confirm the demo advance method.
   Seller A reviews the packing and confirms cargo readiness.
2. Fleet Login → `fleet@judge.prayaan.invalid`. Open the new request, review truck fit/schedule/road
   route and assign Judge Driver. Keep the normal physical-fit confirmation.
3. Driver Login → `driver@judge.prayaan.invalid`. Acknowledge assignment, upload a fresh accurate GPS fix,
   and follow arrival, inspection, Seller PIN, quantities/photos and Complete
   pickup. Use a controlled emulator location when testing simulated travel.
4. Buyer B books **1,000 KG** of Judge Fish Feed to its Vadodara gate. Seller B
   confirms readiness and Buyer accepts current freight. Fleet adds it to the
   travelling truck only after route/capacity/window checks pass.
5. Collect Seller B's load with that Seller's PIN. Synthetic test quantities are
   1,000 **KG**, 1,020 KG measured cargo weight and 20 packages per consignment.
   Complete each pickup after saving its own measurements/evidence.
6. Deliver Buyer B at Vadodara, then Buyer A at Ahmedabad. Save quantities/photos
   for each delivery, obtain its matching Buyer's handover PIN and verify it in
   Driver. Another delivery's PIN must fail. Check trip completion and release
   of the Driver/truck for another assignment.
7. Admin Login → `admin@judge.prayaan.invalid`. Review staging records and normal audit history.
   This account can manage existing records as authorised by the owner. Staff
   grant/SUPER_ADMIN operations remain unavailable to an ordinary ADMIN.

Use separate browser profiles for Buyer A/B and Seller A/B if keeping all sessions
open. Judges share these seven accounts, stock and trip state; coordinate the
sequential corridor test.

## Verification and teardown

The dedicated `judge-demo` Vitest project runs on disposable loopback
`prayaan_judge_*_test` data, including ordinary accounts alongside judge data.
It verifies scoped cookies/bearer sessions, private contacts, preserved ordinary
records/session renewal, explicit shared Admin access and expiry/disable guards.
The suite also exercises all seven real app contexts, ordinary email OTP login,
Driver/vehicle document submission and independent Admin approval through the
same preparation workflow used by the CLI, preparation reruns, seeded checkout
and idempotent retry, saved booking gates, cross-Buyer isolation and sign-out.
Production authentication rate limits are unchanged; each test resets only its
disposable database's rate-limit records.
Backend CI creates a fresh judge test database and replays all tracked migrations
on its own PostgreSQL service. It runs separately from ordinary integration
tests because infrastructure migrations create cluster-wide roles.
Run the web/native login tests, i18n parity, affected typechecks/lint and the
hosted/device walkthrough before calling the setup ready for judges.

After judging, set `JUDGE_DEMO_ENABLED=false` in the relevant API environments.
The staging owner can also immediately deactivate the installation:

```sql
update app.judge_demo_environment set active=false where singleton;
```

Existing non-judge accounts continue normally. Preserve judge audit/transaction
history; do not delete the shared database or clear staging tables.

## Provisioning status — 16 December 2026

The corrected email-entry flow passed 115 focused tests: 13 real judge
HTTP/database tests, 18 Vendor form/helper tests, 31 Fleet auth regressions,
39 Driver form/auth regressions and 14 API configuration/seed/rate-limit units.
These cover direct email entry, ordinary OTP, failed demo login, duplicate
submits, cookie-only business/catalogue access and all seven role contexts.
Earlier broader validation passed 873 tests. Vendor, Fleet, Admin and Driver typechecks passed, along
with Vendor/Driver lint and operator-script typechecking. API source typechecking
passed with the unrelated untracked `auto-consignment-packing.ts` excluded; that
local file has a pre-existing field-name error and is not part of this PR.

Storage uploads and road-provider
responses were controlled test boundaries; authentication, HTTP handlers, RLS,
order creation and document review used the real code. Docker/PostGIS was not
available locally, so the disposable local schema used a point-only geography
fixture which rejects distance matching. This is not evidence of a successful
PostGIS migration replay, live provider integration, pooled dispatch, or a
hosted/device walkthrough. Those checks remain required before judging.

## Live localhost provisioning — completed 16 December 2026

The branch was synchronized with merged fresh-hosting changes in main. Its
corrected role-aware feedback migration matches staging's existing checksum
(including the supported CRLF variant). The normal migration runner verified
all prior history and applied only `20261215185215_judge_demo.sql`. No historical
checksum was rewritten and no applied feedback SQL was replayed.

The existing staging database now contains one active shared judge installation,
seven accounts, five businesses, four confirmed gates, two correctly packed KG
listings, a Driver and truck. Normal preparation APIs created Fleet operating
bases/two corridors, uploaded visibly synthetic documents, and independently
reviewed/approved Driver KYC and vehicle verification. All these records belong
to the judge installation. Existing non-judge business records were preserved.

- Installation: `157f156d-5079-4227-9fbf-d58217900854`.
- Expires: **23 December 2026 at 11:09 am IST** (05:39 UTC).
- Local API: judge flag/installation configured in the ignored `apps/api/.env`;
  existing watcher restarted and `/health` returned 200.
- Vendor: <http://localhost:3000/login>; Buyer A/B and Seller A/B each returned
  HTTP 200 from the actual same-origin login proxy and READY app context.
- Fleet: <http://localhost:3001/login>; actual proxy login/context both 200/READY.
- Admin: <http://localhost:3003/login>; actual proxy login/me both 200/ADMIN.
- Driver: direct login, session binding, READY context and dashboard all 200;
  KYC APPROVED with `manualReviewReady=true`. The emulator was offline during
  this check, so this is API verification, not a fresh on-device UI walkthrough.
- A cookie-only Vendor session loaded both seeded catalogue listings. Real
  checkout freight preview for 1,000 KG returned 200 with Geoapify road geometry,
  20 packages, 1,020 KG capacity allowance and 2 m³. This preview created no order
  and reserved no stock or vehicle.

Seller A listing: `49cb88e9-a551-4020-9f31-f19891737e32`.
Seller B listing: `87d8d55c-5820-47cd-a09f-43b75564efbc`.
Driver: `62507b12-77a8-4297-b7c1-b27d30707472`.
Vehicle: `7001ab9b-dbc8-4f76-a8b8-b128c4d6c08a`.

## Hosted verification — 16 December 2026

The BEFALL API has the judge flag and installation ID configured for the existing
shared staging installation. It expires on 23 December 2026 at 05:39:12 UTC
(11:09:12 IST). Each session is bounded by four hours and the installation expiry.
Anyone with a designated email can enter that account without a login OTP.
The temporary Admin can manage shared staging records. Keep these identifiers
out of the general workspace directory. Ordinary sign-ins still use email OTP.

Use [Vendor](https://prayaan-vendor.vercel.app/login) for the four trading accounts,
[Fleet](https://prayaan-fleet.vercel.app/login) for the operator,
[Driver](https://prayaan-driver.vercel.app/driver.html) for the Android build,
and [Admin](https://prayaan-admin.vercel.app/login) for the temporary reviewer.

The hosted web proxies returned valid sessions for all six web identities.
The four trading accounts and Fleet reached READY. Admin returned ADMIN.
Driver bearer sign-in, session binding, context and dashboard passed against
the hosted API. All test sessions were signed out and checked for invalidation.
This does not certify an installed-device journey or a complete shipment.
After judging, disable the flag, redeploy the API and follow the teardown above.
