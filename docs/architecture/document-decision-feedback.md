# Owner-visible document decisions and entity approval

**Current extension:** [Unified KYC and vehicle review](unified-review-workspace.md) implements the Driver per-document UI previously left as follow-up, one Admin workspace and narrow current final-decision feedback. This document retains the migration 178 document projection contract; migrations 179/180 add a separate feedback endpoint without changing its strict response JSON.

Implemented 11 December 2026 for [the P0 Admin + Fleet card](https://trello.com/c/9t8EYKyR). Hosted acceptance remains deferred to 13 December; independent [Rohan QA](https://trello.com/c/f4CkOSfJ) remains in Review. See [verification](../testing/document-decision-feedback-2026-12-11.md).

## Four separate facts

| Fact                     | Meaning                                                                                                                                                                                     |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Submission status        | `UPLOAD_PENDING` / `PENDING_REVIEW` for vehicle documents; Driver intake retains its existing states. Receiving bytes never establishes authenticity.                                       |
| Latest manual decision   | `MANUALLY_REVIEWED`, `REJECTED`, `SUSPECTED_FORGERY`, or no decision. Each decision belongs to one immutable submission.                                                                    |
| Review/document currency | The latest review expiry and declared validity use the India calendar date, inclusive through that date. Expired evidence cannot count as a current passing review.                         |
| Entity approval          | Driver `APPROVED` / Vehicle `VERIFIED` is a separate independent Admin decision. A passing document alone cannot grant it. Current document requirements remain enforceable after approval. |

## Restricted projection and contracts

Forward migration **178**, `20261211017800_owner_document_review_state.sql`, adds `app.document_review_state(kind,id)`. Its security-definer implementation has a pinned search path and denies missing/unrelated actors before reading review history. The restricted runtime role receives execute only; owners receive no direct SELECT grant on `manual_document_reviews`.

The response contains `submissionStatus`, `isLatestSubmission`, `manualReview` (decision, owner-visible reason, reviewed time, expiry and expired flag), `entityApproval` (stored status, required-document currency, dynamic readiness and blockers), and `officialVerification:false`. Reviewer IDs, staff check narratives and full staff history are excluded. The Admin decision reason is now explicitly owner-facing; checks remain staff-only. Do not put confidential staff narratives in the reason.

The vehicle document list and detail include `reviewState`; upload-intent/completion responses may return null until their next authoritative read. Driver self KYC reads and Fleet's Driver KYC document reads also expose the restricted projection. Existing upload `status` fields stay unchanged for compatibility. The Fleet mapper consumes explicit review state, represents manual review and forgery separately, and rejects malformed supplied review projections. The generated OpenAPI/API contract records the new fields; Fleet Driver KYC's `simulated` value is corrected to false.

Latest submissions follow the entity-approval ordering: vehicle `created_at,id`; Driver `coalesce(submitted_at,created_at),id`. A new vehicle upload intent immediately supersedes an old pass, including before bytes are complete. Fleet selects the latest submission per entity/type, never the most favourable status. Historical decisions remain visible as history and do not count in current compliance summaries.

## Fleet and Admin behaviour

Vehicle detail and upload pages display the actual decision, reason, review date/expiry, stored entity approval and remaining document/approval blockers. Rejection and suspected forgery remain distinct; rejected/expired current evidence offers replacement upload. An old rejected row is not the current replacement's outcome. Manual review counts are labelled as manual inspection rather than official verification.

Status reads refresh on visible tab/app focus without touching Auth initialization, navigation, Query cache or upload draft fields. Concurrent focus events coalesce, automatic attempts are at least ten seconds apart, and pending pages make at most five 30-second visible-page polling attempts per mount/manual retry. Polling stops when that budget is spent; manual Refresh remains available and resets it. Last-check time, failure feedback and retry are explicit. A request-generation and session boundary check prevents a late result from another page/account becoming current; authorization loss clears the protected record. A document read error does not infer a passing decision.

Admin detail puts current decision/reason/expiry and entity approval above historical decisions, links to entity verification, and blocks new review of historical evidence. Passing, rejected and suspected-forgery writes have distinct success messages. Existing self-review, independent forgery resolution, immutable history and exact uncertain-result retry protections remain.

Private previews remain bounded, credential-free, no-store reads of signed evidence, valid at most five minutes. Expiry or preview failure disables confirmation; **Renew private preview** requests a new link and requires reinspection, preserving unsent decision text. An unavailable Storage signer returns metadata with `previewError:STORAGE_UNAVAILABLE` and no URL, so the recorded decision remains visible while review stays disabled. Preview failure does not authorize approval. No private URL, document bytes or decision narrative is persisted for retry.

## Driver inspection and release boundaries

The Driver API now supplies the safe projection, but the native `ApiDriverRepository.getKycCase` still reduces ready assets to capture booleans and does not render per-document decisions/reasons. Fleet's Driver detail also has no per-document KYC review panel. These are explicit follow-up UI gaps, not claims established by vehicle-page tests. Final Driver/entity access remains controlled by the existing server approval gate. This card implements Admin review and Fleet **vehicle** document feedback, with the related Driver projection gap recorded for follow-up.

No environment/dependency change, live document review, record deletion, roster change or provider signup is needed. The only target is **vt-staging / tester / akshaytester5280@gmail.com / aqziacloliklfqxvtzjj**. Migration 178 is applied; previously applied SQL and ledger entries are unchanged. Release matching API/Admin/Fleet together and obtain Rohan's independent real sign-in/tab/app acceptance after hosted access is restored.
