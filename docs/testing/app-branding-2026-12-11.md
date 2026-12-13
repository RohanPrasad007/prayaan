# Product-name rollout verification —11 December2026

**Subsequent disposition — 11 December:** Lakshay explicitly approved closure of the implemented cards; the original implementation was moved to Done. Independent Rohan QA remains open unless separately evidenced. This does not change the recorded test results or establish hosted/device acceptance. See [current status](../status.md).

Scope: [configured naming and compatibility](../architecture/app-branding.md).
Original [implementation card](https://trello.com/c/K0ZN0oN4) remains In Progress
until Lakshay approves Done; independent Rohan QA is recorded separately.

## Local checks

All seven workspace typechecks pass. The expanded API suite passes355 tests /64 files with VT explicitly configured; additional brand/Turnstile/email tests
exercise the Prayaan SMTP name, absent/empty defaults and header/script injection
handling. The final expanded unit results are attached to the PR.

Vendor507 tests /84 files, Fleet463 tests /72 files and Driver328 tests /53 suites pass, including the final added env cases. Driver coverage includes native name,
scheme, package and permission prompts, unchanged EAS project, old AsyncStorage
queue/device/partition transfer, persistence failure retention, SecureStore
migration and logout deletion of both namespaces. Vendor tests preserve an
uncertain payment's original idempotency key and prefer current actor data.

Production Chromium with Prayaan configured passes40 web tests,32 Admin tests
and the separate27-case Vendor workflow/identity suite. HTTP is controlled or
intercepted; this is not actual SMTP or cross-host cookie acceptance. Web builds
and Driver export, lint, env-template/docs checks and secret scanning are recorded
with the final PR. Driver lint retains its existing warning backlog; no error is
treated as a pass. No migration, bucket, Realtime claim or external service
identity is changed by this card.

## Rohan acceptance

Run matching merged revisions. Check Prayaan metadata, sign-in/Header/footer,
Admin denied/staff views, buyer/seller/Fleet flows, Driver labels and actual
received OTP/milestone emails. Temporarily clear name fields in isolated local
configuration and rebuild to confirm VT / VT Driver fallback; restore Prayaan.
Verify pending payment retries retain the same key and cached identity cannot
authorize another account after migration/logout.

Check actual new Android build `com.prayaan.drivers`, old/new QR formats, push,
location permission text and deep links. First reconcile pending mutations in
the old app; never uninstall a package containing unconfirmed work. The new
package cannot read the old sandbox; unit migration evidence is not cross-package
data migration. Require matching new FCM configuration/device push evidence.
Hosted configuration/rebuild verification is deferred13 December2026 because
Vercel's account is blocked. New APK, FCM and hosted evidence remain outstanding.
