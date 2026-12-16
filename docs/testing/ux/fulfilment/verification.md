# Fulfilment / delivery progress — card 404

Trello: https://trello.com/c/pqfzbzID
Branch: `rohan/404-delivery-progress-workspace`, based on Seller workspace PR 615. Stack: 613 → 614 → 615 → this PR. No merges.

## Findings and changes

Bank-transfer guidance and repeated support forms obscured the delivery stage. The page also dropped the selected consignment on its top Back link and the Seller pickup link dropped Orders list filters. A delivered Buyer record without assignment details could fall through to a generic Seller-is-preparing message.

The page now leads with business/order identity, literal aggregate status and per-delivery navigation. Each participating consignment has a human Seller/destination label and the same independent cargo stage used by Order Details. Contacts, documents/evidence, record IDs and separate bank records are grouped in disclosures. In-transit Buyer cards no longer mount irrelevant receipt instructions; pending receipt and Seller-managed delivery contracts remain available in their exact cargo context. Delivered Buyer cards show server completion without inferring which historic handover mechanism completed them.

Selection is checked against the currently participating consignments. Both the top Back link and each card's Order Details link preserve the selected cargo and validated business/filter return URL. Account/business/order scope changes remount local selection and child forms. Seller pickup remains linked to its one inline Order Details panel, preserving return filters; there are no duplicated staging/PIN controls here. Existing receipt gates, stale-read blocking, query scoping and 30-second refresh interval remain intact.

The shared delayed anchor helper now supports pickup panels as well as consignment cards. This fixes a cold async `#pickup-…` link that could previously miss its panel while loading. It ignores unrelated hash prefixes.

## Verification

| Check                                                                | Result                                                                                                                                                                  |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Full Vendor suite                                                    | PASS — 115 files / 857 tests                                                                                                                                            |
| Final fulfilment page, async anchor and Order Details regressions    | PASS — 36 tests                                                                                                                                                         |
| Fulfilment / Seller pickup / fulfilment component initial regression | PASS — 39 tests                                                                                                                                                         |
| Typecheck / ESLint / diff whitespace                                 | PASS                                                                                                                                                                    |
| New regressions                                                      | PASS — scoped Seller records and canonical link; mixed cargo/order completion; selected deep-link return with filters; async pickup anchor and unrelated hash isolation |
| Existing scope/failure checks                                        | PASS — initial error Retry, cached state after failed refresh, isolated business caches, participating proof access, Seller/Buyer handover contracts                    |
| Desktop 1280×900 / mobile 390×844 synthetic readback                 | PASS — no horizontal overflow; delivery and stage before supporting guidance; labelled disclosures                                                                      |
| Multi-delivery navigation                                            | PASS — current delivery highlighted; second card at y=96px; no additional API requests while switching sections                                                         |
| Return navigation                                                    | PASS — second delivery → exact Order Details card at y=96.39px → browser Back retains second delivery and business/role filters                                         |
| Read-only refresh outage                                             | PASS — root outage banner, last confirmed independent cargo stages retained; successful readback clears the root outage banner and retains selection                    |
| Live transactional E2E / production network races                    | NOT RUN                                                                                                                                                                 |
| Physical device / physical keyboard / screen-reader certification    | NOT RUN                                                                                                                                                                 |

Browser checks used private-tab synthetic API responses. All non-GET API requests were rejected locally; observed writes were zero. No real order, dispatch, PIN, receipt or payment changed. The unavailable ancillary document/contact fixtures remained unavailable; they were not treated as success. The root outage check was distinguished from those separate supporting-data alerts. A fresh load verified the latest development build after HMR retained earlier components. Fixture, outage wrapper, synthetic storage and owned browser tab were removed afterward.

The baseline screenshots use a one-delivery read; the final screenshots add a second documented synthetic Seller delivery to exercise independent progress/navigation. The dedicated Buyer PIN/receipt and payment redesign cards remain separate. A 10/10 UX rating is a design goal, not a certification.

## Screenshots

- [Before desktop](before-desktop.png)
- [Before mobile](before-mobile.png)
- [After desktop](after-desktop.png)
- [After mobile](after-mobile.png)
- [Selected completed delivery](mixed-deliveries-mobile.png)
- [Failed refresh retaining progress](stale-refresh-desktop.png)
