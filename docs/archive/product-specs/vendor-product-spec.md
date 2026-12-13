# VT Vendor E-commerce Website

> Historical record — current status: [VT status](../../status.md). Results, owners, paths and configuration below describe the recorded revision/date. Recheck current source and the release guide before executing old commands.

## Version-by-Version Frontend Implementation Plan

**Project:** VT — B2B Wholesale Marketplace & Freight Coordination

**Application:** Responsive vendor website for buyers and sellers

**Implementation approach:** Frontend first, mock data initially, backend integration in later versions

**Frontend team:** One frontend developer

**Backend team:** Separate team

**Plan basis:** Main PRD, Vendor E-commerce UI/UX Specification, and Vendor Web Backend Requirements

**Status:** Proposed implementation sequence; open product decisions remain subject to confirmation

---

# 1. Project objective

Build a complete, responsive VT vendor website where the same vendor account can act as both a buyer and a seller.

The website must support the following end-to-end journeys:

1. A vendor signs in and reaches the dashboard.
2. A buyer searches and filters wholesale products.
3. The buyer reviews product details, seller asking price, and available market benchmarks.
4. The buyer adds products from one or more suppliers to a cart.
5. The buyer reviews quantities, supplier groupings, freight estimates, charges, and the aggregate order total.
6. The buyer reviews and simulates the required order advance payment.
7. The buyer tracks order progress, reviews order history, and reports issues.
8. A seller manages listings, pricing, subscription status, and incoming commercial activity.
9. Buyers and sellers can use the scoped negotiation and RFQ/bidding experience.
10. Vendors receive notifications, access help, and manage supported profile and preference settings.

The application will initially run entirely on **local/mock data**. The complete frontend journey must be testable before the final API integration increments.

## 1.1 Technology stack

Use the technology specified in the main PRD:

- **Language and workspace:** TypeScript in the existing or agreed pnpm workspace monorepo.
- **Web application:** Next.js App Router and React.
- **Styling:** Tailwind CSS v4 and shadcn/ui.
- **Forms and validation:** React Hook Form and Zod.
- **Server-state/query handling:** TanStack Query where useful, especially during API integration.
- **Backend integration target:** Node.js, Express, TypeScript, and Supabase PostgreSQL, owned by the separate backend team.

Do not introduce a different frontend framework or replace the PRD stack without an explicit project decision.

## 1.2 Core implementation rules

- Use **VT** branding throughout the application, replacing HOH branding in the vendor website.
- Keep the buyer and seller experience in one vendor application.
- Make desktop and mobile-web layouts usable; desktop-first is acceptable, but mobile must not be an afterthought.
- Keep business rules and calculations in reusable modules rather than embedding them in screen components.
- Use deterministic mock data so the same test journey produces the same results.
- Represent loading, empty, error, offline, retry, and success states wherever relevant.
- A frontend action is not a confirmed business operation until the backend confirms it.
- Clearly label all simulated payments as **DEMO — NO REAL MONEY MOVED**.
- Do not invent production subscription prices, official integrations, final order status enums, or unapproved commercial policies.
- Keep driver-only and fleet-owner-only operations outside the vendor website. The vendor website may display permitted order and transport progress.

---

# 2. Versioning and delivery rules

Each version should be completed, reviewed, and made stable before starting the next version. The numbers represent implementation increments, not fixed calendar durations.

| Version group | Purpose                                                         |
| ------------- | --------------------------------------------------------------- |
| 0.x           | Project setup, design system, mock-data foundation              |
| 1.x           | Website shell, navigation, authentication, dashboard            |
| 2.x           | Catalogue, search, filters, product details                     |
| 3.x           | Seller listings, pricing, subscription                          |
| 4.x           | Cart, checkout, freight, aggregate order, simulated advance     |
| 5.x           | Negotiation, counteroffers, RFQ and bid comparison              |
| 6.x           | Orders, fulfilment visibility, issues, notifications, support   |
| 7.x           | Complete mock-data journey, frontend hardening, API integration |
| 8.x           | Integrated validation, regression, release readiness            |

**Definition of done for every version**

A version is complete only when:

- Its listed functionality works with the agreed data source.
- Responsive layouts have been checked.
- Loading, empty, validation, error, and confirmation states have been addressed where applicable.
- No known regression has been introduced in previously completed versions.
- The developer can demonstrate the increment using documented steps.
- Any unresolved dependency is recorded rather than hidden by a fake success state.

---

# 3. Detailed implementation increments

## Version 0.1 — Project inspection and frontend setup

**Goal:** Establish a reliable starting point before developing screens.

### Implementation tasks

1. Inspect the existing repository and identify the frontend application, workspace packages, scripts, and current dependencies.
2. Confirm the pnpm workspace structure and the correct Next.js App Router entry points.
3. Configure TypeScript and the required development, linting, formatting, and build commands using the repository's established conventions.
4. Configure Tailwind CSS v4 and shadcn/ui.
5. Establish a clear frontend folder structure for routes, shared components, features, mock data, schemas, types, and utilities.
6. Confirm the local environment setup and document required environment variables without placing secrets in source control.
7. Add a simple VT-branded placeholder page to confirm that the application builds and runs.

### Acceptance criteria

- The application starts locally using documented commands.
- The TypeScript and production build commands pass.
- Tailwind and shadcn/ui components render correctly.
- The folder structure supports independent feature development.
- No business workflow is implemented prematurely.

**Deliverable:** A clean, runnable VT frontend foundation.

---

## Version 0.2 — VT design system and branding

**Goal:** Establish reusable visual rules before building the screens.

