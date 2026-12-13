# ADR 0011: Explicit trade actor and same-business trade boundary

Status: Accepted · 7 December 2026

## Context

One VT account may have membership in more than one business. The old offer-create route preferred seller membership, so a buyer action could silently become a seller draft. The cart and direct order routes also allowed a business to buy its own listing.

## Decision

- The buyer and seller must be different business IDs. A person authorized for two distinct businesses may act for either, but an ambiguous offer request must name the selected business. The server records the acting user and business separately; shared human membership does not merge the businesses.
- `POST /offers` accepts `proposedByBusinessId`. When the actor belongs to both offer businesses it is required; a buyer proposal opens the offer and a seller proposal creates a draft. A single-party actor may omit it for compatibility.
- `POST /offers/:id/respond` accepts `businessId`. A dual-party member must provide it, and it must be the party opposite the current proposer. Message sending already follows this pattern. Publish, withdraw, and conversion each have a unique business role determined by the offer state.
- Cart insertion and direct order creation reject a lot whose seller is the selected buyer business. Database triggers reject new same-business cart and order lines even if an API path is missed. Existing historical rows are not rewritten by this migration.

## Consequences

Vendor clients send the selected buyer business when creating an offer and the active business when responding. A wrong or missing selection returns an explicit error before a trade mutation. Tests use distinct buyer and seller businesses, including a single actor with membership in both.

## Alternatives

Always preferring seller membership was rejected because it changes the meaning of a buyer action. Blocking every transaction where one person belongs to both businesses was rejected because membership is not the legal trade party; the business IDs and audit trail are authoritative.
