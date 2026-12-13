# Unfinished dispatch and saved schedules

Implementation: Lakshay. [Task](https://trello.com/c/N8FXi27U). Updated12December2026.

A transport request becomes ASSIGNED when trip creation claims it. That does not prove that a road route or Driver assignment exists. Previously, reopening Assign Driver generated a later current-time window, then creation returned REQUEST_CLOSED and recovery correctly refused that different window. The page now resolves the saved dispatch before initializing its form.

## Authoritative lookup

`GET /transport-requests/:requestId/dispatch-state?businessId=...` requires an active owner of the selected Fleet with FLEET_OPERATOR. Runtime RLS and explicit request/trip owner filters remain enforced. The lookup reads the request and at most two matching trip records in two SQL queries. It does not scan the first100Fleet trips or fetch each trip over HTTP.

| Mode     | Client behavior                                                                                                            |
| -------- | -------------------------------------------------------------------------------------------------------------------------- |
| NEW      | Claimable request with no existing trip; initialize explicit request/default window and create once                        |
| RESUME   | Existing PLANNED trip without an active assignment; restore its exact saved schedule and show completed/pending steps      |
| ASSIGNED | Trip already advanced; show recorded assignment navigation, no dispatch form                                               |
| CLOSED   | Recorded terminal trip; no restart                                                                                         |
| BLOCKED  | Closed/rejected request or claimed request without a visible matching trip; require review instead of inventing a new trip |

Multiple active matches return409 DISPATCH_AMBIGUOUS. The response includes saved trip version, planned vehicle, route progress, attached request IDs and assignment reference. It is private/no-store. Fleet consumes the generated `FleetDispatchState` contract and validates identity/scope and required fields before using it.

## Initialization and retry

The workspace remounts on actor, business, request or selected-vehicle boundaries. Late previous-workspace reads cannot initialize the new form. Submit is unavailable while required resolution is loading or failed. Retry exposes the read error; it is not treated as NEW.

Saved start/end take precedence over request windows and current-time defaults. A minute-resolution input retains the original saved instant, including seconds/milliseconds, when unchanged. Intentional edits serialize the chosen local time to ISO. Browser regression uses Asia/Kolkata: a saved09:01Z/14:31IST window survives reopening with the clock at10:05Z/15:35IST. Background focus does not reset dirty fields or confirmations.

Submission resolves the same request again. RESUME goes directly to the existing trip: it does not POST a new trip to discover recovery state. A known trip/version must still match. NEW creation can reconcile a REQUEST_CLOSED race or a lost network response through one targeted read. Advanced, ambiguous or unrelated trips cannot be adopted.

The existing cargo membership, booked-gate, selected-vehicle, route equality and schedule mismatch guards remain. Missing cargo is attached only after server readback; an exact saved road plan is reused. Route-save failure rereads the exact trip, distinguishes saved/unsaved/unknown outcome and does not automatically assign or retry. Lost assignment response reconciles only an exact current assignment. No request is reopened and no draft trip is deleted.

## Deliberate schedule changes

Reopening/restoring a schedule is read-only. A dirty saved window cannot be dispatched silently. For an unassigned PLANNED trip without a saved route, the user enters a20–1000character reason and selects **Save schedule change**.

`POST /trips/:tripId/unfinished-schedule` requires an idempotency key, selected Fleet owner/capability, active subscription and expected trip version. In a transaction it locks the trip, checks version/state and rejects any route stops/legs, planned vehicle or non-cancelled assignment. The positive window is bounded to90days. It increments the version and records previous/new windows, actor and reason in `UNFINISHED_TRIP_SCHEDULE_UPDATED`. Stale writes return409 STALE_TRIP; routed or advanced trips return409 SCHEDULE_REPLAN_REQUIRED. Idempotent replay must not create a second event.

The UI confirms authoritative readback after a lost save response, keeps edits on failure and clears road-access confirmation after a successful schedule change. **Restore saved schedule** discards only the displayed window edit. A saved route's schedule stays read-only here and links to the existing versioned Gate reviews/replanning workflow; that workflow retains its own reset, approval and audit prerequisites.

No new schema migration, environment variable or dependency is required. Existing JSONB event storage and trip version/RLS rules are used. No real participant trip is modified as a diagnostic workaround.

## Verification

See [test evidence](../testing/unfinished-dispatch-recovery-2026-12-12.md). Actual signed-in participant and hosted acceptance remain independent Rohan QA; hosted activation is the existing13December gate.
