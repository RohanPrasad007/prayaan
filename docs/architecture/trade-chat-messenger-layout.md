# Trade Chat messenger layout

Implemented 11 December 2026 for [the messenger restoration card](https://trello.com/c/txqzAoIH). The structural reference is the viewport-constrained messenger before PR #458; the implementation reorganizes the current client rather than restoring historical API assumptions or reversing its negotiation improvements. Current green styling remains. [Rohan’s independent QA](https://trello.com/c/90fDm8b8) remains in Review.

## Layout and navigation

Only `/negotiations` and its `TradeChatMessenger` presentation change. The frame uses the available visual viewport, its top position and the existing mobile navigation inset. Window/visual-viewport resize updates its height; global Header, Footer and other Vendor pages are unchanged.

Desktop has independently scrolling conversation and message regions with `min-height:0`/`min-width:0` flex constraints. Search, status filter and selected state remain visible in the compact list. Counterparty names, product names, human-readable status and dates identify each discussion. Selecting a discussion focuses its heading; mobile has an explicit list/detail switch and Back to conversations returns focus to the selected row. The composer/actions are outside the message log and stay within the frame above mobile navigation.

The header links directly to current/accepted terms and shows the exact goods total. All product quantities, individual sale units, exact paise prices, line totals and goods totals remain available in the compact terms card within history. The goods sum is calculated with BigInt from the exact current line totals; freight/advance remain separate priced-order amounts. No aggregate unit price or guessed mass is introduced. Accepted terms use their immutable accepted snapshot, never current listing values.

Own-business and counterparty messages use distinct green/white bubbles, participant labels and readable dates. Sending remains a confirmed server operation. New replies follow the bottom only if the user was already near it; reading older history exposes an explicit Jump to latest action instead of forcibly scrolling. Normal Query refresh does not reset typed text.

## Drafts, details and commercial actions

Unsent message drafts are kept in scoped, per-conversation component memory. Switching threads or returning through the mobile list preserves them. They are not persisted across a full browser reload. Actor/business changes and actual authorization boundaries discard the scope through the existing Vendor provider/key guards. Counteroffer forms retain their original terms/version intent across background updates and continue to block stale submission.

Trade details is a labelled, keyboard-accessible dialog containing expandable revision history, optional Mandi reference and payment/technical records. Mandi components mount only after that section is expanded; they cannot edit agreed terms. Raw accepted-record IDs and detailed payment provenance stay in the secondary panel. Dates and normal status labels are formatted for people. Simulated receipts retain explicit non-bank/non-escrow wording.

The visible action area retains seller draft publication, permitted counter/accept/reject/withdraw actions, existing-order reopening, the accepted-offer delivery-gate/freight checkout entry and commercial-note access. Freshness, complete terms, expected version, participant authorization, duplicate-submit and late-response checks remain. Confirmation and commercial-note dialogs have a viewport-bounded scroll area so 20-product offers cannot hide their final controls. No service/API/schema/idempotency policy was rewritten. Ended/unknown offers retain readable history and unsent text but cannot submit messages that the API rejects; unexpired seller drafts and accepted trades follow the existing server messaging rules.

## Retained integrations and boundaries

Private Realtime subscription/grant handling is unchanged. Conversation details poll every 15 seconds without a live connection and every 60 seconds when connected; the inbox retains its 30-second refresh. Broadcasts request authoritative reads. Scoped data revalidation is separate from the [Vendor focus lifecycle](vendor-workspace-identity.md): the layout does not reinitialize auth, while commercial actions can briefly require a fresh detail read.

The restored UI keeps [complete negotiated products](vendor-negotiated-products.md), [Mandi references](trade-mandi-reference.md) and current delivery/freight checkout rules. No dependency, env, backend, migration, other Vendor route or global theme change is required. [Local evidence and independent QA](../testing/trade-chat-messenger-2026-12-11.md) separate controlled browser flows from hosted/private-Realtime/device acceptance.