### Implementation tasks

1. Replace HOH names, logos, headings, and references in the vendor website with VT branding.
2. Establish design tokens for colours, typography, spacing, borders, shadows, radii, and layout widths.
3. Create reusable buttons, inputs, selects, checkboxes, badges, cards, tables, dialogs, dropdowns, tabs, and alert components.
4. Define consistent visual treatments for:
   - Primary and secondary actions.
   - Product and listing cards.
   - Order status and payment status.
   - Loading skeletons and empty states.
   - Validation messages and error feedback.
5. Establish responsive breakpoints and reusable page containers.
6. Define accessibility conventions for focus, keyboard navigation, labels, contrast, and modal behaviour.
7. Create a basic component showcase for visual review.

### Acceptance criteria

- Core components share consistent styling.
- A component can be updated centrally without manually changing every page.
- The website uses VT branding consistently.
- Components remain usable on narrow mobile screens.
- Branding assets not supplied by the project are not invented as approved official assets.

**Deliverable:** A reusable VT UI foundation.

---

## Version 0.3 — Mock-data architecture and frontend domain models

**Goal:** Allow the entire frontend to be developed independently of the backend.

### Implementation tasks

1. Define TypeScript models for:
   - Vendor and business profile.
   - Product, package, unit, and listing.
   - Market benchmark.
   - Cart and supplier-grouped line items.
   - Freight estimate and allocation.
   - Order and order timeline.
   - Order payment and subscription payment.
   - Subscription and listing entitlement.
   - Offer, counteroffer, RFQ, and bid.
   - Order issue and supporting evidence.
   - Notification, support request, and user preferences.
2. Create mock repositories and service functions for each domain.
3. Separate mock service logic from React components.
4. Create deterministic sample vendors, products, orders, market benchmarks, and transport estimates.
5. Include examples with multiple suppliers and consignments so aggregate order behaviour can be tested.
6. Define consistent simulated loading, validation failure, not-found, empty, and error responses.
7. Use seeded identifiers and predictable timestamps where possible.
8. Add a mock-data reset method for repeatable demonstrations.

### Acceptance criteria

- Screens consume typed service functions rather than embedding datasets directly.
- Mock data supports buyer and seller workflows.
- Multiple suppliers can appear in the same cart and aggregate order.
- The mock service layer can later be replaced by real API services without rewriting every screen.
- Sample market prices are labelled with their source, date, unit, and seeded/indicative status where applicable.

**Deliverable:** A frontend data foundation that supports independent feature implementation.

---

## Version 0.4 — Shared application layout and navigation

**Goal:** Build the structure used by every authenticated screen.

### Implementation tasks

1. Create the public layout for sign-in and authentication-related screens.
2. Create the authenticated application layout.
3. Implement the main navigation for Home, Catalogue, Orders, My Listings, Negotiations/RFQs, Subscription, Notifications, and Profile.
4. Implement responsive desktop navigation and a mobile navigation pattern.
5. Create reusable page headers, breadcrumbs where appropriate, content sections, and action areas.
6. Add a shared notification indicator and account menu.
7. Add a persistent active-order summary or banner where appropriate.
8. Establish a consistent confirmation and error-dialog mechanism.
9. Create reusable loading, empty, unavailable, and retry layouts.

### Acceptance criteria

- Navigation is consistent across authenticated screens.
- Direct navigation to a page does not depend on first visiting the dashboard.
- Active order context remains accessible while browsing other areas.
- Mobile navigation is usable without horizontal overflow.
- No unfinished route leaves the user on a blank page.

**Deliverable:** The navigable VT website shell.

---

## Version 1.1 — Website initialization and sign-in

**Goal:** Complete the first entry point into the website.

### Implementation tasks

1. Build the initialization/loading screen.
2. Implement session-state handling using mock services.
3. Build the sign-in screen using the approved authentication UI from the source specification.
4. Add input formatting, validation, submission state, and clear error messages.
5. Add mock valid-session, expired-session, invalid-session, and unavailable-service scenarios.
6. Preserve a safe intended destination so the user can sign in and continue to the originally requested product or order.
7. Implement sign-out and protected-route presentation.
8. Keep actual authentication and registration policy configurable until confirmed by the product owner and backend team.

### Acceptance criteria

- Valid mock credentials lead to the correct authenticated destination.
- Invalid and expired sessions show useful feedback.
- A sign-in error never exposes private order or payment information.
- Loading does not continue indefinitely.
- A safe deep link is restored after successful mock sign-in.

**Deliverable:** A functional mock-authentication entry journey.

---

## Version 1.2 — Vendor dashboard

**Goal:** Give buyers and sellers one useful starting point.

### Implementation tasks

1. Build the Home dashboard.
2. Show a summary of account/business information supported by the source requirements.
3. Show relevant listing summaries and subscription/listing entitlement status.
4. Show recent and active orders.
5. Show the next relevant action only when the mock state supports it.
6. Display recent notifications and unread counts.
7. Provide quick navigation to Catalogue, My Listings, Orders, and Subscription.
8. Implement empty, loading, partial-data, and error states.
9. Ensure an active order remains visible without forcing the user to return to Home.

### Acceptance criteria

- Buyer and seller tasks can begin from the same dashboard.
- Dashboard data matches the mock detail screens.
- Empty accounts remain understandable and navigable.
- Dashboard actions do not claim that backend work has occurred.
- Active-order information is reachable from the dashboard.

**Deliverable:** A complete mock dashboard.

---

## Version 2.1 — Product discovery and catalogue

