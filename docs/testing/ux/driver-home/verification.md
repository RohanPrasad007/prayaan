# Driver Home — card 420

Scope: Home only; stacked on card 419 / PR 621 for the shared language catalogue and Expo web boot fixes. No API, assignment policy, pickup, payment or dispatch rules changed.

## Changes

- Current work and the actual version-matched pooled next stop lead the screen. Resume carries the exact trip ID; a single pending shipment carries both trip and consignment IDs. Multiple assignments require an explicit choice.
- Compact verified empty state, one availability entry point, quieter history/alerts links. Removed the unlabelled cargo-unit summary and decorative no-work landscape.
- Failed critical reads pause actions instead of claiming no work. Optional alert failure stays unknown. Account/focus retirement prevents an old response replacing the current Driver's data.
- Duty success requires accepted mutation plus matching fresh profile readback. Rejection/uncertain outcomes require a refresh. KYC, suspension and active-trip restrictions remain.
- English/Hindi/Kannada copy uses existing localisation; business names/addresses are unchanged.

## Results

| Check                                                                       | Result                                                                                                                                                                                                                                                                                      |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Driver Jest component/contract suites                                       | PASS — 71 suites, 493 tests                                                                                                                                                                                                                                                                 |
| Driver TypeScript                                                           | PASS                                                                                                                                                                                                                                                                                        |
| Driver Expo lint                                                            | PASS, no warnings                                                                                                                                                                                                                                                                           |
| Production Expo web export                                                  | PASS — 64 HTML routes                                                                                                                                                                                                                                                                       |
| New Home behaviour coverage                                                 | PASS — 15 cases: successful empty/unknown alerts, failed trip/shipment reads, exact pooled stop/resume, stale route, exact single pickup, completed work, accepted/rejected/mismatched duty readback, KYC and active-trip locks, ownership/account retirement, refresh recovery, suspension |
| Web layout, mobile 390×844 and desktop 1280×900                             | PASS with synthetic read-only data; saved images below                                                                                                                                                                                                                                      |
| Actual Android/iOS hardware, native keyboard/autofill, native screen reader | NOT RUN — device tool reports Agent device access disabled                                                                                                                                                                                                                                  |
| Fluent Hindi/Kannada usability acceptance                                   | NOT RUN — automated parity/layout is not fluent acceptance                                                                                                                                                                                                                                  |
| Live dispatch/duty/PIN/payment mutations                                    | NOT RUN — not performed for screenshots                                                                                                                                                                                                                                                     |

The private browser used local fetch fixtures, a synthetic approved Driver and an already acknowledged pooled trip. Only three local fake authentication POSTs occurred; no real server writes. Duty outcomes are covered by native component tests. Web screenshots are not native device certification. Metro dev preview hit a stale module-cache error after editing; final visual checks used the successful production export instead.

## Manual acceptance on a device

1. Sign in as a verified Driver with no work. Home must show the checked empty state, actual duty and Fleet; Refresh must retain this account.
2. Assign a single pickup. Resume must open that consignment, not another consignment from the trip.
3. On a pooled trip whose origin is Bhiwandi and next pickup is Sachin, Home must show Sachin and open that exact pooled route. Its instructions must not direct a pickup to a delivery.
4. Make pooled execution stale/unavailable. Home must show the unknown next-stop explanation, never substitute Bhiwandi as the next pickup.
5. Fail the work refresh. It must show a retry/error state and pause work actions. Restore connectivity and refresh to recover.
6. Open Availability. Active-trip off-duty and pending-KYC on-duty remain disabled. Exercise accepted, rejected and uncertain updates; only a matching fresh profile may say saved.
7. Switch Drivers while reads are pending, reopen Home, and change language. Old work must not appear for the new Driver; language changes must not trigger an extra work fetch.
8. Complete all work and reload. Completed records must not keep current work or an off-duty restriction alive.

## Evidence

- `before-mobile.png`: previous Home with duplicated duty controls and decorative empty state.
- `after-empty-mobile.png`: compact empty state.
- `after-pool-mobile.png`, `after-pool-desktop.png`: exact next pooled pickup, final copy.
- `after-availability-mobile.png`: current server duty, active-trip lock.
- `after-error-mobile.png`: failed refresh, last successful profile, paused actions.
- `after-pool-hindi-mobile.png`: translated Home, business data unchanged.

The 10/10 target remains a usability ambition; native and fluent-language acceptance are still required before certifying it.
