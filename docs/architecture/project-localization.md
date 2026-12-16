# Project localization

VT uses bundled English, Hindi and Kannada presentation across Admin, Fleet,
Vendor/Buyer and Driver. The implementation card is
[full project localization](https://trello.com/c/l1Zb1zdT). This document describes
the consolidated implementation in [PR #618](https://github.com/LaKsHaY5280/vt/pull/618); it is
not a claim that fluent speakers or physical Android users have accepted it.
See the [verification record](../testing/project-localization-2026-12-14.md) for
current evidence and outstanding acceptance.

## Languages and preference

`@vt/i18n` defines `en | hi | kn`, mapped to `en-IN | hi-IN | kn-IN`. Unknown
language values fall back to English. Resources are bundled; there is no runtime
translation provider, missing-key upload or global mutable request language.
Hindi and Kannada additions are drafts requiring fluent terminology and safety
review. Preparation used app-owned source copy, without sending private records.

Web apps retain the public `vt_language` preference independently of authentication,
selected business and Query state. Their root providers survive account resolution
and do not remount workflows on language changes. `useOptionalVtLanguage` gives
standalone component previews deterministic English without a second persistence
store. Pending presentation callbacks read the current provider snapshot.

Driver retains its existing `vt_driver_language` storage and hydration/race/write
behavior. It now supports Kannada in the same native selector and catalogue;
non-English text uses script-capable native fallback and accessibility language.
Changing language does not clear drafts, alter identity, send OTPs, read notifications,
select a business or submit/retry an offline mutation.

## Application boundaries

| Surface      | Presentation implementation                                                                                                                                                                                                                                          |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Admin        | Existing registered Admin namespaces, sign-in, navigation, queues, reviews, staff, lookup and bounded recovery; request-language header reaches the API through its proxy.                                                                                           |
| Fleet        | Existing auth/access/onboarding/navigation/dashboard/profile/notification namespaces plus `vtFleetWorkflows` for assignments, vehicles, Drivers, holds, pooling, routing, payments, documents and related forms.                                                     |
| Vendor/Buyer | Stable provider outside Auth/Workspace/Query, `vtVendorWorkflows`, public and authenticated selectors, forms, catalogue, listings, packing, RFQs, Trade Chat system controls, checkout, bank records, fulfilment, reviews and support.                               |
| Driver       | Typed EN/HI/KN catalogue, permission/queue/conflict guidance, trip and evidence workflows, native alerts, share dialog, maps and explicit recipient preference.                                                                                                      |
| Shared UI    | `vtSharedWorkflows` for address approvals and default dialog, sheet, breadcrumb, carousel, pagination, command, spinner and sidebar controls. Calendar uses the selected date-fns locale and localized navigation labels; explicit caller overrides remain possible. |

Workflow source registries translate only explicit app-owned labels and anchored
registered templates. Inserted names, references and numeric strings remain
original. Unknown technical failures have localized recovery and a bounded diagnostic;
unknown source records stay verbatim. This boundary is deliberately narrower than
translating every value found in a React tree.

Read-only helper outputs such as assignment/freight/publication/stock labels and
packing summaries pass through these presentation boundaries. Field-error adapters
translate displayed validation without changing schemas, RHF values or request bodies.
React keys, field identifiers, callback commands and equality predicates never use
translated values. Whole plural phrases replace English suffix concatenation.

## Reference data and formatting

Vendor's curated physical product/category/subcategory/unit mapping contains 1,788
source labels. Reference selects explicitly opt into translated labels and support
search in source or regional text; their values and callbacks retain canonical
source values. Origins, manufacturers, models and unknown business-authored names
are not globally translated. Fleet's controlled vehicle categories/body/fuel labels
follow the same display-only rule.

Shared numeric/currency/date formatters accept the selected Indian locale. INR
precision, original minor-unit arithmetic and operational Asia/Kolkata meaning are
retained. Editable numbers, date/time inputs, ISO instants, identifiers and codes
retain their machine contracts. Calendar-only date selection remains a calendar date.

Imperative web maps update control/marker labels without recreating the map or
refitting its bounds solely because the language changes. Source addresses are set
as text, never interpolated as HTML. Driver's WebView copy is script-escaped; actual
GPS, source addresses, geometry and telemetry authenticity checks remain unchanged.
External map tiles/attribution, navigation apps, OS permission/share sheets, browser
validation and uploaded originals can have independently controlled languages.

## Requests, recipients and notifications

Clients send `X-VT-Language`; the API validates it and stores it in request-local
AsyncLocalStorage. It controls OTP templates and requested exports, not authorization,
auth cookies, business scope, cache keys or data access. Missing/invalid headers use
English. Concurrent requests cannot change one another's locale.

The separately saved recipient preference is `app.profiles.preferred_language`.
Existing profiles default to `en`; the constraint permits only `en`, `hi`, `kn`.
`PATCH /me/language` accepts only a language and updates the current active actor
under existing profile RLS. User/business selectors are rejected. Language switching
alone sends no preference request: profile controls require explicit save and avoid
duplicate writes and stale feedback after identity replacement. `GET /me` returns it.

Milestone emails and Expo push delivery use the saved recipient preference, with
English fallback. OTP delivery uses the request language. These choices do not
change notification audience, read scope, send leases/retries or email verification.
The Fleet inbox remains selected-business scoped; Driver/Vendor remain account-wide.

The shared API-contract notification translator recognizes the exact 32 canonical
system templates and two pooling variants, plus exact generic event fallbacks.
Driver, web inboxes and push use the same definitions. Custom titles/messages stay
original, including text that merely begins like a system fallback. Notification
records are not rewritten, and source action URLs remain unchanged.

## Generated documents

Invoice/proof PDFs, invoice HTML and packet cover labels use requested export
language. Stored snapshots, canonical packet revisions, exact amounts, source
statements and evidence provenance remain unchanged. Only registered system
notices translate; an unknown human statement remains original. Disclaimers do
not become official verification or proof of bank settlement.

The local font bundle supports Latin/Devanagari plus Kannada fallback. The PDF writer
selects fonts by grapheme, shapes complete runs, wraps at word/grapheme boundaries
and positions individual glyphs using font shaping advances/offsets. It caches
bounded measurements/layouts and refuses unsupported glyphs with
`DOCUMENT_FONT_UNSUPPORTED`, rather than silently substituting characters.
See [font provenance](../references/document-fonts.md) for the pinned source,
checksums and licenses. Font coverage alone does not prove correct visual shaping.

## Database and rollout

Migration `20261214020100_recipient_presentation_language.sql` adds only the profile
preference and its constraint/comment. It does not widen grants, RLS or expose a
new Data API table. It passed isolated loopback tests, then was applied using the
repository migration runner to the verified canonical `vt-staging`
(`aqziacloliklfqxvtzjj`) in `tester`, under `akshaytester5280@gmail.com`.
The migration ledger is current through 201. No other database is a VT release target.
Client/API release and hosted acceptance still need coordination; applying a migration
is not evidence that a Vercel deployment or a physical device runs this branch.

## Enforcement and acceptance

Run `workflow:localization:check` and `test:workflow:localization` for explicit static
copy, registered helper prose, reviewed helper display boundaries and stable identities
across Vendor, Fleet and shared UI. Existing Admin/Fleet scope guards remain, as do
Driver catalogue parity, native-alert/share coverage and source checks. The pre-commit
hook runs the broader workflow guard. Typed catalogues validate exact key and
interpolation parity at resource construction.

`localization:audit` remains an inventory of candidates, not a certification. It
includes technical/source metadata that requires classification and cannot prove
that every dynamic workflow is translated. There is no blanket English baseline.

Local unit/integration/browser evidence must remain separate from fluent review,
physical Android/TalkBack/font scaling, actual hosted sign-in and complete operational
journeys. Rohan owns independent QA. Implementation completion and independent QA are separate. Complete the
implementation card only after its reviewed merge and recorded local gates; keep
Rohan’s QA incomplete until full acceptance. Neither status may fabricate fluent,
bank, government-bill or real-device evidence.