**Goal:** Let buyers browse a wholesale marketplace.

### Implementation tasks

1. Build the product discovery screen.
2. Create responsive product cards with key wholesale information.
3. Add catalogue pagination or a clearly defined incremental loading approach.
4. Implement search using mock services.
5. Add supported filters for relevant product fields, such as category, origin, unit, quantity range, and listing availability, subject to the source-defined catalogue fields.
6. Add sorting where supported by the approved product requirements.
7. Implement no-results, empty-catalogue, loading, and retry states.
8. Keep product information consistent across cards, search results, and detail pages.

### Acceptance criteria

- A user can browse the seeded wholesale catalogue.
- Search and supported filters work together.
- Clearing filters restores the expected catalogue.
- Empty results are distinguishable from loading and errors.
- The layout works on desktop and mobile.

**Deliverable:** A usable wholesale product catalogue.

---

## Version 2.2 — Product detail and benchmark presentation

**Goal:** Give buyers enough information to evaluate a listing before purchasing or negotiating.

### Implementation tasks

1. Build the product detail page.
2. Show the product description, package/SKU details, standardized unit, origin, available quantity, and seller information present in the data.
3. Show the seller's asking price separately from any market benchmark.
4. Display the benchmark's source, date, unit, and seeded/indicative status when available.
5. Clearly identify missing or stale benchmark information.
6. Show seller/listing verification information only when supported by the data and label demo or pending states honestly.
7. Add entry points for adding to cart and starting a supported negotiation/RFQ flow.
8. Add quantity and minimum-order validation using shared schemas and mock services.
9. Keep the product context when navigating between detail, cart, and negotiation.

### Acceptance criteria

- Asking price is never presented as the market benchmark.
- Product quantities and units are clearly visible.
- Unavailable or insufficient stock is represented explicitly.
- The user can navigate from a product into the next relevant flow.
- No unsupported verification or live market-data claim appears.

**Deliverable:** A complete product-detail experience.

---

## Version 3.1 — Seller listings: create, edit, and manage

**Goal:** Allow vendors to manage the listings they publish.

### Implementation tasks

1. Build the My Listings screen.
2. Add listing cards or a table showing product, quantity, asking price, status, and supported actions.
3. Build the create-listing form.
4. Build the edit-listing form.
5. Add field validation for product/package selection, units, quantities, origin, and price.
6. Implement listing preview and mock publish/save states.
7. Show publication restrictions when subscription entitlement is inactive.
8. Support draft, active, unavailable, or other statuses only where they are supported by the agreed model.
9. Provide empty, validation-error, submission-error, and confirmation states.

### Acceptance criteria

- A seller can create and edit mock listings.
- The listing appears consistently in My Listings and the buyer catalogue when active.
- Required fields and supported units are validated.
- An inactive subscription blocks publication of new listings in the mock workflow.
- Existing active listings remain available for browsing and purchase according to the PRD rules.

**Deliverable:** A working mock listing-management experience.

---

## Version 3.2 — Listing price rules and inventory presentation

**Goal:** Make seller pricing and available quantity behaviour explicit.

### Implementation tasks

1. Build the asking-price edit interaction.
2. Represent the manual price-edit allowance of **two updates per seller business per IST calendar day**.
3. Use mock service logic to count and validate price-edit actions.
4. Display remaining eligible manual price updates when the rule is applicable.
5. Distinguish manual asking-price edits from counteroffers and RFQ bids.
6. Add clear feedback when the mock limit has been reached.
7. Keep quantity, unit, and listing availability consistent across the catalogue and seller views.
8. Record mock price history or change summaries where supported by the screen requirements.

### Acceptance criteria

- The mock workflow prevents a third manual price update in the same IST calendar day.
- Counteroffers and RFQ bids do not consume the manual listing-price allowance.
- Asking price and market benchmark remain separate.
- The frontend implementation is explicitly treated as a prototype of a rule that the backend must enforce atomically.

**Deliverable:** Seller pricing controls with demonstrable business-rule behaviour.

---

## Version 3.3 — Subscription plan and mock subscription payment

**Goal:** Complete the seller subscription journey without introducing live billing.

### Implementation tasks

1. Build the Subscription screen.
2. Show configurable demo plan information and an explicit demo/unapproved commercial-terms label.
3. Show current subscription status, period, and resulting listing entitlement.
4. Build the subscription checkout/confirmation screen.
5. Simulate pending, success, failure, and cancellation states.
6. Store a distinct mock subscription transaction and history separate from order payments.
7. Update mock entitlement after simulated success.
8. Ensure failure or cancellation leaves the entitlement inactive or pending as appropriate to the selected scenario.
9. Show expired subscription states without removing existing active listings or interrupting accepted orders.

### Acceptance criteria

- A simulated successful subscription activates the mock listing-publication entitlement.
- Failed or cancelled payment does not incorrectly activate the entitlement.
- Subscription payment is separate from order advance payment.
- The interface clearly states that no real money moves.
- Existing active listings remain purchasable and accepted orders remain accessible if a subscription expires.

**Deliverable:** A complete demo subscription journey.

---

## Version 4.1 — Buyer cart and multi-supplier selection

**Goal:** Build the missing cart workflow required for the complete e-commerce journey.

### Implementation tasks

1. Create a cart data model and cart screen.
2. Allow buyers to add products from multiple suppliers.
3. Group cart items by supplier and consignment where appropriate.
4. Allow quantity changes and item removal.
5. Show product, package, unit, seller, quantity, current price, and line subtotal.
6. Validate supported units, minimum order quantities, and available quantities through mock services.
7. Handle changed prices, unavailable listings, and invalid quantities.
8. Preserve cart contents while navigating between the catalogue, product detail, and cart.
9. Add a clear path to checkout.

