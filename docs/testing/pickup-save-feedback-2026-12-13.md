# Pickup save feedback — 13 December 2026

The reported pickup was server `RECORDED`, with corrected item quantity 1,000 matching planned 1,000, 1,020 kg and 20 packages. The UI nevertheless appended “A recorded measurement is not Fleet approval” to every successful save. Its confirmation prompt warned about review even without differences, and photo badges were hard-coded as pending sync while styled confirmed.

The pickup screen now shows an explicit accepted-measurement success only when the server returns `reviewRequired:false`. True review retains its server assessment, and an unspecified review result gets neutral saved/refresh guidance. Matching pre-save totals receive neutral validation copy; actual differences retain the warning. Successful correction uses the same response-driven result. Departure still runs all existing server checks.

Each displayed pickup photo tracks its own last confirmed upload result. Pending/failed photos retain a pending badge; uploaded photos show Photo uploaded even when the separate quantity operation is still queued. Restored badges use each saved evidence record's sync state. A new photo selection resets confirmation. Refresh does not discard an unuploaded selected photo, and account/trip scope still resets through the keyed form. English and Hindi copy are included.

Validation: full Driver suite **444 tests / 64 suites pass**, typecheck and lint pass. Added coverage includes matching/no-review save, corrected quantity success, server-required review despite matching inputs, upload failure without quantity submission, preserving the pending photo on refresh, restored mixed photo statuses, and uploaded photo versus queued quantity. Existing account-change and audited-correction tests pass.

No backend policy, review threshold, quantity, receipt, PIN or stored evidence changed. No authenticated device walkthrough was performed.

Manual check: reopen a matching pickup, save/correct quantities and confirm there is no approval warning on success. Confirm Photo uploaded appears after upload. Simulate an upload failure and refresh: retain the local photo and pending badge, with no saved-measurement claim. A genuinely flagged measurement must continue to show review pending and its actual reason. Request departure must still enforce the normal pickup checks.
