# Admin document review

**Admin remediation — 11 December:** [the remediation report](../operations/admin-remediation-2026-12-11.md) supersedes the earlier warning. Migration 177 preserves and disables the five extra grants and enforces the four-email/role invariant. The website now has session-safe recovery, exact uncertain retries, a Review Desk, linked records and bounded operations. Four active roster entries does not imply four enrolled verified identities: normal staff OTP and hosted acceptance remain independent.

The internal Admin app implements the submitted-evidence queue and independent
manual decisions at `/document-reviews` and `/document-reviews/{kind}/{id}`.
The implementation card is [Document Review Queue](https://trello.com/c/loUan0qa).
This adds the client for the existing API; it does not introduce official KYC,
government verification, a new identity provider, a migration or a paid service.

## Operator workflow

1. Sign in through the Admin app as an approved active, verified staff member
   under the four-person policy; see the audit caveat above. Both Admin and Super Admin may review; only Lakshay
   remains Super Admin. Ordinary business ownership grants no platform access.
2. Open **Document Review**. Filter all submissions, Driver KYC or vehicle
   compliance. Pages use `limit=25`, `offset` and the server's `nextOffset`.
   Reviewed evidence stays in this queue while its underlying submitted status
   remains eligible; the latest decision is displayed separately. This is not
   an unreviewed-only inbox and it has no fabricated total count.
3. Open a submission. Check its exact resource and business IDs, submitter,
   upload time, media/size metadata, declared expiry and latest 25 decisions.
   Driver size is the upload limit; vehicle size is the declared object size.
4. Inspect the private evidence. The API supplies a signed link for at most
   five minutes. The browser accepts only the canonical VT Storage origin and
   signed-object path, fetches with credentials omitted, no referrer, no cache
   and redirects rejected, validates MIME and a bounded nonempty blob, and
   displays a temporary object URL. PDFs also require a PDF header. An embedded
   PDF is sandboxed; an explicit private blob link is available when the
   browser does not support that embed. Inspect the file before confirming.
5. Choose **Approve manual review**, **Reject** or **Suspected forgery**.
   Record 1–12 actual checks (one per line, 3–160 characters each), a reason
   (5–1000 characters), and an expiry for a passing decision. Expiry must be a
   real date, at least today in India, and cannot exceed vehicle validity.
   Non-passing decisions send `expiresOn:null`. Explicit confirmation starts
   unchecked and clears when decision/checks/reason/expiry or evidence changes.
6. Save. The new immutable decision and audit event come from the API, then the
   client reloads history. A human passing decision is **not** official
   verification or proof that all required Driver/vehicle evidence is ready.

## Authorization and state safety

`PlatformShell` exposes the verified `/platform/me` identity through a context;
the detail component is keyed by actor, kind and document ID. The existing
same-origin proxy forwards only allowed platform routes and relevant Better Auth
cookies. Every queue/detail/write request is still authorized by the API and
restricted database role/RLS. The frontend does not grant access or receive
owner/service-role credentials.

The client and API reject self-review, an unrecorded submitter and unsubmitted
evidence. The admin who raised suspected forgery cannot independently resolve
it. The same admin can replay an unresolved identical request with its original
key; that is recovery of the same operation, not a new resolving decision.
Another admin must handle a genuinely new resolution. Missing, unsafe, expired
or failed previews disable decisions. Refresh hides previous evidence until a
new authorized response arrives; 401/403 also removes the displayed document.
Aborted/old reads cannot replace a newer page and leaving during preflight
cannot continue into a new decision write.

A fresh decision first compares the authoritative document/history snapshot.
Changed evidence, validity, submission status or latest review requires refresh
and reinspection. This is an extra client guard; the API remains the authority
and serializes/rechecks eligibility when writing. No optimistic review row is
added and no existing decision is edited or removed.

## Idempotency and uncertain outcomes

The client hashes the actor/kind/document scope and exact normalized request
body. Only an opaque UUID and hashes are retained in tab session storage;
checks, reason, document IDs, signed links and images are not persisted there.
Storage must be usable before a decision is sent. The pending record is cleared
only after a confirmed response or a definitive validation/authorization error.
It survives connection loss, uncertain 5xx/409 responses and reload.

An unresolved result locks the in-memory form and offers **Retry same decision**.
Refresh cannot authorize another payload. After reload, re-enter the original
decision/checks/reason/expiry exactly: its hash must match before the original
key can be reused. Exact replay can retain a now-past expiry to recover the
original response; a new passing decision still requires a current expiry and
the API's live validation. The private narrative is deliberately not saved in browser
storage. If it cannot be recovered, a staff operator must inspect authoritative
history and reconcile the original request; clearing storage or generating a new
key is not proof the original write failed. `REQUEST_IN_PROGRESS`,
`REQUEST_RECONCILIATION_REQUIRED`, `IDEMPOTENCY_ACCESS_CHANGED` and `IDEMPOTENCY_MISMATCH` remain unresolved. Keep the original payload/key; reconcile current access and the saved resource before a different decision.
Explicit domain 409 rejections such as missing evidence allow correction.

## Existing product boundaries

The endpoint's `MANUALLY_REVIEWED` label records human observations, never
issuer authenticity. The latest decision (including suspected forgery) and owner-facing reason are now visible only to the entitled document owner/business through the [restricted feedback projection](document-decision-feedback.md); staff checks, reviewer IDs and complete history remain staff-only.
The feature does not approve an e-way bill, issue a government document, move
money or change the fixed staff roster. [Admin entity verification](admin-entity-verification.md) now owns final Driver/Vehicle approval after the individual reviews. Fleet demo approval and Driver timed/skip self-approval are removed; all four retired approval endpoints return 410. Explicit entity approval is required by manual readiness helpers.

Use the existing private buckets/configuration and only `vt-staging` in `tester`
under `akshaytester5280@gmail.com`, project `aqziacloliklfqxvtzjj`. No environment handoff or dependency change is required. Entity verification adds applied migrations 172/173; migration 178 adds the restricted `reviewState` projection and private-preview recovery status. Hosted verification remains
deferred to 13 December 2026. [API and readiness contract](../api/manual-document-review-handoff.md),
[Admin setup](../apps/admin-web/overview.md), and
[verification](../testing/admin-document-reviews-2026-12-11.md) describe the
separate implementation and independent acceptance evidence.