### Acceptance criteria

- A buyer can build a cart containing items from multiple suppliers.
- Items are grouped and subtotalled consistently.
- Invalid or unavailable items produce actionable feedback.
- The cart does not silently accept changed prices or unsupported quantities.
- The user can recover from validation errors without rebuilding the cart.

**Deliverable:** A functioning multi-supplier mock cart.

---

## Version 4.2 — Checkout and freight estimate

**Goal:** Collect checkout information and present a transparent freight estimate.

### Implementation tasks

1. Build the checkout page and its summary.
2. Collect the origin/destination and other required order inputs supported by the approved requirements.
3. Display each supplier's goods subtotal.
4. Request a mock freight estimate using the cart and route inputs.
5. Show freight allocation by consignment where the scenario requires it.
6. Show aggregate freight separately from goods totals.
7. Show any additional charges only when explicitly configured; default to no unapproved fee.
8. Present estimate assumptions and freshness so an estimate is not mistaken for a guaranteed final quote.
9. Handle incomplete address/route details, unsupported combinations, invalid inputs, and estimate failure.
10. Recalculate the mock estimate when relevant checkout inputs change.

### Acceptance criteria

- Freight is visible separately from goods cost.
- The buyer can understand how the freight estimate contributes to the order.
- The interface does not invent platform commissions or buyer fees.
- An invalid checkout cannot proceed as if the estimate succeeded.
- The UI clearly distinguishes estimated freight from a backend-confirmed order amount.

**Deliverable:** A complete mock checkout and freight-estimate experience.

---

## Version 4.3 — Aggregate order summary and simulated advance payment

**Goal:** Complete the primary purchasing journey with one aggregate order and one simulated advance.

### Implementation tasks

1. Build the final order review page.
2. Show supplier/consignment goods totals, allocated freight, aggregate freight, configured additional charges, and aggregate order total separately.
3. Display the advance amount and remaining balance.
4. Implement the PRD's mock calculation: **advance = 20% of aggregate goods plus allocated freight; remaining balance = 80%**.
5. Build the order-level mock payment interface.
6. Provide the supported simulated method labels: UPI, NEFT, and RTGS.
7. Simulate pending, success, failure, and cancellation states.
8. Record a single aggregate order-level mock payment, not a separate payment per supplier.
9. Show the payment purpose, amount, status, timestamp, and demo reference.
10. Display **DEMO — NO REAL MONEY MOVED** prominently on payment screens and records.
11. After a simulated successful checkout, create the mock aggregate order and navigate to its detail page.
12. Ensure subscription payments continue to use their separate payment context.

### Acceptance criteria

- The order summary reconciles goods, freight, and the total.
- Advance and balance are calculated from the aggregate amount using the agreed rule.
- A failed simulated payment is not displayed as successful.
- The order payment is not split into separate payee payments.
- No real transfer, refund, settlement, or payment-provider integration is claimed.
- Order creation and payment status are represented as separate, explicit states in the mock model.

**Deliverable:** The complete buyer purchase-to-order journey.

---

## Version 5.1 — Direct negotiation and counteroffers

**Goal:** Provide the scoped buyer/seller negotiation experience.

### Implementation tasks

1. Build a negotiation entry point from the product detail and relevant listing/order contexts.
2. Build the offer and counteroffer interface.
3. Display proposed price, quantity, unit, relevant terms, timestamps, participant, and offer validity where supported.
4. Show the asking price and market benchmark separately.
5. Implement mock offer submission, counteroffer, acceptance, and rejection states.
6. Preserve offer history rather than silently replacing earlier terms.
7. Display the accepted commercial terms and their version when an offer is accepted.
8. Keep negotiation actions separate from manual listing-price edits.

### Acceptance criteria

- Buyer and seller can demonstrate a basic offer/counteroffer cycle.
- Accepted terms remain visible in the mock history.
- The interface does not silently modify the listing's base asking price.
- Unsupported advanced auction behaviour is not introduced.
- Final permitted actions and transitions remain subject to the backend contract.

**Deliverable:** A basic direct-negotiation journey.

---

## Version 5.2 — RFQ creation and bid comparison

**Goal:** Provide the required scoped request-for-quotation and bid workflow.

### Implementation tasks

1. Build the RFQ creation form using the approved product, quantity, unit, destination, deadline, and terms fields.
2. Build the RFQ detail page.
3. Build seller bid submission and buyer bid-review screens.
4. Display comparable bid fields side by side.
5. Show bidder, offered price, quantity, unit, validity, and relevant terms.
6. Clearly flag bids that are not directly comparable.
7. Support mock bid submission, editing where allowed, acceptance, and closure states according to the agreed interaction model.
8. Preserve the RFQ and bid history.
9. Provide empty, expired, invalid, and no-bids states.

### Acceptance criteria

- A buyer can create and review a mock RFQ.
- Sellers can submit mock bids.
- The buyer can compare bids and identify material differences.
- RFQ bids do not consume the daily manual listing-price allowance.
- Advanced auctions and unapproved RFQ policies are excluded.

**Deliverable:** A demonstrable basic RFQ and bid-comparison workflow.

---

## Version 6.1 — Orders list, details, and history

**Goal:** Give buyers and sellers a consistent view of order state.

### Implementation tasks

