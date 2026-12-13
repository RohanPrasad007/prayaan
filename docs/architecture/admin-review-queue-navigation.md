# Admin review queues and document navigation

[Implementation](https://trello.com/c/JM98s4gZ) · [Rohan QA](https://trello.com/c/AT8U9daF)

This extends the [unified review workspace](unified-review-workspace.md) for Driver KYC and vehicle compliance. It does not change who may approve, required evidence or independent human-review rules.

## Queue and ordering

`GET /api/v1/platform/verifications` accepts the existing kind/status/limit/offset plus optional `search` (trimmed, at most 100 characters). Search is a case-insensitive literal substring over registration/Driver name, public reference and Fleet business name; `%`, underscores and quotes are ordinary characters. SQL uses a bound parameter, not interpolated predicates. Search and status/type filters apply before pagination.

Entities sort by `created_at DESC, kind ASC, id DESC` both before LIMIT/OFFSET and after progress projection. This means newest **registered**, not latest updated. New evidence/review does not reorder its subject. The legacy document queue sorts `uploaded_at DESC, kind ASC, id DESC`, meaning newest **submitted**. Kind breaks cross-table UUID ties. Default page size 25, maximum 50; offset and nextOffset stay bounded at 10000. Under a stable dataset pages have deterministic order. Offset pagination is not a snapshot: concurrent inserts may shift later pages; Refresh queue resets to page 1 to find new matching entries.

Progress is still calculated in one bounded SQL query, without per-subject HTTP requests. Entity queue responses additionally include `created_at` and current required-document metadata (`id`, `documentType`, `uploaded`, `current`, `reviewDecision`). Only the latest submission of each required type is selected. Missing types appear as missing upload in the UI. No list-page signed URLs, storage paths or private document bytes are added. Current review counts guide work; they are not approval authority.

## Review journey

Open Review Desk → Driver/vehicle reviews. Search registration/name/business, select type/status and use the prominent **Open vehicle review** or **Open Driver review** button. The card distinguishes documents needing review, document reviews ready for the final check, rejection and recorded approval. The complete workspace still checks active enrollment/business, independent reviewer and every current blocker.

Named RC/Fitness/Insurance/PUC or Aadhaar/licence shortcuts open `/verifications/:kind/:id?document=<opaque-id>&returnTo=<local-queue>`. After authoritative subject data loads, only an ID in that subject's current documents may expand; its private preview/review form opens and its section receives keyboard focus. Loading a preview never saves a decision. Missing, invalid, foreign or replaced document IDs show a warning without falling back to another image. **Review next document** opens the next uploaded, noncurrent submission. Missing uploads and final eligibility blockers remain visible.

After each saved document review, current progress reloads while unrelated in-memory drafts remain mounted. All documents being reviewed does not automatically approve the subject: the explicit final decision, reason, revision and independent-review confirmation are unchanged. Private image/PDF download, expiry refresh, self-review, replacement, suspected-forgery, audit and exact uncertain retry safeguards remain in their owning forms/APIs.

## Navigation and recovery

Search/type/status changes reset offset. Filters/search/page remain in the queue URL; subject and document navigation carry a sanitized return path. Only `/verifications` and `/document-reviews` with supported filter keys are allowed; external URLs, arbitrary routes and nested return chains are discarded. Legacy `/document-reviews/:kind/:id` bookmarks still show their exact evidence and retry history; the complete-subject link opens that same subject/current document. Historical evidence cannot receive a new decision, and replaced evidence cannot be substituted silently.

Refresh queue on a later page returns to page 1. Refresh on page 1 retries its read. Failed/new-scope reads hide prior rows. Empty results explain how to change filters or refresh after registration. Document shortcuts, wrapping next-step buttons, focus targets and headings remain usable on narrow screens and with a keyboard.

## Rollout and evidence

Deploy matching API/Admin revisions. No migration, env/dependency change, staff invitation, bucket exposure or real review decision is required. Existing canonical data remains **vt-staging / tester / akshaytester5280@gmail.com / aqziacloliklfqxvtzjj**. [Verification and independent acceptance](../testing/admin-review-queues-2026-12-12.md) distinguish rollback SQL and controlled browser tests from real staff/provider/hosted acceptance. Hosting remains the separate 13 December 2026 Vercel account gate.
