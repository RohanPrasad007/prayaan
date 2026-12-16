# Driver Trip Console — card 422

Branch: rohan/422-driver-trip-console, stacked on Shipments PR 624.

## Changes

- Current route, version-matched next stop and one primary next step appear before GPS/map. Pooled actions refresh both the trip and stop execution before selecting cargo; single-cargo routes carry the exact consignment ID.
- Documents/technical details and incident/event history use accessible disclosures. Reporting/SOS remain directly reachable. Internal state-machine/lifecycle jargon and duplicate navigation/GPS entry points were removed.
- GPS capture/upload uses the existing service. Queued offline and uploaded outcomes remain distinct; stale screen/account results cannot record a captured position. Freshness is explicitly not upload confirmation. No coordinates or road geometry are fabricated.
- Reopening the console no longer advances loading from a completed checklist. Loading remains in the explicit pickup/inspection flow with its existing server checks. Pending local progress remains separate from a server-read trip stage.
- Focus/record/Driver retirement, exact trip/consignment validation, route-version checks, duplicate-action locks and recoverable thrown errors protect the current context. Completed pooled trips show summaries rather than a fresh pickup action.
- The adapter preserves actual consignment public references in its existing typed `publicRef` field. No endpoint, server permission, payment, dispatch or completion policy changed.

## Verification

| Check                                                       | Result                                                                     |
| ----------------------------------------------------------- | -------------------------------------------------------------------------- |
| Driver Jest suite                                           | PASS — 72 suites / 516 tests                                               |
| TypeScript                                                  | PASS                                                                       |
| Expo lint                                                   | PASS, no warnings                                                          |
| Production Expo web export                                  | PASS — 64 routes                                                           |
| English mobile/desktop production-export fixture            | PASS — exact Sachin next pickup, action before GPS, no horizontal overflow |
| Stale route and failed refresh web fixtures                 | PASS — no invented next stop, retry/error state                            |
| Native Android/iOS, native screen reader and physical GPS   | NOT RUN — device access disabled                                           |
| Fluent Hindi/Kannada and native language layout acceptance  | NOT RUN                                                                    |
| Real dispatch/status/GPS/PIN/payment writes for screenshots | NOT RUN — local GET fixtures and three fake authentication POSTs only      |

Tests include pooled versus single selection, selected receipt PIN, historical handover, completed pooled trip, KYC/ownership, no auto-loading on reopen, stale route rejection, thrown refresh failures, old-trip retirement, queued GPS vs upload, duplicate capture, capture failure, retired-scope GPS write prevention and unknown event history. Full suite covers shared adapter consumers.

## Manual device acceptance

1. Open assigned, pickup, in-transit, delivery and completed trips. Identify the current route/stop/action without scrolling past the map.
2. On a pooled route starting at Bhiwandi with next pickup Sachin, show Sachin. Continue must refresh current route/trip versions and never select the first cargo arbitrarily.
3. Change the route elsewhere, then press Continue. Reject mismatched versions and refresh before acting. A completed trip must offer its summary.
4. Open a single delivery from the selected shipment. Evidence and Buyer PIN must retain both IDs. An ambiguous multi-cargo non-pooled link must require explicit selection.
5. Deny permission, fail capture, fail upload and queue offline. Retain accurate feedback and do not say uploaded for an offline fix. Change account/leave while capturing: no stale point may be recorded.
6. Reopen after a completed pre-load checklist. Opening the console must not advance loading. Repeat rapid taps: no duplicate action.
7. Fail trip/history reads and retry. Do not show no-trip/no-history success from failures. Expand documents/history to inspect records.
8. Verify local pending vs server-read state remains clear, and reporting/SOS remain reachable. Check English/Hindi with native accessibility and large text.

Before/after web images are evidence of layout only, not native certification or a guaranteed 10/10 score.
