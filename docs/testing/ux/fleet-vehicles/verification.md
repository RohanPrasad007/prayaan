# Fleet Vehicles list and detail — 14 December 2026

Implementation: [Vehicles list/detail card](https://trello.com/c/64ARVBu0).
Independent [Rohan QA](https://trello.com/c/vsX4YC5f) is actually assigned in Review,
incomplete. Base revision: `843c0774a098c558be97be22d31ae2c253fd3e2a`.
[PR #622](https://github.com/LaKsHaY5280/vt/pull/622) covers both views, shared presentation helpers, scoped reads,
private previews, tests and this documentation.

## User-facing behavior

Registration is the primary identity. List cards separate recorded approval,
operational availability and active assignments. Recorded approval is not proof
of current document validity or dispatch eligibility. An AVAILABLE roster flag
with a returned active assignment is shown as on assignment, with its exact
assignment link. Completed/cancelled/reassigned history does not create a new
conflict. Missing assignment checks remain unknown. The existing assignment API
is capped at100records: at that boundary unmatched availability stays unknown,
aggregate availability badges use a dash, and an explicit limit notice appears.
It is not a complete-fleet capacity guarantee.

The list sorts by recorded creation time, newest first, with deterministic ties
and unknown dates last. Search covers registration, supplied model/category/body,
and returned Driver names. Maintenance appears under Unavailable, matching its
count. Clear search resets page; shrinking results clamp the current page. Scope
changes reset filters and private Query keys. Locale-only changes do not trigger
identity, roster or assignment reads. Ordinary subscription failures preserve
readable vehicles but withhold the add action; explicit401/403 access denial
withholds cached private rows rather than presenting them as stale data.

Capacity is shown separately as payload kg/tonnes, usable m³ and cargo length m,
without one-decimal rounding. Missing/non-positive/non-finite declarations are
unknown. The mapper no longer invents a closed body, generic manufacturer/model,
derived category or registration timestamp for incomplete source records. This
changes presentation of unknowns, not stored data or vehicle-fit policy.

Detail resolves the authoritative vehicle read, including the existing server
specification lock and missing-length completion permission. Edit/completion
links require a positive permission from that response. Availability controls
are withheld while idle edit state is unconfirmed, assignment checks are unknown,
an active assignment is returned, or current documents could not be read. The
server continues to enforce actual mutation/dispatch rules. Registration URLs
still resolve through the roster before that authoritative detail read.

The current-document action queue brings missing specifications, expiry, rejected
reasons and required uploads beside the next action. Current manual document
reviews remain distinct from final entity approval. A historical passing document
cannot override its current replacement. A failed document read shows unknown,
not four confirmed missing documents or zero confirmed passing reviews. The
existing limited focus/manual review refresh remains; it does not remount
identity or invent a completed upload/approval. Original filenames, reasons and
supplied values remain verbatim. No government/issuer verification is added.

## Private evidence previews

The existing authenticated `/documents/:id/download` endpoint issues a five-minute
signed ticket; no new endpoint, bucket, grant, environment key or migration is
introduced. The client checks ticket identity/TTL, selected business and session
boundaries, accepts only HTTPS signed Supabase Storage URLs, omits credentials and
referrers on the Storage fetch, and rejects redirects. Stream reads are bounded
by the existing20MiB file policy; MIME and PDF/PNG/JPEG signatures are validated.
HTML/SVG or mismatched/incomplete responses are rejected. This is file safety and
format handling, not authenticity or semantic document verification.

Validated files use a short-lived local Blob URL. Images render directly without
an image optimization proxy; PDFs use the browser viewer with download fallback.
Downloads use the validated format extension, while the original filename remains
visible. No signed URL is persisted. Close/unmount aborts pending fetches and
revokes the Blob URL. Failed re-open clears an earlier preview; failed reads
retain recovery without changing upload/review/approval state. Actual hosted
Storage/PDF viewer acceptance remains an independent test, not a claim from a
synthetic file response.

## Visual evidence

Controlled synthetic read-only records only. Before captures use the base revision
with the same two vehicles, active assignment and rejected RC as the after view.
No real shipment, payment, document approval, PIN or business write was performed.
Desktop1280x800, mobile390x844; narrow320px is exercised separately.

- List before: [desktop](before-list-desktop.png), [mobile](before-list-mobile.png).
- List after: [desktop](after-list-desktop.png), [mobile](after-list-mobile.png).
- Detail before: [desktop](before-detail-desktop.png), [mobile](before-detail-mobile.png).
- Detail after: [desktop](after-detail-desktop.png), [mobile](after-detail-mobile.png).

Cards wrap source content, controls aim for44px targets, search and clear have
explicit labels, and the document table stacks on mobile. EN/HI/KN copy is bundled;
fluent terminology and real screen-reader acceptance remain pending. The10/10
ambition is not an independently measured usability score.

## Observed validation

- Complete Fleet unit gate:668tests /104files PASS before the last bounded-read
  and cached-denial guards. Final affected-file gate after those guards:44tests
  /7files PASS, including existing length/reference UI consumers. A further18
  existing context/document/API cases PASS after explicit actor-context subscription.
- Production-build Fleet identity + Vehicles browser suite:33cases PASS, including
  existing focus/OTP/account/choice/Dashboard behavior and six vehicle journeys.
- Final six-journey release rerun:6PASS, including clearing an earlier preview
  after a failed re-open.
- Changed-surface axe includes contrast on both list and detail. Browser checks
  cover original source identity, exact capacity, assigned idle/maintenance,
  search/clear, EN/HI/KN with no replayed reads,320px overflow, active-assignment
  links, missing length, passing versus final approval, expiry, document outage,
  forbidden detail and native PNG decoding after signed-ticket failure/retry.
- Scope tests cover wrong-business and late roster responses, authoritative403
  with no roster fallback, safe unknown metadata, file URL/ticket/scope validation,
  credential omission, blocked redirects, MIME/bytes and calendar-day expiry.
- Fleet types/lint, shared i18n/catalogue checks and source guards pass. Both
  production websites build in the browser runner. No API/schema, database,
  dependency or environment change is required.

Logs and controlled artifacts remain under `project-VT/output/fleet-vehicles-*`.
Initial failed runs are retained: old fixtures omitted their selected business or
returned a roster array for an authoritative detail endpoint; these now supply
correct scoped detail records. A malformed null roster is now an error, not a
successful empty fleet. Replacement assertions explicitly target current evidence
rather than a new action-queue duplicate. Rejection reasons were moved beside the
replacement action after the browser check found only hidden provenance first.
No permission/readback assertion was removed. Native browser file handling and
real-account/hosted/device/fluent/usability acceptance remain with Rohan's QA.
