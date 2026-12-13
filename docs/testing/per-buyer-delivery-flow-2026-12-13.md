# Per-Buyer delivery flow — 13 December 2026

**Receipt policy superseded:** [ADR 0019](../decisions/0019-buyer-pin-final-receipt.md) makes successful Buyer PIN verification final carrier receipt. Separate email/sign-off statements below describe the earlier tested contract. Preserve these dated results as history; use [current verification](delivery-pin-final-receipt-2026-12-13.md) for rollout.

Task: https://trello.com/c/rIfjPeK3 . Rohan approved one clear quantity/photo → Buyer PIN → handover-verified sequence for both pooled and ordinary deliveries; Buyer final sign-off remains separate.

## Findings and implementation

The reported Vadodara delivery was already PIN verified; Changodar was a different next consignment. The form nevertheless showed both Buyers' contact cards. A legacy PIN screen ignored its selected consignment parameter, loaded trip-wide evidence and could use the primary/first shipment. Reopening delivery evidence also checked the current stop before recognizing an earlier saved/verified delivery.

`scopeDeliveryTrip` now binds the exact requested consignment and its booked endpoints. Multi-cargo links without an identity fail explicitly. Evidence/PIN views show only the selected contact, reference and destination. Active-trip navigation retains an explicit selection. The route distinguishes the next Buyer and labels verified handover separately from final Buyer sign-off.

Evidence views refresh on focus, reject superseded/account-changed reads and return a saved/submitted/verified summary before requesting an active-only manifest or displaying another form. Quantities/photos remain stored; no replacement measurement is created. The legacy pooled PIN path returns to the per-Buyer route controller. Ordinary PIN verification uses the selected consignment and only its confirmed evidence, with fresh server verification checks before posting. The repository refuses another consignment's signed proof. Historical unscoped proof is accepted only after fresh server readback confirms exactly one matching consignment.

Trip readback now includes a nullable `delivery_receipt_verified_at` per consignment for persistence/reopening. Revoked codes are excluded. Historical trip-wide handover is recognized only for a trip with exactly one consignment; it cannot transfer to every Buyer on a multi-cargo trip. This is an additive read projection using existing permissions/tables, with OpenAPI/client updates. No migration or new dependency.

## Validation

Full Driver suite (411 tests / 61 suites after updating onto main), Driver typecheck/lint (zero errors; existing warnings), scoped tracked API typecheck, focused API contact/receipt/planner tests and OpenAPI/contracts are run. Evidence-screen tests cover earlier verified delivery while a different stop is current, saved quantities/proof, legacy links, correction and normal delivery parity. PIN tests cover exact Buyer/proof selection, ambiguous selection rejection, pooled redirection, restored verification and retry preflight. Repository tests reject another Buyer's proof. Existing successful-post/failed-refresh test now includes the new preflight read before its simulated refresh failure.

No authenticated native/device journey was performed. Prior real-trip read-only evidence showed Vadodara handover verified and Changodar next; these observations establish the cause, not acceptance of the changed UI. No customer quantity, handover, Buyer sign-off, route or approval was rewritten. Existing unrelated untracked helper type errors are excluded from scoped API checking and remain untouched.

## Manual acceptance

1. Open the current Buyer delivery from Pooled stops. Confirm only this Buyer's contact, consignment and booked destination appear.
2. Save actual item quantities and required photos once. Return to the receipt/PIN step without recreating the measurements.
3. Verify this Buyer's code. See Handover verified and final Buyer sign-off pending. Reopening this earlier delivery must show its summary even if the truck is now at another drop.
4. Open the next Buyer: the new destination/reference must be clearly different, with separate actual delivery measurements and PIN.
5. For an ordinary delivery, follow the same sequence; reopen after PIN verification and confirm the code form does not return.
6. Try an old multi-cargo link without a consignment, a foreign ID, revoked/missing proof, network failure after verification and an account switch. No first-Buyer fallback, another Buyer's proof, duplicate measurement or false handover may appear.
