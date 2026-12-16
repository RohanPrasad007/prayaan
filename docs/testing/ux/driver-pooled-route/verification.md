# Driver Pooled Route — card 423

Stacked on Trip Console PR 627. Focused presentation change: active booked gate/consignment and pickup controls before historical timelines; inspection before an unverified PIN; server-read saved PIN/evidence state; completed route stops and old completed receipts collapsed behind an accessible disclosure. Upcoming stops remain visible without completion shortcuts. Split allocations retain their specific entry point. Newly verified receipt success and historical reconciliation blockers remain visible.

No backend, pooling eligibility, GPS policy, PIN security, measurement approval or stop-completion policy changed. Existing distinct Seller/Buyer verification and server stop ordering remain.

PASS: 72 Driver suites / 518 tests, TypeScript, warning-free Expo lint, production web export. Focused tests include exact current stop/version completion, repeated Seller changes/revocation, separate Buyer proofs/codes, readiness waiting, planned targets, split drops, lost-response readback and compact completed stops. Two added tests assert active controls precede history and inspection precedes PIN without authorizing departure.

Web layout checked with synthetic read-only data at 390×844 and 1280×900. Native Android/iOS, physical GPS, native keyboard/screen reader and fluent Hindi/Kannada acceptance NOT RUN: device access disabled. Web evidence does not certify native UX or a 10/10 result. No real PIN, departure, dispatch, GPS or payment mutation used for screenshots.

Manual acceptance:

1. Open a pooled route with completed Bhiwandi pickup, current Sachin pickup and later Vadodara delivery. Current gate/reference and saved states must appear before history.
2. Expand Completed stops to see Bhiwandi; no completion action should appear there or on a later stop.
3. Before PIN verification, inspection remains available but completion stays blocked. Verify the current Seller's PIN, reopen, and confirm the form stays hidden when server readback confirms verification.
4. Confirm readiness/measurement/evidence failures remain beside current controls; delayed/scheduled pickup target is never a readiness guarantee.
5. Complete the current pickup only after existing server checks pass. Refresh must advance to the server's next stop, never skip automatically.
6. Exercise separate Buyer deliveries, receiver selection/proof/code binding, split allocations and a failed refresh after a verified receipt. No second PIN should be requested for an already verified handover.
7. Check large text, touch targets, English/Hindi and screen reader on a device before final design acceptance.
