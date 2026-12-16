# Buyer Order Details — card 402

Trello: https://trello.com/c/FSJ65Sdt
Branch: `rohan/402-buyer-order-workspace`, based on `rohan/401-actionable-orders` (PR 613) to preserve scoped list return navigation and exact-consignment anchors.

## Findings and changes

The original first screen displayed freight explanations, landed-cost history and business reviews before the order identity. The Buyer could not quickly identify its current task. The shared loading-bay label also inherited aggregate order completion rather than showing each cargo's own state.

The order identity/business/status now lead, followed by a single current-task link and Overview / Deliveries / Freight & advance / Payments / Documents & history navigation. Goods, freight acceptance and verified receipt facts are distinct. Each Seller card shows its booked route, independent cargo stage, quantities and known prices. Missing item/goods amounts display Unavailable rather than a zero-price claim. Existing money projections remain authoritative.

Freight explanations, purchase-time package metadata, split planning, transport, technical records and historical terms use disclosures. Buyer documents are grouped by Seller/destination in history. Existing fulfilment entry points, bank records, reporting, summary and reorder remain available. No backend authorization, lifecycle, financial or PIN rules changed.

A confirmed readback with no pending receipts replaces the old selection/PIN instructions with completed handover facts per Seller/destination. A verified-but-still-pending legacy receipt still requires its existing reconciliation; it is not marked delivered by this UI.

Section links use Next Link so browser history restores the order component and its scoped return URL. The preliminary native-anchor version exposed a history mismatch during testing; the final version passes the return check.

## Verification

| Check                                                      | Result                                                                                                                                                                                 |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Full Vendor suite                                          | PASS — 114 files, 851 tests                                                                                                                                                            |
| Detail / freight / receipt / pickup / split regression run | PASS — 87 tests before the final completed-receipt regression                                                                                                                          |
| Final detail + receipt regression                          | PASS — 45 tests                                                                                                                                                                        |
| Typecheck / ESLint / diff whitespace                       | PASS                                                                                                                                                                                   |
| New behavior regressions                                   | PASS — mixed cargo/order completion, authorized minor-unit totals, missing-price handling, completed receipt replacing selection                                                       |
| Existing authorization and failure regressions             | PASS — business switching, stale reads blocking receipt writes, split and multi-Seller selection, verified pending reconciliation, freight/advance checks                              |
| Read-only desktop 1280×900 and mobile 390×844              | PASS — no horizontal overflow; primary action visible at y=601px on mobile, height 44px; section links 44px                                                                            |
| Mobile section navigation                                  | PASS — delivery target at y=96px, payments and history below fixed header                                                                                                              |
| Keyboard smoke check                                       | PASS — focus history summary, Enter opens native disclosure                                                                                                                            |
| Navigation                                                 | PASS — section link → Orders → browser Back restores ORD-QA-71 detail and business/role return filters; fulfilment round trip preserved                                                |
| Multi-Seller receipt fixtures                              | PASS — one pending / one delivered remains distinct; only the pending delivery has a PIN action; final two verified deliveries show both Seller/destination receipts and no PIN action |
| Live transactional E2E / production network races          | NOT RUN                                                                                                                                                                                |
| Physical device / physical keyboard / screen reader        | NOT RUN                                                                                                                                                                                |

Browser checks used synthetic responses in a private tab. Every non-GET API request was blocked locally; observed writes: zero. No real order, payment, dispatch, PIN or receipt was changed. Ancillary unavailable fixtures were shown as unavailable, not success. Fresh navigation was used after development HMR retained an older component. The fixture, its synthetic cart storage and owned browser tab were removed afterward.

A 10/10 rating remains a design target, not a usability certification. The dedicated fulfilment, receipt/PIN and payment redesign cards remain separate follow-ups.

## Screenshots

- [Before desktop](before-desktop.png)
- [Before mobile](before-mobile.png)
- [After desktop](after-desktop.png)
- [After mobile](after-mobile.png)
- [Mixed Seller deliveries](mixed-deliveries-mobile.png)
- [Confirmed handovers](verified-receipts-mobile.png)
