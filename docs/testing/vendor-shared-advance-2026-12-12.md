# Shared Vendor advance verification — 12 December 2026

Implementation: [shared Checkout/Order advance](https://trello.com/c/vKjyawMS). [Architecture](../architecture/vendor-shared-advance.md). Independent [Rohan QA](https://trello.com/c/steWvtg6) is assigned to Rohan and stays in Review/incomplete. This record covers the local production build with controlled authenticated HTTP fixtures and service/component tests, not a hosted release, actual bank transfer or independent account acceptance.

## Automated evidence

- Full Vendor suite: **745 tests across 100 files passed**. Coverage includes explicit UPI/NEFT/RTGS, no write on opening/selecting/cancelling, unavailable/inconsistent totals, historical schedules, exact large int8 paise, renewed consent for method/price/version/mode/order/account changes, 409/read failure, single flight, retained original unknown request, receipt reconciliation, checkout cleanup failure without repayment, scope retirement, direct-bank guards and existing balance/cancellation regressions.
- Vendor typecheck and ESLint passed with zero errors/warnings.
- Production Next builds for Vendor and Fleet passed through the existing web Playwright harness. All **21 Vendor fulfilment browser journeys passed**, including three directly affected advance journeys: checkout RTGS with receiver/gate/packing guidance and Escape/focus/reopen; existing-order UPI with changed-price reapproval and no extra booking; historical NEFT with preserved due/remainder and explicit same-key/body recovery after a failed response. Desktop/mobile keyboard, cancellation and serious/critical axe checks are included. Outside close and focus restoration passed on the existing-order entry point.
- A full-suite run exposed a pre-existing asynchronous auth-test assertion: its Probe mirrors context in a passive effect after the alert renders. That assertion now waits for the mirrored value; authorization behavior is unchanged. The auth suite and full Vendor suite subsequently passed.

Commands:

```powershell
npm run test --workspace=@vt/vendor-web
npm run typecheck --workspace=@vt/vendor-web
npm run lint --workspace=@vt/vendor-web
npm run test:e2e:web -- vendor-fulfilment.spec.ts
npm run docs:check
npm run contract:check
```

Browser/service fixtures create no shared VT order/payment or bank transaction. A failed browser payment response models an uncertain outcome; separate existing service tests cover a lost response after commit recovered from the actual authorized receipt. Local tests do not prove external bank settlement. No unchanged API/DB suite was needed for this UI/service-only slice.

## Independent acceptance

Rohan should repeat both entry points with each method, a historical placed order and an already-paid order; record matching build/SHA, role/business, request key, selected method and actual receipt. Test Buyer denial/Seller/foreign business, business/account switches with slow replies, unknown outcome/reload, 409/refresh failure, duplicate taps and confirmed-readback failure. Verify mobile reachability, Tab/Enter/Escape/outside close/focus restoration, and direct-bank full-credit/balance/cancellation separation. Hosted activation remains deferred to 13 December; retain honest evidence status.

No schema migration, environment handoff or dependency update is required. PR/SHA and final board status are recorded on the linked implementation and QA cards.