1. Build the Orders list and order-history screen.
2. Add appropriate filtering or grouping for active, completed, and cancelled orders when supported by the agreed model.
3. Build the Order Details page.
4. Display supplier/consignment information, accepted product terms, quantity, totals, payment state, and relevant participant information.
5. Display order status and timeline events.
6. Show the current and previous accepted contract/terms version when available.
7. Display permitted fleet-owner, vehicle, driver-assignment, and trip-progress information when available.
8. Add the active-order map/tracking presentation where data supports it; use an honest placeholder when live location is not available.
9. Keep status labels and permitted actions driven by the agreed model rather than inventing final backend enums.
10. Add loading, empty, not-found, error, and stale-data states.

### Acceptance criteria

- An order created during checkout appears in Orders and Order Details.
- Order history remains accessible after completion.
- Displayed totals and accepted terms match the order record.
- Transport information is presented as read-only vendor information where required.
- The vendor website does not perform driver-only dispatch or trip mutations.

**Deliverable:** Complete mock order management and tracking views.

---

## Version 6.2 — Fulfilment visibility and evidence screens

**Goal:** Implement the vendor-side fulfilment screens from the existing UI/UX inventory without crossing role boundaries.

### Implementation tasks

1. Implement the relevant vendor-facing fulfilment and dispatch information screens from V07–V13.
2. Build the permitted dispatch/arrival checklist and quantity presentation.
3. Build the image/evidence review interface where vendor submission is approved.
4. Build the fulfilment verification screen only according to the confirmed participant and verification workflow.
5. Build the fulfilment summary.
6. Display trip milestones, document references, and progress supplied by mock services.
7. Provide clear states for pending, blocked, failed, and completed milestones.
8. Keep fleet-owner vehicle selection, driver assignment, driver acknowledgement, and driver-only trip updates outside this website.
9. Mark demo document references as demo; do not claim official issuance or integration without verified support.

### Acceptance criteria

- The vendor can inspect the allowed fulfilment state and relevant evidence.
- Role-inappropriate actions are not presented as available.
- The screen does not imply a trip update succeeded merely because a button was clicked.
- Missing integrations and pending decisions remain clearly identified.

**Deliverable:** Vendor-facing fulfilment and transport-progress views.

---

## Version 6.3 — Order issues and disputes

**Goal:** Let users report and track order problems with evidence.

### Implementation tasks

1. Build the Report Order Issue form.
2. Add the supported issue categories and required fields once confirmed.
3. Allow the user to attach or review mock evidence and notes.
4. Build the issue detail and status screen.
5. Display issue history, timestamps, evidence references, and the current state.
6. Show the PRD's 48-hour response/triage target without promising automatic resolution.
7. Represent a mutually agreed outcome only when both parties have agreed in the mock scenario.
8. Keep unresolved issues open.
9. Add a confirmation prompt before discarding an issue draft containing unsaved information.

### Acceptance criteria

- A user can submit and inspect a mock issue.
- Evidence and timestamps remain associated with the issue.
- The UI does not automatically determine liability.
- An unresolved issue does not appear resolved.
- The response/triage target is not presented as a guaranteed resolution deadline.

**Deliverable:** A complete mock issue-reporting and dispute-tracking journey.

---

## Version 6.4 — Notifications, profile, and support

**Goal:** Complete the supporting vendor experience.

### Implementation tasks

1. Build the Notifications Centre and notification-read state.
2. Support deep links from notifications to the relevant product, order, payment, or issue.
3. Restore the intended destination after mock sign-in where appropriate.
4. Build Profile and Settings using only approved profile fields and preferences.
5. Build Help and Contact Support.
6. Build the Support Request form and confirmation.
7. Add validation, submission feedback, empty states, and error states.
8. Implement the reusable confirmation, error, and permission dialogs from the existing screen inventory.
9. Make notifications informational; retrieve current order or issue state from the relevant mock service.
10. Keep unsupported contact channels, notification events, profile permissions, and support commitments configurable pending decisions.

### Acceptance criteria

- Users can read and navigate from mock notifications.
- Notification state does not become the sole source of truth for orders.
- Supported profile preferences can be changed and reflected in the UI.
- Support requests have clear confirmation and failure states.
- The relevant supporting screens are reachable from the main navigation.

**Deliverable:** Complete supporting vendor screens.

---

## Version 6.5 — Offline, sync, retry, and shared error handling

**Goal:** Make the website resilient to common failure states.

### Implementation tasks

1. Implement a reusable connectivity/sync indicator.
2. Add offline and service-unavailable banners.
3. Add safe retry interactions for supported operations.
4. Preserve unsaved form data when navigating back where appropriate.
5. Warn before discarding issue drafts or other important unsaved inputs.
6. Keep the current order context visible during system errors.
7. Distinguish queued, retrying, failed, and confirmed actions in the mock experience.
8. Avoid implying that an operation has been queued durably unless the actual implementation supports it.
9. Test expired-session, unavailable-service, and retry scenarios.
10. Keep caching and queued mutation policy subject to the agreed security and backend contract.

### Acceptance criteria

- Offline and error states are understandable.
- Retry does not silently create duplicate orders, payments, or issues in the mock model.
- Important user input is not discarded unexpectedly.
- The UI distinguishes local input from confirmed server state.
- No fake persistent offline-sync capability is claimed.

**Deliverable:** Reusable resilience and error-state handling.

---

# 4. Complete frontend validation before backend integration

## Version 7.1 — End-to-end mock journey and data consistency

**Goal:** Demonstrate the complete VT vendor journey using mock data only.

### Implementation tasks

