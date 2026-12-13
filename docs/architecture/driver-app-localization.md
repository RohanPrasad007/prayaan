# Driver app localization

Implemented 12 December 2026 for [the Driver language card](https://trello.com/c/SLj2hXI9). Independent [Rohan QA](https://trello.com/c/mnygfja0) covers device, layout, TalkBack and complete controlled journeys.

## Scope and architecture

The existing Zustand/AsyncStorage preference supports English and Hindi across the entire Driver app: authentication/activation/OTP, KYC, dashboard/duty, shipments, pickup/inspection/quantities, active/pooled stops, delivery/handover, document packets/e-way evidence, history, alerts, profile, help/support, permissions, incidents, SOS and offline/sync recovery. No translation provider, package, auth change, schema migration or new env variable is introduced.

`src/i18n/catalog.ts` is the single bilingual copy source: English source strings are typed keys and fallback copy; Hindi has the same keys and parameter names. The existing semantic `driverMessages` namespace derives its strings from this catalog rather than maintaining a second Hindi dictionary. `driverCopy` requires interpolation parameters at compile time. `translate.ts` is pure and can be used without importing native storage. `copy.ts` binds presentation to the current preference; routes subscribe without changing their data-fetch dependencies.

`driverLabel` handles reviewed app-owned metadata and already-rendered transient messages, including complete known parameterized templates. It does not translate arbitrary business records. Matching is anchored and literal text is escaped. `driverStatus` changes only the displayed label of a stable code. **Never use a translated value in a comparison, request, routing key, storage key or idempotency payload.** The source guard rejects direct translated comparisons.

`driverError` leaves an absent optional validation field empty. Known messages/codes have catalog guidance. Unknown Hindi errors use useful localized recovery and an available diagnostic code; existing English API guidance stays visible in English. Original human-authored rejection reasons, incident statements and support records remain verbatim. Do not silently translate or replace these records.

## Business data and system notices

Names, plates, references, phone numbers, addresses, commodity/product labels, user-entered text, native document contents and the env-derived product name pass through unchanged. Values interpolated into app copy are not automatically translated. Translate app-owned fallback values and stage labels explicitly instead.

The notification adapter retains the API's existing `kind` as optional presentation metadata. Known worker system templates translate by kind and exact original text; generic system-event headings are localized with the stable event reference retained. Custom original notices stay verbatim with an original-notice label. The guard checks the client template registry against the actual API worker so future server copy changes require review. Inbox/read-one/read-all authorization remains account-wide for Driver.

Fixed checklist/help/permission copy is localized at read/display time. Existing checklist notes and stored rows are not rewritten. Help search uses the selected language; the revision also removes the obsolete fixed ±2% tolerance and blanket no-e-way-record guidance, and keeps manual review, offline confirmation and emergency notification limits truthful.

## Preference, fonts and formatting

The picker is reachable before login and in Profile/work queue. It is labeled **App language**, and all-app scope replaces the old work-queue-only help. The existing public device key `vt_driver_language` is unchanged; it contains no actor or shipment data. Invalid/unreadable preferences fall back to English. Existing coalesced hydration, selection-vs-hydration revision protection, ordered writes and visible save retry remain in use. Language selection does not clear drafts, rebind identity, send OTPs or reload the dashboard.

`NativeText.tsx` changes font/reading locale only, passing children, refs and input values through. Hindi uses the platform system family (Android/web sans-serif, iOS System), preserving the current English fonts and green theme. Font scaling remains enabled. Date/time/number displays use en-IN or hi-IN; KG/m³ and numeric/OTP input contracts remain explicit and unchanged. Embedded map error/GPS captions follow the selected language; booked labels remain original and inline-script JSON stays escaped. External Maps, OS permission dialogs, OSM attribution and supplied document contents retain their own language.

## Development rules

1. Add English/Hindi copy to the typed catalog, with identical named parameters, and call `driverCopy` at a reviewed app-copy site. Do not concatenate English sentence pieces or plurals.
2. Preserve business data and machine values. Register fixed app metadata; do not add a global translation wrapper around arbitrary Text children.
3. Subscribe a route/component with `useAppLanguage` when it computes copy. Keep language out of network/account-refresh dependencies; pure presentation memoization may depend on it.
4. Run `npm run driver:localization:check`, `npm run test:driver:localization`, Driver tests/typecheck/lint and the affected journey. The guard covers raw JSX/accessibility copy, fixed metadata, server-template drift and translated machine comparisons. Dynamic copy still needs code review and device QA.

[Coverage inventory](../testing/driver-localization-coverage.md) and [verification evidence](../testing/driver-app-localization-2026-12-12.md) distinguish implementation checks from actual device/hosted acceptance.
