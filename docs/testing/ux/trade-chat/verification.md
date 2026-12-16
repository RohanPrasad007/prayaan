# Trade Chat — card 398

Card: https://trello.com/c/qZoByHWg
Base: origin/main 78c241ad. Green branding and existing messenger, scoped queries, offer-version checks, counter dialog, realtime/polling and negotiated checkout retained.

## Result and root causes

- Current product, counterpart, revision, exact goods total and response owner stay visible. Accept is the primary commercial action; counter/reject remain secondary. Chat is explicitly separate from changing terms. Accepted conversion says Create order and still opens the existing delivery-gate checkout; it does not put the agreement in the standard cart.
- Default selection previously followed the first inbox row on every refresh. A newly prepended conversation could replace the open editor. Selection is now pinned once; explicit inaccessible deep links do not fall back to another offer.
- Successful sends previously cleared the whole composer, including newer typing. Only the exact submitted draft is cleared after matching readback.
- Empty-message history used an undefined last-message ID as a first-load signal. The first incoming reply could scroll away from terms being read. Initialization is now separate, and incoming messages do not move readers who are drafting or above the latest message.
- A background inbox error previously unmounted the selected conversation. Cached authorized context remains mounted, while the independent detail query continues to gate current actions.
- Response ownership no longer guesses from the last element of an unordered revision array or a missing proposer. Unknown ownership cannot expose accept/counter.
- Formal response events have an explicit projection type and history label; old revisions say Superseded, current and accepted versions have separate labels. Accepted total missing from the accepted snapshot is unavailable rather than replaced with current proposal money.
- Mobile action labels fit one row with 44px action heights. Compact-height mode retains the composer and scrollable history; full virtual keyboard usability still needs a real device.

## Verification

PASS: Vendor full Vitest suite, 111 files / 823 tests. Final focused negotiation suite 4 files / 53 tests after label/mobile changes. Typecheck, lint, diff whitespace check.

Regression coverage includes prepended inbox rows, typed-during-send preservation, first incoming message without scroll jump, inbox refresh failure with a counter draft, unknown proposer, unordered versions, superseded/accepted terms, expiry, counter-version conflict, failed acceptance, exact agreement checkout, per-conversation drafts, deep links, business switch and late responses.

Browser PASS: isolated read-only synthetic Buyer/Seller offer fixture at 1280×900 and 390×844; current product/response owner, offer history, and no horizontal page overflow. Short 390×520 viewport: actions are 44px high, composer remains within viewport, history scrolls. Expanded history labels revision 1 superseded and revision 2 current. One message POST was rejected locally with 403 QA_READ_ONLY; error displayed and draft retained. No request reached a real write endpoint. Realtime was unavailable in the fixture; normal polling fallback remained visible.

NOT RUN: real authenticated Buyer/Seller counter/accept/convert lifecycle, live database mutations, Playwright E2E, physical device or virtual keyboard, screen reader and full keyboard audit. These results do not certify a 10/10 score.

## Manual review steps

1. Open a Buyer conversation. Identify product, Seller, revision, total and whose response is needed. Compare an old revision in Trade details; it must be history only.
2. Counter, then change the offer from the other account before submitting. Keep the draft; reject stale version submission and explicitly review refreshed terms.
3. Accept the latest offer. Buyer gets Create order and delivery-gate checkout; Seller waits for Buyer. An existing order opens that order. Conversion failure must retain the dialog and not create a second order.
4. Type a message, send it on a delayed network, then type another draft. The second draft must survive. Inject a new conversation at the top of the inbox: the current conversation and draft must stay selected.
5. Scroll up/read terms and type while a first/new reply arrives. No automatic scroll; use Jump to latest deliberately.
6. Fail an inbox refresh with a counter form open, then recover. Draft stays. Fail detail refresh: actions disable until current details are confirmed.
7. On mobile and with the keyboard open, verify composer/action reachability, dialog scrolling, search/reset and back focus. Switch business: previous business content and drafts must not leak.

## Screenshots

Synthetic QA data only, before/after same fixture. Screenshots are evidence of rendered states, not live transactional acceptance.

- [Before desktop](before-desktop.png)
- [Before mobile](before-mobile.png)
- [After desktop](after-desktop.png)
- [After mobile](after-mobile.png)
- [Short viewport](after-short-viewport.png)
- [Rejected send with retained draft](send-error-draft.png)
