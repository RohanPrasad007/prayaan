# Fleet advisory fit — 11 December 2026

Work: [Fleet fit client](https://trello.com/c/Pjf44WXA). [Design](../architecture/fleet-advisory-vehicle-fit.md).

## Local verification

- Fleet full suite:460 tests /72 files pass. New service tests cover exact private params, context/revision/binding/duplicate/unknown rejection and stale errors. Actual UI tests cover missing Seller packing, independent volume limits, paired windows, actor replacement, retry and blocked driver continuation on unavailable authoritative fit. Five pooling regressions reject negative/missing capacity and wrong trip/load results without posting claims; existing same-trip/idempotency/uncertain claim tests still pass.
- 31 API tests across static fit, active-pool capacity/vehicle rules and HTTP fit preview pass. The route fixture was corrected to use explicit VERIFIED approval; a regression verifies MANUAL_REVIEW does not unlock a candidate. The API behavior was not weakened to make the old fixture pass.
- One production-build Chromium journey passes static volume reasons, unknown schedule, explicit recorded window conflict, retry without stale results, disabled navigation and zero writes/reservations. It includes390px mobile serious/critical axe checks. API replies are controlled fixtures; no actual vehicle is booked. Fleet/Vendor production artifacts build; Fleet typecheck and lint pass.

No new database migration, dependency, API contract or env variable is introduced. Hosted acceptance is deferred to13 December2026 under the existing Vercel account gate. General holds/invitations remain the separate companion, not complete by this advisory client.

## Rohan acceptance

1. Use matching API/Fleet revisions, normal scoped Fleet OTP and a controlled request with current Seller packing. In request detail and select-vehicle, verify the resolved Fleet business and request IDs, assessed/cargo/packing revisions and separate kg/m³ reasons.
2. Compare sufficient kg with insufficient m³, insufficient kg with sufficient m³, incompatible body/refrigeration/hazard/length, missing packing/measurements, pending/rejected Admin review and unavailable vehicle. Missing/failed checks must not enable ordinary driver selection.
3. Submit both planning times; verify recorded reservation/planned-trip/active-hold overlap. No recorded conflict must still say no guarantee. Empty times explicitly leave schedule unchecked. Confirm the fit read creates no hold, reservation, assignment or accepted request.
4. Change Seller packing, revoke Fleet membership, replace the account/request or delay a read. Refresh must show current data or retry and discard old results. A stale response must not grant navigation under the wrong scope.
5. In the supported two-order pilot, review the selected travelling truck's own route, cargo revision, independent remaining kg/m³, existing Driver and physical fit/access confirmation. Only valid current backend preview can enable claim. Unknown/negative/mismatched previews must fail visibly. Race/first-winner and lost-response retry must use the original trip/request/key and current server recheck; never promise an advisory reservation.
6. Record browser/mobile steps and redacted matching revision evidence on the independent Review QA card. Actual Driver/device/hosted and general pooling acceptance remain separate. Original implementation card stays In Progress until Lakshay authorizes Done.
