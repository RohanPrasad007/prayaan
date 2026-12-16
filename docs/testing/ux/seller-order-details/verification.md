# Seller Order Details — card 403

Trello: https://trello.com/c/yT1M16rd
Branch: `rohan/403-seller-pickup-workspace`, based on `rohan/402-buyer-order-workspace` (PR 614) for the shared Order Details layout. PR 614 in turn depends on Orders PR 613. No branches were merged.

## Findings and changes

The inline pickup workflow existed but followed verbose item/financial history. Completed packing remained expanded, alternative self-dispatch competed with the carrier flow, and the page used aggregate order completion for the loading-bay label. A verified pickup still displayed a disabled issuance button. Cooldown seconds were part of a repeatedly changing live announcement.

Seller identity/counterpart, literal order status and current task now lead, with Pickup & goods / Payments / Documents & history navigation. The next task links to the specific consignment's existing pickup panel. The visible Seller cargo list is scoped to that business; each card shows its own cargo stage and assignment/readback state. Pickup preparation is ahead of item history. Buyer layout/permissions and financial projection checks remain intact.

The existing inline workflow has a compact three-step status row. Confirmed/closed packing is collapsed but remains accessible, with its existing API validation and planning/measurement distinction. Missing declarations and explicit readiness forms remain unchanged. Seller-managed delivery stays accessible as an explicit disclosure, and opens for an existing self-dispatch. The carrier flow does not enable that alternative automatically.

Cargo, freight and assignment prerequisites, responsible-role blockers and cooldown are beside the PIN action. Reissue remains server-gated and explicit. The cooldown timer has live announcements off but remains part of the button's accessible description, including the reissue time. Verified PIN state shows its confirmed handover message without an issuance button. Pickup timing, private-code lifetime, version checks, mutation reconciliation, duplicate-click lock and all server policies are unchanged.

## Verification

| Check                                                             | Result                                                                                                                                                                                                                                                                            |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Full Vendor suite                                                 | PASS — 114 files / 853 tests                                                                                                                                                                                                                                                      |
| Detail, seller pickup, fulfilment component and fulfilment page   | PASS — 68 tests                                                                                                                                                                                                                                                                   |
| Typecheck / ESLint / diff whitespace                              | PASS                                                                                                                                                                                                                                                                              |
| New regressions                                                   | PASS — verified handover has no Generate/Reissue; completed declaration remains collapsed and accessible; cooldown description remains readable without second-by-second live announcements                                                                                       |
| Existing flow regressions                                         | PASS — missing/saved packing and explicit staging, freight blockers, separate consignments/private PINs, business/capability switching, double-click issuance lock, reload cooldown, lost-response reconciliation, terminal pickup closure, self-dispatch and Buyer receipt flows |
| Read-only mobile 390×844 / desktop 1280×900                       | PASS — no horizontal overflow; PIN action and refresh 44px tall; compact three-column step row on mobile                                                                                                                                                                          |
| Saved packing readback                                            | PASS — fixture shows 20 packages / 1,020 kg planning allowance / 2 m³, independent of scale measurements                                                                                                                                                                          |
| Buyer freight blocker                                             | PASS — Generate disabled, responsible Buyer action beside it                                                                                                                                                                                                                      |
| Non-secret active PIN timing                                      | PASS — reissue disabled during cooldown, exact accessible deadline, prior secret not restored and no automatic issuance                                                                                                                                                           |
| Verified handover                                                 | PASS — step row says PIN verified; Generate/Reissue absent; loading remains a separate Driver step                                                                                                                                                                                |
| Keyboard smoke check                                              | PASS — focus packing summary and Space toggles disclosure                                                                                                                                                                                                                         |
| Live transactional E2E / production network races                 | NOT RUN                                                                                                                                                                                                                                                                           |
| Physical-device / physical keyboard / screen-reader certification | NOT RUN                                                                                                                                                                                                                                                                           |

The browser used private-tab synthetic responses. All non-GET API calls were rejected locally; observed browser writes were zero. No real cargo, dispatch, readiness, PIN or payment was changed. Unknown assignment detail remained explicitly unavailable, even where a separate readiness fixture supplied assignment prerequisites. Browser fixtures, their synthetic cart storage and owned tab were removed. Before screenshots show the inherited Buyer-layout baseline with the Seller pickup action in context. After screenshots use that same synthetic Seller order with documented readiness fixtures. Final source was checked after a fresh navigation because development HMR retained earlier components.

The last change after the full suite only demoted the header Delivery Progress link to an outline style; typecheck/lint were repeated. A 10/10 rating is a design target, not a certified score. The separate fulfilment and payment cards remain follow-ups.

## Screenshots

- [Before desktop](before-desktop.png)
- [Before mobile](before-mobile.png)
- [After desktop](after-desktop.png)
- [After mobile](after-mobile.png)
- [Pickup workflow](pickup-workflow-mobile.png)
- [Non-secret cooldown](cooldown-mobile.png)
- [Verified handover](verified-handover-mobile.png)
