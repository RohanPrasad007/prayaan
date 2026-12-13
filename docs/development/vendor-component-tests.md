# Vendor component tests

The vendor web app uses Vitest with React Testing Library and jsdom. Run the
cart tests from the root with `npm test --workspace=@vt/vendor-web`.
The root deterministic suite also runs them before a pull request is merged.

The first test slice covers the email OTP sign-in form and the cart page's
boundary with `cartService`: an
empty read, a failed read with retry, a successful quantity update followed by
server revalidation, and a rejected update that leaves confirmed data intact.
It checks labelled login fields, an accessible breadcrumb, and a catalogue link. The tests replace the
service with controlled responses and keep the page under test; they do not
call a live API or assert private state variables.

A failed initial cart read now shows an alert and a retry button. It no longer
looks like a genuinely empty cart. This is the first vendor behavior covered by
component tests; catalogue, checkout, full session lifecycle, and end-to-end
journeys still need their own cases.

The seller fulfilment component suite covers exact selected-business/workspace access, measured cargo requirements, duplicate/lost-response keys, ambiguous refresh failures, carrier readiness/code cache isolation, actual self-dispatch/proof, per-consignment buyer handoff, and stopping a second write after workspace change. See [dated evidence](../testing/vendor-seller-fulfilment-2026-12-11.md).
