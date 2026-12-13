# Driver KYC and vehicle review workspace

[Queue navigation update —12December](admin-review-queue-navigation.md) adds newest-first server ordering, cross-page search and named document shortcuts into this same workspace. Deep-linked previews focus after loading; missing/replaced targets never silently open different evidence.

Implementation: [urgent review-workspace card](https://trello.com/c/oUkfzZnr).
This covers Driver KYC and vehicle compliance only. Shipment/e-way documents and
ratings keep their separate workflows. Existing product branding/theme is retained.

## Admin workflow

Open Review Desk → Driver KYC and vehicle reviews. `/verifications` is the shared
queue, with Driver/vehicle and pending/rejected/all filters, readable names,
required-document progress and a next step. All includes approved subjects too.
Progress is computed in the bounded queue SQL, without one API request per subject;
it is not permission to approve. Open the subject to check exact current blockers.

`/verifications/:kind/:id` is one workspace. Open a document, inspect its private
preview and record the actual checks, reason, expiry and confirmation. Required
Driver evidence is Aadhaar front and driving licence. Required vehicle evidence
is RC, fitness, insurance and PUC. Submitted Aadhaar back / national permit are
shown as optional and do not become required for final approval.

After each confirmed document save, refresh server requirements without unmounting
other opened document forms. Their unsent drafts stay in memory. Document IDs keep
form labels unique; collapsed metadata/history remain available. Drafts are not
persisted to browser storage. Actor/subject retirement still unmounts private state.

When requirements are complete, show Documents complete · awaiting final Admin
approval and a link to the final decision. The final action is explicitly Approve
vehicle / Approve Driver or permitted rejection. It requires its own reason and
confirmation. The reason is shared with entitled owners. The last document review
never automatically approves the subject.

The same Admin may review documents and give final approval if independent of
their submission. No second Admin is required merely because that Admin reviewed
the documents. Own submissions, missing uploader metadata and suspected-forgery
resolution retain the existing server guards. Optional evidence does not alter
the existing required-document approval policy.

## Writes, races and recovery

Document reviews and final decisions remain separate audited endpoints/writes.
The existing document form is reused by the workspace and legacy deep link,
including bounded private previews, real preview-load confirmation, current
history preflight, exact idempotent retry, expiry and forgery handling.

Final approval pauses while current requirements reload or an opened/current
document operation is unresolved. The final action still uses the expected
revision and an opaque retry key/hash. Reload after a lost final reply detects
the pending attempt and requires its original decision/reason/revision/key;
no reasons or evidence are written to browser storage. Confirmed approval is not
offered again as a new approval while current. A real permission failure retires
private UI; stale subject/document state cannot authorize a final write.

Server locks, current required-document checks and private object type/size checks
remain unchanged. Replacement intents, rejected or expired evidence cannot inherit
a historical pass. No bulk approval or existing-record backfill is performed.

## Fleet and Driver

Fleet vehicle and Driver details show one overall approval summary with the
remaining action, plus expandable document decisions. Completed document reviews
say Awaiting Admin approval until the explicit final decision is current. Owners
get no approval controls. Rejected subjects show the current owner-visible reason.
Missing/expired/replaced evidence does not produce a positive summary.

Fleet review refresh uses the existing bounded/coalesced, scope-checked mechanism;
it updates status without resetting association/email/upload inputs. Driver review
metadata requests use `metadataOnly=true` to avoid issuing signed links for every
background status read. The default document-preview API behavior is preserved.

The Driver KYC screen shows overall status and expandable per-document outcomes.
Required-document progress does not depend on optional Aadhaar back. It can replace
rejected/expired submissions through existing upload rules. Foreground/manual
refresh coalesces and keeps the validated KYC screen mounted. `resolveSession`'s
explicit background mode still validates the session/profile and retires stale
account replies; cold restoration remains blocking. No trip or offline-mutation
queue is reset by this change.

## Narrow final-decision feedback

`GET /api/v1/verification-feedback/:kind/:id` returns current status, final decision,
reason/time and `officialVerification:false`. The security-definer projection
uses a pinned search path and checks approved staff, active business membership
or the Driver's own identity. Unrelated/missing subjects return no record. It
does not expose reviewer identities, staff checks, audit IDs or audit history.
It withholds a previous reason when its decision no longer matches current status.

Migrations 179/180 add this read without changing existing document response JSON,
so older strict clients retain their prior contract. Migration 180 corrects the
audit target comparison to text; applied 179 bytes remain intact. Both are applied
only to the canonical `vt-staging` / `tester` / `akshaytester5280@gmail.com` project
`aqziacloliklfqxvtzjj`. No existing business or audit facts are rewritten. Runtime
preflight requires execute access to the document and final-feedback functions.

Old `/document-reviews/:kind/:id` and verification bookmarks still work. Deploy
matching API/Admin/Fleet/Driver revisions; the current 13 December hosted release
gate and independent real-account/device acceptance remain separate.
See [verification evidence](../testing/unified-review-workspace-2026-12-11.md).
