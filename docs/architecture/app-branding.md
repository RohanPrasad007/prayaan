# Configured product name and app compatibility

**12 December superseding cleanup:** [project identifier cleanup](../operations/project-identifier-cleanup-2026-12-12.md) removes retired-name compatibility and normalizes historical source under exact checksum lineage. Local private Storage now uses the verified canonical bucket. Earlier compatibility descriptions below are dated history; they do not establish current aliases, deployed resource names or a completed hosted/native cutover.

[Android identity migration and rollback](../operations/android-identity-migration.md) now defines the current package/EAS/storage/QR boundaries, safe old-outbox reconciliation and a read-only installed-version collector. Storage migration/logout races and credential-copy failure paths are covered by controlled tests. Independent installed-build, deep-link and FCM acceptance remains with Rohan; no physical-device cutover is claimed.

Implemented11 December2026 for [app/env naming](https://trello.com/c/K0ZN0oN4).
The repository/workspace and service identities stay VT; the configured product
display name is Prayaan. When names are absent, code uses VT / VT Driver.

| Application  | Display configuration                                                                                                      |
| ------------ | -------------------------------------------------------------------------------------------------------------------------- |
| API          | `APP_NAME`; optional `BRAND_NAME` defaults to it; `EMAIL_PRODUCT_NAME` explicitly overrides the derived SMTP display brand |
| Admin        | `NEXT_PUBLIC_APP_NAME`, default VT                                                                                         |
| Vendor/Fleet | `NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_BRAND_SHORT_NAME`, default VT                                                         |
| Driver       | `EXPO_PUBLIC_APP_NAME`, default VT Driver; `EXPO_PUBLIC_BRAND_NAME`, default VT                                            |

Templates, local files and EAS test profile configure Prayaan / Prayaan Driver.
Next public values are compiled into browser bundles, so a server restart alone
cannot rename an existing web bundle. Expo dynamic app config applies the same
name to native display/permission prompts. Metadata, Admin access copy, web/native
operational UI, API-auth/email, milestone/push text and private delivery-document
headings use the configured product name. React/React Email escape markup;
Turnstile HTML and script independently escape configured text. Internal header,
session cookie, document-kind, reference and package-workspace protocols are not
display names. Existing bank instruction reference prefixes remain unchanged.

Deprecated `VT_*` API origin/bypass environment aliases are removed from
clients and template exceptions. Use `VT_API_BASE_URL`, `VT_API_BYPASS_SECRET`,
`NEXT_PUBLIC_VT_API_BASE_URL` or `EXPO_PUBLIC_VT_API_BASE_URL` as applicable.
The encrypted handoff generator retains each app's configured public brand.
Hosted settings/rebuilds remain pending the13 December Vercel account recovery;
do not claim a hosted rename from local builds.

## Stored values and QR compatibility

New app-local keys use `prayaan_*`, `@prayaan:v1:`, `@prayaan:active_driver_id`
and secure `prayaan.auth_cookie` / `prayaan.auth_token`. Compatible readers prefer
current keys; otherwise copy old values and retire the old key only after a
successful write. Removal clears both namespaces so an old credential/context
cannot reappear on logout. Native secrets remain in SecureStore. Scoped Vendor
cart values and uncertain payment keys retain their original payload and operation
key; the rename does not authorize a cached actor, mutate queued payloads or
reissue an uncertain transaction. Server identity/capability/replay guards remain.
The SQLite outbox file and existing `vt:*` partitions/protocols stay stable.

New QR SVGs contain `prayaan:consignment:<id>`. Driver accepts `prayaan`, `vt`
and `vt` prefixes during rollout. Existing old QR scans remain valid.
PostHog events now use `prayaan_`; historical events remain under their original
names, so reports spanning rollout must include both. New phone-only synthetic
emails use `@phone.prayaan.invalid`; existing person rows are not rewritten.

## Native release gate

The scheme is `prayaan` and new native package/bundle ID is
`com.prayaan.drivers`; EAS owner/project linkage is unchanged. Maestro and iOS
simulator launch checks target the new package. This requires a new native build.
It is not an OTA rename of an installed `com.vt.drivers` app.

Android app IDs have separate sandboxes: key migration works only where the old
data is accessible in the same installation/storage container. It cannot import
another package's private SQLite/AsyncStorage/SecureStore. Before switching
packages, sync and verify pending work in the old installed app using its original
Driver/keys. Do not uninstall it with unconfirmed mutations or sign into the new
app first and invalidate the old bound session. Install/sign in to the new build
after reconciliation, then test push/location/deep links. FCM credentials for
`com.vt.drivers` do not establish push delivery for the new Android ID;
new package credentials and actual-device proof remain a release prerequisite.

Database roles/ledger, applied SQL checksums, Storage bucket, Realtime claims/
policies and cron/Vault identifiers are deliberately separate on
[the coordinated infra card](https://trello.com/c/1R2jkEPV). Redis rate-limit keys
stay stable to avoid resetting protection during a cosmetic release.
See [verification](../testing/app-branding-2026-12-11.md).

## Email product contract (12 December)

All active SMTP paths resolve `EMAIL_PRODUCT_NAME > BRAND_NAME > APP_NAME > VT`.
Vendor, Fleet, Driver and Admin sign-in use `sendEmailOtp`; action confirmations
use the same sender with a separate purpose. `milestone-email.ts` uses that same
resolved product for order confirmation, loading, transit, delivered and e-POD
subjects and plain text. OTP HTML preview and heading use it too; React Email
escapes markup. Milestone mail remains plain text.

Absent, empty or space-only names are unset; surrounding spaces are trimmed.
Every name is limited to 80 characters after trimming. ASCII control characters,
including CR, LF and tab, are rejected **before** trimming, even in a shadowed
setting. VT is the final code fallback, not the currently configured display name.

`SMTP_FROM` remains a validated bare mailbox. The transport uses structured
`{ name: resolvedProduct, address: SMTP_FROM }` so punctuation/Unicode display
names are encoded by Nodemailer. No mailbox, domain, authentication or DNS policy
is changed. Stable milestone Message-IDs still derive their domain from the bare
mailbox. Existing inbox messages are historical and are not rewritten.

Frontend `NEXT_PUBLIC_APP_NAME` does not configure API or worker processes.
Local API `.env` and the r2 encrypted handoff use `APP_NAME=Prayaan` with the two
optional overrides blank; examples follow this arrangement. Run
`npm run email:brand:check` to check actual local API/frontend names without
printing values. Process-inherited values take precedence. A mismatch without
an explicit BRAND_NAME/EMAIL_PRODUCT_NAME override fails; an explicit override
is permitted. Handoff creation and verification enforce the same policy.
Restart API and worker after backend env changes; rebuild Next apps after public
build-time changes. Hosted API/worker configuration must be checked independently.

[Verification, controlled SMTP command and independent QA](../testing/email-branding-2026-12-12.md)
distinguish code/template transport proof from authenticated app and hosted acceptance.
