# Mandi comparison during a trade

[Trade Chat messenger restoration](trade-chat-messenger-layout.md) restores viewport-constrained conversations/messages, a visible composer/action area, scoped per-thread drafts and optional details while preserving current green styling, complete negotiated terms, revision safeguards and checkout rules. Independent hosted/device QA remains separate.

Implementation: https://trello.com/c/waPtDAhq. The [mapped source contract](../api/mandi-reference-handoff.md) remains authoritative. The existing catalogue government-reference panel is reused beside RFQ creation/detail/quotation, initial listing negotiation and each product in an active Trade Chat. This is a read-only comparison, never a quotation, default settlement price or automatic update to an RFQ/offer/order.

## Exact commodity and market selection

Linked RFQs retain their actual `lot_id` as optional client `referenceLotId`; the referenced listing supplies its canonical commodity ID and recorded origin state. Initial listing negotiation can use the already loaded commodity/state. Trade Chat resolves each actual negotiated product's lot separately, retaining that product's trade unit instead of treating a multi-product deal as its first line.

Free-text RFQs have no inferred commodity mapping. The user explicitly chooses a VT commodity from the canonical reference endpoint; options include category and an ID suffix so equal names are distinguishable. This ephemeral reference choice does not rewrite the RFQ item. The reference market state is explicit and separate from the delivery destination. A failed or missing lot lookup, unsupported unit or absent reviewed mapping does not select a similar-looking commodity or guess a pack weight.

Only KG, QUINTAL, MT and TONNE can be compared with the official mass-price source. The mapped API performs the reviewed quintal conversion and returns integer paise in the requested unit; the client checks matching unit, safe ordered min/modal/max values and known provenance/freshness. Bags, boxes, litres and other units are not guessed into kilograms. Reference queries are scoped by authenticated viewer, selected business, canonical commodity, state and unit. Changing trade context/business/unit resets local comparison criteria.

## Explicit reads and honest states

The user clicks **Load reference for this trade unit** after selecting context. Typing a state does not request government data on every keystroke. All reference controls use non-submit buttons and Enter in the reference-state input does not submit an enclosing offer/RFQ form. No callback writes the result into a commercial price. The initial offer defaults to the actual listing asking price, replacing the old invented5% discount/stored-benchmark substitution; an edited price remains untouched when reference/benchmark props refresh.

The shared panel displays live/cached/saved provenance, reported date/freshness, state, market/variety/grade, min/modal/max, converted unit, fetch time and dataset/license links. AVAILABLE with current observations can be current; snapshots or unknown freshness cannot acquire a current/live label. UNMAPPED, NO_DATA and UNAVAILABLE stay distinct; stale observations stay labeled. Provider/contract failures show explicit retry, not a made-up or negotiated fallback price. Fifty-row requests match the existing worker watch/snapshot/cache page, while the panel explicitly limits its display to five returned market observations rather than claiming all markets.

## Delivery boundary

No new API, schema, dependency, env or government mapping is introduced. Only the previously reviewed Wheat/Madhya Pradesh mapping is known locally; the UI must not imply every canonical commodity has an official mapping. The separate official-modal feed cannot supply missing minimum/maximum/variety and is not substituted into this contract. No new live provider call or hosted acceptance is claimed by this slice. [Controlled verification](../testing/trade-mandi-reference-2026-12-11.md) covers both client criteria and the real mapping/snapshot fixture with a stubbed provider. Vercel verification remains deferred to13December; canonical packing schema is now applied under the [reviewed rollout](../operations/migration-rollout-2026-12-11.md); independent linked listing/order acceptance still requires matching artifacts.
