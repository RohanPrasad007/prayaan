# Vendor shared controls and browser journeys — 12 December 2026

Implementation: [Vendor shared UI card](https://trello.com/c/QgzCIK5p). Independent acceptance: [Rohan QA](https://trello.com/c/0dJ7CdZa), actually assigned to Rohan and kept Review/incomplete. Lakshay is the sole current implementation assignee; the prior app owner was removed from this card.

## Scope and code

The contact, freight and consignment-fulfilment slices now import existing `@vt/ui` Button/Input/Alert primitives instead of Vendor-local duplicates. Default/booking contact forms and checkout receiver fields use shared field grouping, labels, descriptions and validation errors; the receiver group has a named FieldSet. Name and phone controls expose `aria-invalid` and their exact error/help text through `aria-describedby`.

The [adoption inventory](../design/shared-ui.md) names each migrated slice. Local primitives remain for unrelated pages. This does not migrate every Vendor component or change component dependencies/theme. The existing single-flight/version, receipt/readback, scope-retirement, optimistic timestamp and payment/packing/handover contracts are preserved.

## Executed verification

- **721 Vendor unit/component tests / 99 files passed**, including contact validation error accessibility.
- **99 focused tests / nine files passed** across Profile, contact service/editor, consignment fulfilment, carrier panel and Order Details.
- **19 production-build Chromium fulfilment journeys passed**, first while creating the two baselines and then against the reviewed images without snapshot updates. Fleet and Vendor production builds run through the web harness. The additional targeted baseline-framing/pointer check also passed.
- Vendor typecheck and lint passed; documentation links passed across **326 Markdown files**. Secret scan outcomes are recorded with the merged revision on the source/QA cards.
- No serious/critical Axe violations in the checked Profile/contact and existing fulfilment/checkout flows; mobile checks find no document-width overflow. This is scoped automated evidence, not a claim of a complete accessibility certification.

The added journey verifies a failed Seller contact lookup hides saved data rather than claiming it is absent; explicit keyboard retry loads it; invalid keyboard submission exposes linked name/phone errors; a failed save preserves the draft and creates no confirmed fixture write; explicit retry saves once. Switching to the selected Buyer business removes the Seller contact/draft and loads the separate delivery default. A pointer click can reach the mobile Edit action. Existing journeys retain email-only onboarding → Profile → edit → reload → checkout receiver confirmation, unchanged booked contacts, readiness/blocker recovery, exact receipt selection, expiry, freight consent and old-scope result retirement.

## Visual baselines and repeat command

The reviewed controlled-data images are `tests/e2e/web/__screenshots__/vendor-operational-contacts-desktop.png` and `vendor-operational-contacts-mobile.png`, at explicitly pinned **1280×800** and **390×844**, with CSS-scale screenshots, disabled animation/caret and a maximum 1% differing-pixel ratio. The test waits for fonts and centers the mobile section to keep its actions above fixed navigation. The images contain synthetic contacts only.

Run `npm run test:e2e:web -- vendor-fulfilment.spec.ts --workers=1` from the repository root. The test harness builds/serves both web apps locally. To approve an intended visual change, run the same suite with `--grep 'shared contact controls' --update-snapshots`, inspect both images, then run without updates to prove the comparison passes. These baselines were reviewed on the current Windows Chromium runner; another OS/browser/font environment may require a separately reviewed baseline.

## Release and independent acceptance

No API contract, schema, migration, environment variable, credential, dependency or real business-data mutation is introduced. Browser routes use controlled API fixtures; they do not prove real-account authorization, a database write, actual bank settlement, SMTP delivery, installed Driver execution or a deployed release. Canonical DB targeting remains vt-staging / tester / akshaytester5280@gmail.com; no database operation was needed here.

Rohan's QA card covers matching-build owners/members and independent businesses/accounts, focus/draft retention, mobile/keyboard/pointer behavior and unchanged commercial/receipt gates. Vercel hosted activation remains deferred to **13 December 2026** under the account deployment restriction. Implementation completion does not close independent QA.
