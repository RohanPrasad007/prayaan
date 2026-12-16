# Vendor header language selector — Trello 474

Branch: `rohan/474-vendor-header-language-selector` (base main).
Task: https://trello.com/c/wGbOzheO

The root language provider rendered a separate full-width strip before the app shell; AppHeader also contained an empty light strip. Remove both. The existing single language preference/provider now feeds one control inside the appropriate header: Buyer/Seller navigation, public home, or lightweight login/onboarding/register header.

Desktop shows the selected native language; small screens use a globe over the same labelled, focusable native select. Keep persistence, hydration, document language/metadata and described save-error feedback. The control wrapper provides a visible focus ring and save-error overlay (viewport-inset on mobile so the middle toolbar position cannot clip it; anchored to the control on desktop). Full navigation moves to the existing drawer below 1536px to avoid crowding translated links and header actions. Cart, notifications and account remain present; public-header layout accommodates the added control. No authentication, business, network polling, API, language resources or shared selector component was changed.

## Evidence

- [Before: user screenshot](before-user.png)
- [After: desktop, read-only header fixture](after-desktop-fixture.png)
- [After: 320px mobile, read-only header fixture](after-mobile-fixture.png)

After screenshots render the actual changed components and Vendor/shared CSS in an isolated Vite fixture. Auth/workspace/services/Next routing are fixture adapters; business names/counts are synthetic. No live account, payment, shipment, login or privileged write was performed. Temporary fixture server and owned browser tabs were closed. The existing user dev server was left running.

## Verification

- PASS: full Vendor suite, 122 files / 919 tests, before final native-control visual/accessibility refinements. Final affected suite 12 tests PASS; Vendor typecheck/lint PASS. Commit localization guards run before push.
- PASS: one selector inside the header, no provider strip, headerless-route access, public-home uniqueness, English/Hindi/Kannada switching, local persistence, restored preference, `hi-IN`/`kn-IN` document language, hydration-safe SSR and described save failure.
- PASS: existing notification navigation/count/refetch tests; added language-switch assertions retain one cart/inbox read rather than extra requests.
- PASS: actual signed-out localhost login/home headers expose one in-header control, header top at 0. Authenticated live pages were unavailable because this browser session is signed out.
- PASS: read-only real-component fixture measured 320/375/768/1024/1536/1920px without horizontal page overflow, exactly one selector, header at y=0. Desktop full navigation is visible at 1536/1920; narrower widths retain the navigation drawer. Header stays 65px in measured fixtures. Hindi/Kannada at 1536px have no brand/nav/action overlap.
- PASS: visual inspection caught native selected-option text ghosting behind the mobile globe. Corrected by making the mobile native control transparent while retaining its wrapper border/focus ring. Inspected corrected mobile screenshot, native selection action updates document language, visible focus ring and labelled accessibility control remain. Drawer opens with all existing navigation targets and closes with Escape.
- NOT RUN: physical mobile/OS picker, screen-reader or fluent-language acceptance, authenticated live end-to-end, production build against the user's shared Next dev output. No 100% or 10/10 certification.

## Manual acceptance

1. Open a Buyer/Seller page. Language is in the green header beside the existing actions; no separate top strip or duplicate selector appears.
2. At mobile width, tap the globe and choose a language. Confirm nav copy/document language change and the preference survives reload. Header/cart/notifications/account remain reachable without horizontal overflow.
3. Check English/Hindi/Kannada on desktop/tablet/mobile. Narrow layouts use the existing drawer; check its full links and Escape/focus behavior.
4. With blocked browser storage, switching stays usable and the accessible save error appears without pushing the header or covering its label. Retry with storage available.
5. Visit public home/login/onboarding/register. Each owns one in-header selector. Server render starts deterministically; hydration restores the saved language and no additional preference store is created.