1. Connect all completed screens through the mock service layer.
2. Run the buyer journey from catalogue to cart, checkout, freight, aggregate order, and simulated advance payment.
3. Run the seller journey from subscription selection to listing creation, editing, and price-limit feedback.
4. Run the direct-negotiation and RFQ/bidding scenarios.
5. Run order tracking, order history, fulfilment visibility, and issue-reporting scenarios.
6. Verify that listing, cart, accepted terms, order totals, payment state, and subscription entitlement remain consistent.
7. Create documented seeded scenarios for successful and failed paths.
8. Test multiple suppliers and consignments in one aggregate order.
9. Verify that subscription expiry does not block purchases of existing active listings or interrupt accepted orders.
10. Ensure all simulated payment views are visibly labelled.

### Acceptance criteria

- The complete buyer and seller journeys can be demonstrated without a backend.
- A single seeded scenario produces consistent data across the relevant screens.
- Failures and cancellations have predictable outcomes.
- No screen depends on an undocumented hard-coded data assumption.
- All required routes are navigable.

**Deliverable:** A complete, coherent mock-data frontend.

---

## Version 7.2 — Responsive, accessibility, and interaction audit

**Goal:** Polish the complete website before API integration.

### Implementation tasks

1. Review every route at desktop, tablet, and mobile-web widths.
2. Fix overflow, clipped content, broken tables, and unusable dialogs.
3. Verify keyboard navigation, visible focus, form labels, validation announcements, and modal interactions.
4. Review loading skeletons, empty states, error messages, and confirmation feedback.
5. Remove duplicate UI patterns and consolidate reusable components.
6. Review navigation labels, action wording, date formatting, currency formatting, quantity units, and status labels.
7. Confirm VT branding is consistent across public and authenticated screens.
8. Test slow, failed, empty, and offline mock scenarios.
9. Run the project's lint, type-check, and production build commands.

### Acceptance criteria

- All core journeys work on desktop and mobile-web layouts.
- No known critical layout or navigation defect remains.
- Forms and dialogs are usable with keyboard interaction.
- The application builds without unresolved type errors.
- The frontend is stable enough for API integration.

**Deliverable:** A reviewed frontend release candidate using mock data.

---

# 5. Backend API integration

The backend team works separately. API routes listed in the backend requirements are proposals until the teams confirm the actual API contract.

The frontend developer should not wait for every backend endpoint to exist before preparing integration adapters and testing the rest of the website.

## Version 7.3 — API contract alignment and frontend service adapters

**Goal:** Prepare the mock services to be replaced incrementally by real APIs.

### Implementation tasks

1. Review the backend team's agreed endpoint list, request/response schemas, error format, authentication behaviour, and status vocabulary.
2. Create a written mapping between frontend domain models and backend API models.
3. Implement typed API client functions for the agreed endpoints.
4. Separate API transport from domain-level service functions.
5. Configure environment-based API URLs without embedding secrets.
6. Implement shared request/error handling and appropriate loading states.
7. Define the selected strategy for mock versus real services in local development.
8. Document endpoints that are not yet available.
9. Confirm how session expiry, validation errors, conflict responses, and retryable failures are represented.
10. Keep mock mode available for repeatable UI development and regression testing.

### Acceptance criteria

- API calls are centralized and typed.
- Feature screens do not make scattered raw network calls.
- Mock and real service implementations follow compatible interfaces.
- API mismatches are documented and surfaced.
- The frontend does not invent endpoint behaviour where the contract is incomplete.

**Deliverable:** A frontend API integration layer ready for incremental adoption.

---

## Version 7.4 — Integrate authentication, dashboard, and catalogue APIs

**Goal:** Replace mock data for the website's initial and discovery flows.

### Implementation tasks

1. Integrate the agreed session and vendor identity endpoints.
2. Integrate sign-in and session expiry behaviour.
3. Integrate dashboard summary and account data.
4. Integrate catalogue listing, search, filters, and product detail.
5. Integrate supported listing reads.
6. Connect loading, empty, validation, and error states to actual API responses.
7. Confirm safe navigation and deep-link restoration after authentication.
8. Verify authorization-sensitive data is not displayed before the session is valid.

### Acceptance criteria

- The initial website journey works with the available backend.
- Catalogue and product detail show API-sourced data.
- Session failures are handled correctly.
- No private data is exposed before authentication.
- Remaining mock-dependent features are clearly identified.

**Deliverable:** Integrated authentication and product discovery.

---

## Version 7.5 — Integrate listings, price rules, and subscription

**Goal:** Replace mock seller-management operations with backend-confirmed results.

### Implementation tasks

1. Integrate listing creation, editing, and listing-status updates.
2. Integrate server-side listing validation.
3. Integrate the server-enforced manual asking-price update limit.
4. Integrate subscription plan/status and the separate subscription payment context.
5. Reflect entitlement changes returned by the backend.
6. Handle duplicate submissions, validation errors, conflicts, and expired sessions.
7. Ensure the UI does not optimistically claim that publication or subscription activation succeeded before confirmation.

### Acceptance criteria

- Listing mutations are based on server responses.
- The daily price-edit rule is enforced by the backend, not just the frontend.
- Subscription entitlement reflects backend-confirmed state.
- Subscription payment remains separate from order payment.
- Existing active listings and accepted orders follow the PRD's subscription rules.

**Deliverable:** Integrated seller listings and subscription management.

---

## Version 7.6 — Integrate cart, checkout, freight, orders, and simulated payment

**Goal:** Connect the main purchasing flow to the backend.

### Implementation tasks

