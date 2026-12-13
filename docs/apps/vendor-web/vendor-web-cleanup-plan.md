# Vendor web cleanup and release verification

## Scope

The VT vendor portal uses the VT API for catalogue, identity, carts,
orders, fulfilment, and account data. Retire browser-local demo records,
invented operational details, and controls with no working service. Keep
test fixtures at the test boundary, negotiated-cart drafts scoped to the
signed-in user and business, and visible simulation labels on the API-backed
demo payment and subscription flows.

## Implementation checklist

| Area                             | Release acceptance                                                                                                                                                                                                                                                                                                                        | Evidence                                                                                           |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| API-only configuration           | The vendor app requires a public API origin. Hosted builds also require the server proxy upstream. Environment templates, CI, and browser tests use the same contract.                                                                                                                                                                    | [Environment guide](../../getting-started/environment.md) and `npm run env:check`                  |
| Catalogue, listings, and account | Use connected records and references. Missing fields have neutral labels or empty states. Failed requests show an error and can be retried where appropriate. Search on mobile supports both results and empty states.                                                                                                                    | [Catalogue browser tests](../../../tests/e2e/web/vendor-catalogue.spec.ts) and vendor unit tests   |
| Workspace dashboard              | Queries are scoped to the selected business. Trade Chat and dashboard summaries use separate cache entries. A failed read is distinguishable from a genuine zero.                                                                                                                                                                         | [Dashboard](../../../apps/vendor-web/src/components/dashboard/WorkspaceDashboard.tsx)              |
| Cart and checkout                | Quantity adjustments use the normal cart mutation. Checkout collects an address and city, keeps standard and negotiated items separate, and uses confirmed gate selection and shows VT-calculated freight separately from accepted goods totals; legacy quotes remain supported. The advance receipt uses the amount recorded by the API. | [Browser checkout test](../../../apps/api/src/vendor-checkout-browser-db.test.ts)                  |
| Order and fulfilment             | Only real consignments and reported dates appear. The API supplies commitments, codes, disputes, and tracking. Missing details have a neutral state. The printable order summary uses recorded amounts and order details.                                                                                                                 | [Order adapter](../../../apps/vendor-web/src/services/api/order-api.service.ts) and its unit tests |
| Subscriptions and payments       | Remove hidden entitlement overrides and scenario controls. A demo checkout and its receipt belong to the selected business. Report success only when the API confirms it.                                                                                                                                                                 | [Subscription tests](../../../apps/vendor-web/src/services/api/subscription-api.service.test.ts)   |
| Support                          | Provide FAQs and a mail link to the configured support address. Show an unavailable state when an address is absent. The UI never assigns a ticket number or promises a response time.                                                                                                                                                    | [Support page](../../../apps/vendor-web/src/app/support/page.tsx)                                  |
| Branding and dead code           | Use the configured name and support contact in user-facing copy. Preserve established environment names and storage keys used for compatibility. Remove dead mock, tracking, and payment controls.                                                                                                                                        | Vendor lint, typecheck, build, and source inspection                                               |

## Quality gates

1. **Local checks.** Run the vendor typecheck, lint, unit tests, and production
   build with Node 26. Run the root environment, documentation, and OpenAPI
   checks from the same checkout. A removed switch, endpoint, or component
   should have no stale callers in active tests or deployment tooling.
2. **Browser checks.** Run the vendor catalogue suite. Run
   `npm run test:e2e:vendor-db` with a disposable local database to verify a
   signed-in buyer, a saved delivery address, the recorded advance, and the
   resulting order. Use the [web test guide](../../testing/web-e2e.md).
3. **Protected preview checks.** Run signed-in buyer and seller journeys on
   the deployed revision. Cover tenant switching, catalogue and cart,
   negotiated checkout, listing publication, freight quote acceptance,
   and handoff and delivery. Check keyboard navigation and responsive layout
   on those screens. Record the deployment revision and results in the PR.
   Confirm the configured support mailbox accepts mail before publishing it.

A passing local suite establishes confidence in the changes covered by that
suite. Use the [release checklist](../../team/release-checklist.md) to record
the deployment and the remaining product gates.
