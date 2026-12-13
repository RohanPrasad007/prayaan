# Architecture decision records

ADRs document decisions that constrain multiple components or are expensive to
reverse. Status is `proposed`, `accepted`, `deprecated`, or `superseded`.

| ADR                                                  | Status   | Decision                                                                             |
| ---------------------------------------------------- | -------- | ------------------------------------------------------------------------------------ |
| [0001](0001-npm-workspace-monorepo.md)               | Accepted | One npm workspace and lockfile                                                       |
| [0002](0002-auth-and-database-authorization.md)      | Accepted | Better Auth plus API guards and PostgreSQL RLS                                       |
| [0003](0003-sql-migrations-as-schema-authority.md)   | Accepted | Ordered SQL migrations are schema authority                                          |
| [0004](0004-centralized-documentation.md)            | Accepted | All maintained docs live under `docs/`                                               |
| [0005](0005-fresh-vt-deployments.md)                 | Accepted | Fresh `vt-*` hosting; no legacy deployment dependency                                |
| [0006](0006-api-contract-strategy.md)                | Accepted | Verified contract first; platform-local clients                                      |
| [0007](0007-one-vt-release-target.md)                | Accepted | One VT release target during testing and release                                     |
| [0008](0008-zero-budget-operational-integrations.md) | Accepted | Real driver alert and seller handoff; defer paid and registration-bound integrations |
| [0009](0009-direct-bank-payment-record.md)           | Accepted | Direct buyer-to-payee bank transfer with auditable VT states                         |
| [0010](0010-official-document-and-eway-path.md)      | Accepted | Official document and e-way path under current eligibility constraints               |
| [0011](0011-explicit-trade-actor-and-self-trade.md)  | Accepted | Explicit business actor and same-business trade boundary                             |
| [0012](0012-verified-business-reviews.md)            | Accepted | Completed-consignment eligibility, public ratings and revision history               |

New ADRs use the next number and include context, decision, consequences,
alternatives, and supersession links. Do not rewrite the reasoning of an accepted
ADR; supersede it.

## Later implemented decisions

- [0018: Repeated whole-consignment pooling](0018-repeated-whole-consignment-pooling.md): early planning, repeated revisions and explicit recovery supersede ADR0015 scope.

- [0017: Retire Vendor freight bidding proposal](0017-retire-vendor-freight-bidding-proposal.md): keep fixed VT pricing; no Fleet picker/counter-offer prerequisite or new negotiation UI.

- [0016: Pre-handover booked-gate corrections](0016-pre-handover-booked-gate-corrections.md): business reapproval and preserved history; live rerouting remains blocked.

- [0013: Weight tolerance](0013-weight-tolerance-and-assessment.md): implemented
  contract; operational acceptance separately tracked.
- [0014: Private document packet](0014-trip-document-packet.md): packet implemented;
  official issuance and device acceptance remain separate.
- [0015: Platform-priced two-order pooling](0015-two-order-platform-priced-pooling.md):
  current pilot and narrow audited unload-correction exception.

- [0019: Buyer PIN final receipt](0019-buyer-pin-final-receipt.md): scoped atomic carrier receipt without a second email action; protected history and reviewed reconciliation.