1. Integrate cart/checkout validation using the agreed API contract.
2. Integrate authoritative freight estimates and allocations.
3. Integrate order creation and order summary.
4. Display server-calculated goods totals, freight, aggregate order total, advance, and balance.
5. Integrate the agreed simulated payment workflow.
6. Display the backend-confirmed payment purpose, state, amount, and reference.
7. Integrate order detail, history, and timeline.
8. Handle stale estimates, changed prices, unavailable inventory, validation failures, and duplicate submissions.
9. Reconcile the frontend with the backend's order and payment states.
10. Preserve the demo-payment disclaimer throughout the journey.

### Acceptance criteria

- The backend is authoritative for order totals, freight, and order validation.
- Client-submitted totals are never trusted as the final amount.
- A frontend success screen appears only after the appropriate backend response.
- Aggregate advance payment remains one order-level mock record.
- No live payment-provider or real-money operation is introduced.

**Deliverable:** Integrated checkout and order management.

---

## Version 7.7 — Integrate negotiation, RFQ, issues, notifications, and support

**Goal:** Connect remaining scoped vendor workflows.

### Implementation tasks

1. Integrate offers, counteroffers, RFQ creation, bids, and accepted terms where supported by backend endpoints.
2. Integrate issue creation, evidence references, and issue detail.
3. Integrate notifications and read-state updates.
4. Integrate supported profile/preferences and help/support endpoints.
5. Integrate order progress and document references where available.
6. Handle backend permission failures and unavailable optional features.
7. Confirm notification deep links open the current relevant record.
8. Remove mock-only assumptions from integrated workflows.
9. Keep missing backend capabilities clearly marked and non-blocking for unrelated pages.

### Acceptance criteria

- Integrated actions use backend-confirmed states.
- Accepted commercial terms and issue evidence remain consistent.
- Notifications do not replace the source-of-truth record.
- Driver-only and fleet-owner-only operations remain outside vendor scope.
- Unavailable integrations do not appear operational when they are not.

**Deliverable:** Integrated supporting workflows and commercial interactions.

---

# 6. Final integration and release readiness

## Version 8.1 — End-to-end integrated testing

**Goal:** Verify the complete website against the available backend.

### Implementation tasks

1. Test the complete buyer journey using the shared seeded dataset.
2. Test the seller journey, including subscription entitlement and listing publication.
3. Test multiple suppliers, multiple consignments, freight allocation, and aggregate totals.
4. Test the simulated advance payment and failure/cancellation paths.
5. Test negotiation and RFQ scenarios.
6. Test order progress, evidence, issues, and notifications.
7. Test authorization and role boundaries.
8. Test session expiry, backend validation failures, unavailable endpoints, and retry behaviour.
9. Compare frontend values with backend-calculated values and stored order/payment states.
10. Record defects and fix critical and high-priority issues before release.

### Acceptance criteria

- Critical end-to-end journeys pass against the agreed backend environment.
- The UI matches backend-confirmed order, subscription, and payment states.
- No frontend-only calculation is treated as authoritative.
- Security-sensitive and role-restricted actions are not available through the wrong interface.
- Remaining defects and unavailable integrations are documented.

**Deliverable:** An integrated and tested release candidate.

---

## Version 8.2 — Release preparation and handover

**Goal:** Prepare the frontend for deployment and ongoing development.

### Implementation tasks

1. Run the production build and required code-quality checks.
2. Review environment configuration and remove test-only settings from the production configuration.
3. Verify routes, deep links, error handling, and refresh behaviour.
4. Review user-visible text, VT branding, payment disclaimers, and demo labels.
5. Document setup, run, build, test, and deployment commands.
6. Document the mock-data mode and how to run repeatable demonstration scenarios.
7. Record API dependencies, known limitations, unresolved product decisions, and remaining defects.
8. Coordinate final verification with the backend team.
9. Prepare the release checklist and handover notes.

### Acceptance criteria

- The frontend builds successfully for the target deployment environment.
- Setup and test instructions are reproducible.
- Known limitations are documented.
- Demo payment behaviour cannot be mistaken for real payment processing.
- Product and backend dependencies are visible to the team.

**Deliverable:** A release-ready VT vendor frontend and implementation handover.

---

# 7. Screen coverage checklist

The existing 22-screen UI/UX inventory should remain traceable through implementation.

| Existing screen ID | Screen                                              | Planned version                    |
| ------------------ | --------------------------------------------------- | ---------------------------------- |
| V01                | Splash / app initialization                         | 1.1                                |
| V02                | Sign in                                             | 1.1                                |
| V03                | Permission primer and browser permission prompts    | 1.1 / 6.4                          |
| V04                | Home dashboard                                      | 1.2                                |
| V05                | Assigned orders list                                | 6.1                                |
| V06                | Order details                                       | 6.1                                |
| V07                | Active order map / order tracking                   | 6.1                                |
| V08                | Product discovery and search filters                | 2.1                                |
| V09                | Dispatch arrival / dispatch checklist               | 6.2                                |
| V10                | Inventory, minimum order, and pricing               | 3.1 / 3.2 / 6.2                    |
| V11                | Image capture / evidence review                     | 6.2 / 6.3                          |
| V12                | Fulfilment verification                             | 6.2, subject to confirmed workflow |
| V13                | Fulfilment summary                                  | 6.2                                |
| V14                | Report order issue / dispute                        | 6.3                                |
| V15                | Order issue details and status                      | 6.3                                |
| V16                | Notifications centre                                | 6.4                                |
| V17                | Profile and settings                                | 6.4                                |
| V18                | Help / contact support                              | 6.4                                |
| V19                | Help / support request                              | 6.4                                |
| V20                | Order history and order detail                      | 6.1                                |
| V21                | Offline / sync error banner and retry sheet         | 6.5                                |
| V22                | Generic confirmation, error, and permission dialogs | 0.4 / 6.4 / 6.5                    |

