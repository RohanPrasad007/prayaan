# Admin document-review verification — 11 December 2026

Implementation card: [Admin Document Review](https://trello.com/c/loUan0qa).
Scope: the existing manual-review API's internal Next.js queue/detail client.
[Workflow and recovery](../architecture/admin-document-reviews.md) and
[API/readiness handoff](../api/manual-document-review-handoff.md) are maintained
in the same change. No new dependency, environment variable, migration, roster
member or official-verification claim is introduced.

## Checked boundaries

- Admin navigation includes Document Review for both fixed staff roles and
  highlights detail routes. Nonstaff cannot mount document reads. Audit/Staff
  stay Super Admin-only; the existing seven Admin regression journeys remain.
- Kind-filtered queue uses real server pagination, resets offset on filter
  change, and handles empty, loading, refresh and failure without showing old
  rows as the newly selected page. Reviewed evidence is not silently removed.
- Exact kind/UUID detail validates the response resource, shows metadata and
  newest 25 immutable decisions, and never labels manual inspection official.
- Canonical private signed evidence is fetched without credentials/referrer,
  redirects or persistent cache, validated for MIME/nonempty bounded size,
  displayed through a revoked blob URL and hidden on signed-access expiry.
  PDF header validation, sandboxed embed and a private blob fallback are covered.
  Failed/unsafe/expired evidence disables decisions until refresh succeeds.
- Passing, rejection and suspected-forgery inputs map to the existing contract;
  passing review needs current India-date expiry within document validity.
  Explicit confirmation, checks and reason precede saving. Self-review,
  unrecorded submitter, unsubmitted evidence and self-resolution of forgery block.
- Fresh-history preflight rejects changed snapshots. Real API eligibility/RLS
  remains authoritative; browser guards are not authorization.
- Lost-write retry and reload reuse the exact key and payload hash. Changed
  payload cannot create a second decision. Replaying a lost forgery response
  succeeds without permitting a new self-resolution. Explicit evidence conflicts
  clear retry state and allow correction; unresolved outcomes remain locked.
  A reload after the original approval expiry still replays the identical key
  and body; it does not grant a new expired approval.
- Navigating away during preflight cannot continue into a write. Refresh/403
  removes old private evidence. Mobile at 390×844 has no horizontal overflow;
  axe reports no violations in the controlled review view.

## Reproduction and observed results

Run from the repository root:

```powershell
npm run typecheck --workspace=@vt/admin-web
npm run lint --workspace=@vt/admin-web
npm run test:e2e:admin -- --workers=1
node scripts/check-db-target.mjs
npm exec --workspace=@vt/api -- vitest run src/manual-document-http-db.test.ts src/manual-document-db.test.ts --maxWorkers=1 --no-file-parallelism --testTimeout=90000
npm run docs:check
```

The production-build Chromium suite passed **26/26**: seven existing Admin
journeys and 19 document-review scenarios, including the mobile/axe view.
Admin typecheck and lint passed with zero errors/warnings. The test runner
builds and serves the actual Next.js client; its platform API and Storage
responses are controlled Playwright fixtures, not a real signed-in staff session.
Initial browser failures were ambiguous test locators for multiple alert/status
regions; they were corrected to the specific message and clean reruns passed.
The documentation link check passed for 242 Markdown files; OpenAPI and generated
contract checks passed with the existing 320 operations/144 typed requests/308
typed responses. API contracts did not change in this client-only extension.

The target guard verified **`aqziacloliklfqxvtzjj`**, `vt-staging` in `tester`
under `akshaytester5280@gmail.com`. Existing real connected tests passed
**3 tests / 2 files**, including the authenticated HTTP/private Storage lifecycle
and restricted-role readiness checks. The HTTP harness uses disposable synthetic
accounts/documents and actor middleware; it is not evidence of a real inbox login.
The tests verified independent review, forbidden self/outsider access, private
download, one-record replay and another reviewer resolving suspected forgery.
The fixture cleaned its tagged data and private object; no real KYC was reviewed.

## Independent acceptance

Rohan's separate Review card must record matching API/Admin revision and schema,
active roster role, selected document kind/ID, actual browser/device and sanitized
PASS/FAIL/NOT RUN evidence. Use only controlled submissions and record these:

1. Real verified Admin sign-in, queue filter/pages, image and PDF preview/fallback.
2. Independent passing/rejection/forgery decisions and current history/audit;
   self-review and the raising admin's new resolution must fail.
3. Replay/lost response, changed body, refresh, expiry, revoked/nonstaff access
   and navigating between two documents while requests are pending.
4. Driver/Fleet readiness changes from latest decisions without conflating
   legacy/demo approval or government verification; demo paths remain available.
5. Keyboard/mobile usability and no private images, full identity numbers or
   signed links in screenshots, logs or Trello evidence.

Hosted verification remains deferred to **13 December 2026**. Local fixtures and
API tests do not prove matching deployed artifacts, actual human inspection or
government authenticity. No real identity evidence, permission grant, financial
operation or provider configuration was changed by this implementation.
