# Driver enrollment boundaries — 12 December 2026

Implementation: [existing native-session identity](https://trello.com/c/EbYrEejU).
This follows the [11 December identity implementation](driver-identity-2026-12-11.md)
and [architecture contract](../architecture/app-identity-context.md).

## Changes

- Failed authoritative session/profile validation revokes the verified Driver,
  increments the transport generation and removes the persisted active partition.
  Network errors remain retryable and retain login credentials. A storage removal
  failure cannot restore in-memory verification or permit queue reads/writes.
- Queue display and new offline writes require matching persisted and verified
  owners. Durable SQLite rows, captured payloads and idempotency keys are retained
  for the original owner's next successful restoration; no rows are transferred.
- Missing/failed restoration clears temporary KYC assets. A later KYC refresh
  failure blocks access rather than publishing an approved profile. Stale failed
  responses cannot revoke a replacement identity or overwrite its store state.
- Suspension screens display actionable server guidance and direct the user to
  their Fleet operator; they no longer offer an inaccessible protected Help route.

## Verification

Driver Jest covers enrolled identity, explicit login binding, rejected cold
restore without takeover, missing/invalid/mismatched identities, pending and
rejected KYC, suspension, transient session/profile failures, concurrent restore,
late success/failure/logout and mutation results, verified queue access and
original-owner recovery. TypeScript and Expo lint are also required.

Local results: all 355 Driver tests across 55 suites pass; Driver typecheck
passes; Expo lint has zero errors and 198 existing warnings. Documentation links
pass across 297 Markdown files.

No API contract, migration, dependency or environment change is required.
No database records or durable outbox rows are deleted. This task does not
establish real inbox, installed-device, simultaneous cross-app or hosted acceptance.

## Rohan independent QA

Assigned Review card: [enrollment recovery regression](https://trello.com/c/bdg5OPDz).

Use matching Driver/API revisions and controlled enrolled accounts A and B.
Record Android build and API revision with sanitized evidence. Do not attach
credentials, OTPs or private documents.

1. Sign in as A; check actual Driver/Fleet names and cold restore. Pending,
   rejected and approved KYC must keep their correct route restrictions.
2. Queue a supported action as A with connectivity temporarily unavailable.
   Restore connectivity and force a genuine session/enrollment validation failure;
   the app must show guidance without exposing A's queue or temporary KYC assets.
3. Sign in as B. A's rows must remain hidden and must never POST as B. Restore A
   successfully and confirm the original action and key recover unchanged.
4. Fail a session/profile check temporarily. Retry after connectivity recovers;
   do not require OTP solely because of that network failure.
5. Delay A's profile response, switch to B, then release A's success/failure.
   B must stay active. Repeat during logout and during KYC refresh.
6. Invalidate the first Driver binding with a legitimate second Driver login.
   Cold restore must request sign-in without silently taking over the newer login.
7. Confirm suspension guidance and return-to-sign-in work on both startup and
   protected-route entry. Independent cross-app checks remain on the existing
   [identity QA matrix](https://trello.com/c/TAnf8SH9).

Hosted checks remain deferred to the 13 December release work; independent QA
must remain in Review until Rohan supplies actual acceptance evidence.