The following additional screens and workflows are required to complete the selected scope, even though they are not fully defined in the existing 22-screen inventory:

| Additional workflow                         | Planned version |
| ------------------------------------------- | --------------- |
| Product listing creation and editing        | 3.1             |
| Manual asking-price edit rule               | 3.2             |
| Subscription and mock subscription payment  | 3.3             |
| Multi-supplier cart                         | 4.1             |
| Checkout and freight estimate               | 4.2             |
| Aggregate order summary and advance payment | 4.3             |
| Direct negotiation and counteroffers        | 5.1             |
| RFQ and bid comparison                      | 5.2             |

---

# 8. Important product decisions and dependencies

These decisions must not be silently converted into fixed behaviour. They should be tracked with the product owner and backend team.

| Decision / dependency                      | Required handling                                                                                                                    |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| Authentication and registration            | Use the approved sign-in contract; confirm exact account creation and verification behaviour.                                        |
| Order status vocabulary and transitions    | Use the backend's agreed status contract; the UI lifecycle in the source is illustrative.                                            |
| Cart and checkout API contract             | Backend and frontend teams must agree on payloads, validation, and supplier/consignment grouping.                                    |
| Freight calculation                        | Backend is authoritative; confirm estimate inputs, allocation response, assumptions, and freshness.                                  |
| Inventory reservation and overselling      | Confirm availability validation and reservation/release rules before treating quantities as final.                                   |
| Payment contract                           | Mock only; no live banking, Razorpay, real settlement, or split payee payment.                                                       |
| Subscription terms                         | Demo-configured price and period only until production terms are approved.                                                           |
| Manual price-update limit                  | Two manual asking-price updates per seller business per IST calendar day; backend enforcement is mandatory.                          |
| Negotiation and RFQ behaviour              | Implement basic scoped workflows; confirm final allowed transitions and bid validity rules.                                          |
| Verification and fulfilment responsibility | Confirm who may submit each milestone and which verification code workflow applies.                                                  |
| Cancellation and returns                   | Confirm eligibility, allowed timing, freight recalculation, and any refund/amount-due adjustments before implementation.             |
| Issues and disputes                        | Preserve evidence and timestamps; do not automate liability decisions.                                                               |
| Product imagery and storage                | Confirm approved image sources, upload approach, and storage contract.                                                               |
| Notifications and support                  | Confirm supported events, contact channels, and service expectations.                                                                |
| Offline and retry behaviour                | Confirm which operations can be queued safely and how duplicates/conflicts are prevented.                                            |
| Fleet/driver integration                   | Vendor site reads permitted progress; actual vehicle assignment and driver-only trip updates remain in their respective experiences. |

---

# 9. Frontend and backend responsibility boundary

## Frontend developer

Responsible for:

- VT visual system and responsive website.
- All listed screens and interactions.
- TypeScript domain models and Zod form schemas.
- Mock repositories, deterministic test data, and repeatable demo journeys.
- Frontend validation and user feedback.
- API client adapters and integration with agreed endpoints.
- Displaying backend-confirmed states and handling failures.
- Frontend regression, accessibility, and release documentation.

## Backend team

Responsible for:

- Authentication and authorization enforcement.
- API contracts, validation, and data persistence.
- Authoritative order totals and freight calculations.
- Inventory and listing-price rules.
- Subscription entitlement and separate subscription-payment records.
- Order and payment state transitions.
- Evidence storage/access control and issue state.
- Server-side security, conflict handling, and duplicate-operation protection.
- Integration with the agreed fleet-owner and driver workflows.

## Shared responsibilities

- Agree API contracts before integration.
- Maintain consistent seeded demo records across the related applications.
- Review unresolved product decisions.
- Verify end-to-end behaviour.
- Ensure demo-only behaviour is clearly distinguished from production functionality.

---

# 10. Final completion checklist

The vendor website is ready for the intended demonstration when all applicable items below are complete:

-

    VT branding is consistent throughout.

-

    The main PRD technology stack is used.

-

    The 22 existing UI/UX screens are covered.

-

    Catalogue search, filtering, and product details work.

-

    Sellers can create and manage listings.

-

    The daily manual asking-price rule is represented in the frontend and enforced by the backend.

-

    Subscription selection, mock payment, and entitlement states work.

-

    Buyers can create multi-supplier carts.

-

    Checkout displays freight estimates and allocations.

-

    Aggregate order totals, advance, and balance are clear.

-

    Mock order payment is explicitly labelled as simulated.

-

    Basic negotiation and RFQ/bidding flows are implemented.

-

    Orders, timelines, permitted fulfilment information, and history are available.

-

    Issues, evidence, notifications, profile, and support screens are covered.

-

    Loading, empty, error, offline, and retry states are addressed.

-

    Complete journeys pass with mock data before API integration.

-

    API integration uses backend-confirmed responses and states.

-

    Backend-calculated totals are authoritative.

-

    Driver-only and fleet-owner-only actions are excluded from the vendor website.

-

    Production and demo limitations are documented.

-

    The integrated application passes the agreed release checks.

**Implementation principle:** Finish each increment as a working, testable frontend slice. Complete and validate the full mock-data website before replacing the mock services with the backend team's APIs. Keep unresolved product decisions visible throughout development rather than guessing their answers.
