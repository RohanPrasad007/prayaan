# Driver Pickup — card 424

Stacked on Pooled Route PR 628. Selected Seller/gate reference now leads instead of trip-wide guidance and technical vehicle/stop IDs. Dock choices wrap with accessible selected state and 48px targets. Arrival and inspection remain independent from PIN verification; conflicting inspection copy is corrected. Existing readiness, code validation, lost-response/reopen and server loading guards remain.

The booked pickup gate comes from the selected consignment's origin. Missing pooled origin stays unavailable rather than substituting the first trip gate. Original booking/contact values are not changed.

PASS: 72 Driver suites / 521 tests, TypeScript and warning-free Expo lint. Production web export is checked separately in the PR. Added tests for Sachin selected amid Mumbai-origin cargo, missing pooled gate recovery and independent pre-PIN inspection. Existing code tests retain wrong/expired/reissued/fresh-code snapshot, transport-error retry, duplicate verification and Hindi coverage.

Native device, physical GPS, native keyboard/accessibility and fluent language acceptance NOT RUN: device access disabled. This follow-up has source/component validation; authenticated end-to-end pickup and native visual certification remain required before calling it 10/10. No real handover, arrival, departure or dispatch mutation used for verification.

Manual acceptance:

1. Open Sachin's pickup from a pooled shipment while the trip starts in Mumbai. Gate, contact, selected dock and PIN request must all belong to Sachin.
2. Switch dock selections and verify the code draft clears; wrapping choices remain accessible with no clipped references.
3. Record arrival and inspect before a Seller PIN. No action may imply authorization to load/depart.
4. Exercise current unready/unknown/ready snapshots, wrong/expired/reissued codes and lost verification responses. Server-confirmed PIN state must hide the form after reopen.
5. Remove the selected origin projection: show unavailable gate/contact, never Mumbai fallback for a pooled consignment.
6. Check loading, error, rejected/reassigned access, large text, keyboard and English/Hindi on an Android device.
