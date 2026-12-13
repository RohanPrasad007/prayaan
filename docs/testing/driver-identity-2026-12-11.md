# Driver scoped identity verification — 11 December 2026

Implementation card: [enrolled Driver identity](https://trello.com/c/3TD31LZq).
The [architecture contract](../architecture/app-identity-context.md) describes
current behavior. These are local implementation checks, not real inbox,
installed-device or hosted acceptance.

## Implemented boundaries

- Scoped OTP, sign-in, session lookup and logout; fixed Driver header on JSON
  and PDF transport. Only Driver cookies are captured with a separately returned
  bearer; no manufactured legacy cookie or placeholder Driver identity.
- Explicit login checks the actual binding, session user/dates, ACTIVE enrolled
  Driver context, authorized Fleet name and matching dashboard. Cold restore
  never binds over a newer Driver login. Invitation, suspension, incomplete
  identity and lost binding remain explicit restricted states.
- Logout clears visible profile/KYC immediately and removes local KYC assets,
  credentials, active preference and private packet cache. It never invokes
  account-wide logout or deletes another app's session. The original outbox is
  retained and hidden from other Drivers.
- Session generations reject late HTTP/JSON/PDF/store results and stop stale
  KYC/push follow-up requests. Verified identity is checked again at queued POST
  time. An account switch retains the original owner/key as retryable rather
  than recording server confirmation or a permanent business conflict.

## Local checks

| Check                                                        | Result                             | Limit                                                       |
| ------------------------------------------------------------ | ---------------------------------- | ----------------------------------------------------------- |
| Driver Jest                                                  | 317 tests across 51 suites pass    | Mocked native environment, not device interaction           |
| Driver TypeScript                                            | Pass                               | Compile-time verification                                   |
| Driver lint                                                  | Zero errors; 197 existing warnings | Warning backlog remains                                     |
| `app-scoped-session-http.test.ts` + `app-context-db.test.ts` | 3 connected tests pass             | Controlled HTTP/database fixtures; OTP delivery intercepted |

Expo web export passed with 62 static routes; Android export passed with a
Hermes bundle (3,963 modules). These are bundle checks, not an installed APK or
physical device acceptance. The connected HTTP fixture also verifies the returned
Driver bearer on scoped get-session/business API and rejects it as Vendor.

The connected tests ran after `check-db-target.mjs` verified canonical
`vt-staging` in `tester`, account `akshaytester5280@gmail.com`, project
`aqziacloliklfqxvtzjj`. No migration, environment variable or native dependency
was added. Migration 164 remains the API prerequisite.

## Rohan independent QA

Use matching API and installed Driver revisions. Share evidence with the existing
[cross-app matrix](https://trello.com/c/cumHmAg1) and
[native identity companion](https://trello.com/c/EbYrEejU). Hosted checks remain
deferred to 13 December 2026.

1. OTP login and cold restart show the actual Driver and employing Fleet names.
   Check pending/rejected KYC separately from approved access; no business selector.
2. Same person simultaneously uses Vendor, Fleet and Driver in different login
   orders. Website login/logout must leave the native binding intact. Vendor/Fleet
   client migration remains required for their complete independent rollout.
3. A deliberate second Driver login replaces the old binding. Cold restore of
   the first requests new sign-in; it never silently takes over.
4. Try Vendor-only, Fleet-owner-not-enrolled, invited/unactivated, suspended,
   revoked/expired and malformed-session cases. Confirm truthful guidance and
   retry on temporary network failure without invented enrollment/profile.
5. Queue an A-owned action; delay dashboard/KYC/help/location/document responses;
   logout and login as B. No old work/documents may reappear and the original
   action must not POST as B. Sign back into A and recover its original key and
   pending action. Record pending versus server-confirmed status separately.
6. Upgrade a legacy-session build: expect fresh Driver OTP login, secure cleanup
   and retained original outbox. Record Android build/API SHA/target/login order
   with sanitized screenshots/logs. Never publish tokens, OTPs or personal files.
