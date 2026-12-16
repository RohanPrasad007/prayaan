# Driver Shipments — card 421

Focused queue and selected-consignment detail redesign. Stacked on Home PR 623. No backend endpoints, permissions, dispatch, payment, PIN, measurement approval or completion policy changed.

## Findings and changes

- Repeated language setup, full trip UUIDs and unscheduled-window boilerplate pushed work actions down the queue. Cards now lead with booked route, consignment reference, stage and its exact next action. Names/gates come from the supplied booking; language remains in Profile. Record IDs and schedules are available in Details under an expandable disclosure.
- The queue retains All/Current/Completed filters, filter selection on refresh and exact selected-cargo routes. Cancelled/completed assignments no longer count as current or offer a fresh pickup. Completed delivery summaries remain accessible.
- Failed reads show an unknown count and retry, rather than zero/current-ready. Actions retire during refresh, failures, account changes and focus cleanup. Detail reads validate selected ID and current ownership; old results cannot replace a new account or record.
- Detail no longer labels arbitrary sale-unit quantities as KG, assumes unknown cargo is non-hazardous, substitutes another current vehicle, or fabricates missing capacity.
- The existing adapter creates placeholder cargo items from weight totals, not actual product lines. Additive `cargoItemSource: CARGO_TOTALS` metadata lets this view avoid presenting those placeholders as ordered products. Other existing consumers retain their data shape. The current API does not supply Seller/Buyer business names or ordered product lines here: booked facility/contact names and actual available facts are shown; no names/products are invented.
- Contact headings/call context now use the existing language catalogue, leaving stored names/phones untouched. English/Hindi/Kannada additions use existing localisation.

## Verification

| Check                                                 | Result                                                      |
| ----------------------------------------------------- | ----------------------------------------------------------- |
| Driver component/contract suite                       | PASS — 72 suites, 507 tests                                 |
| TypeScript                                            | PASS                                                        |
| Expo lint                                             | PASS, no warnings                                           |
| Production web export                                 | PASS — 64 HTML routes                                       |
| Queue and detail English mobile/desktop               | PASS — synthetic read-only fixtures, no horizontal overflow |
| Hindi mobile                                          | PASS — static labels translated; booking text unchanged     |
| Android/iOS, native screen reader, hardware usability | NOT RUN — Agent device access disabled                      |
| Fluent Hindi/Kannada usability                        | NOT RUN                                                     |
| Live duty/dispatch/PIN/payment operations             | NOT RUN — no live writes for evidence                       |

Behaviour checks cover pooled consignments in different stages, counts/filter retention, ended assignments, missing values vs zero, exact detail and action routing, refresh errors, old-record/account retirement, wrong ownership, pending session/KYC, sale units vs weight, vehicle mismatch, disclosure visibility and source-aware cargo-total placeholders. Shared presentation/contact consumers run in the complete Driver suite.

Visual QA uses a private browser and a locally served production export. Fetch fixtures emulate GET data and three fake authentication POSTs; no real dispatch, acknowledgement, PIN, payment or duty mutation is used. Web images are not Android/iOS certification.

## Device acceptance steps

1. Sign in as a Driver with two pooled consignments at different stages and one completed delivery. Verify the current count, distinct gates, statuses and action labels.
2. Choose Current, open the Sachin consignment's Details, return to the list and refresh. Keep Current selected and never open the Bhiwandi consignment accidentally.
3. Use View pickup steps / View trip steps / Delivery summary. Each route must contain both the selected trip and consignment IDs.
4. Cancel or reassign an assignment, then refresh. Its pickup action must disappear and it must leave Current; its historical details may remain in All.
5. Fail a refresh. Show unavailable counts and retry, with no stale pickup action. Restore connectivity and recover.
6. Change Drivers while list/detail reads are pending, and reopen Details with another ID. No old identity, gate or contact should remain.
7. Inspect packing allowances, unknown values, zero package references and a real item in BAG. Never convert arbitrary item quantities to kilograms or label allowances as measured weight.
8. Open Schedule & record details for full identifiers/windows. Missing schedules stay unknown. A different currently assigned vehicle must not be shown as this historical consignment's vehicle.
9. Change language in Profile. Queue, Details and contact labels translate; names, units, addresses, reference IDs and phones remain as saved.

## Evidence

Before/after mobile queue and Details, desktop queue, Hindi queue/Details, completed filter and read failure are saved beside this file. Native/fluent usability acceptance is still needed before claiming a 10/10 result.
