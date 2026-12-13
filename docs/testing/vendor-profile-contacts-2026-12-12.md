# Vendor Profile operational contacts — 12 December 2026

Implementation: [Profile contact card](https://trello.com/c/xh2ndxT8). Independent acceptance: [Rohan QA](https://trello.com/c/pvHcNMIW), kept in Review/incomplete. Implementation ownership is Lakshay; independent acceptance belongs to Rohan.

## Delivered behavior

Profile labels account identity as **Your account / Account/login phone**. An absent account phone says “Account phone not set — sign-in uses email.” The selected business's saved onboarding defaults appear in a prominent **Operational contacts** section, with separate Pickup/dispatch and Delivery/receiver summaries. Owners explicitly open the existing editors; members have read-only summaries and unavailable capability types are absent. A load failure offers retry and does not claim the default was lost. Names/phones remain private business data; the displayed role comes from the existing default purpose.

Summary and editor share a single Query per authenticated actor/email, selected business and contact kind. Exact microsecond timestamp protection, single-flight writes, save receipt validation and API readback remain in place. Focus does not refetch default editors. Display-name saving does not remount an open contact draft. A changed actor/business retires old reads and save callbacks. Onboarding behavior, login identity, new-booking receiver confirmation and existing contact snapshots retain their contracts.

## Verification

- Focused Profile/contact/onboarding regression suite: **43 passed**, covering distinct operational/account phones, missing account phone, separate pickup/delivery defaults, owner/member and capability controls, read error/retry versus absence, shared saved-summary readback, display-name draft retention, and late read/save retirement across scope boundaries.
- Full Vendor unit/component suite: **721 passed across 99 files** on the serial rerun. Vendor typecheck and lint passed. [PR #519](https://github.com/LaKsHaY5280/vt/pull/519) contains the implementation; the exact merged revision is recorded on the linked cards.
- Production-build Chromium fulfilment suite: **18 passed**, including the extended email-only onboarding → Profile → edit delivery default → reload → checkout receiver confirmation → existing booked snapshot journey. It verifies the lost onboarding-reply recovery, distinct persisted defaults, unchanged absent login phone, no premature order creation, and unchanged existing shipment contacts.
- The same browser run checks mobile width and no serious/critical Axe violations on Profile. Existing pickup, payment, freight, assignment and delivery-receipt journeys remain covered.
- Documentation link check: **324 Markdown files passed**. Staged and committed implementation secret scans passed.

An initial concurrent full Vendor run had a timeout in the unrelated listing-packing version button test. The unchanged implementation passed all 721 tests serially; no packing behavior or test assertions were weakened to make it pass.

## Acceptance limits and release

Browser tests use controlled API fixtures and synthetic contact declarations, not real account/contact values. They do not establish a new connected-database read/write, independent account-isolation acceptance or a hosted deployment. No API/schema/migration, environment, dependency, phone-data backfill or actual business-data repair is introduced. Canonical database targeting remains vt-staging in tester under akshaytester5280@gmail.com; this task performs no database writes.

Vercel activation remains deferred to **13 December 2026** under the existing account deployment restriction. Rohan's card requests matching-build email onboarding, two businesses/another account, edit/reload/checkout/old-order checks, role restrictions, focus/draft retention and mobile/keyboard acceptance. Record a revision and observed results without publishing real email/phone values. Implementation completion is separate from that independent QA.

The source has Owner: Lakshay and the QA card has Owner: Rohan labels. Direct Trello member assignment remains pending: no extension browser was connected, and the native fallback was interrupted by user input. Do not treat the owner label as verified card membership.
