# Glossary

| Term               | Meaning in VT                                                                                                         |
| ------------------ | --------------------------------------------------------------------------------------------------------------------- |
| Actor              | Authenticated user identity applied to authorization/RLS context                                                      |
| Business           | Tenant representing a vendor or fleet owner organization                                                              |
| Capability         | Buyer, seller, or fleet-operator permission attached to a business                                                    |
| Lot/listing        | Seller-owned supply record with price, quantity, unit, and publication state                                          |
| RFQ                | Buyer request for quotation with requested items and response deadline                                                |
| Bid                | Seller response to an RFQ with server-calculated totals                                                               |
| Offer              | Bilateral, versioned negotiation between buyer and seller                                                             |
| Order              | Accepted buyer purchase snapshot, possibly spanning seller consignments                                               |
| Consignment        | Transport/fulfilment unit, usually scoped to one seller flow                                                          |
| Transport request  | Freight demand made available to eligible fleets                                                                      |
| Trip               | Planned/executing movement containing one or more consignments                                                        |
| Assignment         | Driver and vehicle responsibility for a trip                                                                          |
| Standing vehicle   | Driver's normal fleet vehicle, separate from trip assignment                                                          |
| Duty state         | Driver availability state (`off_duty`, `on_duty`, `break`, `on_trip`)                                                 |
| Evidence           | Authorized private media associated with an execution event                                                           |
| Outbox             | Durable event recorded with a business transaction for async processing                                               |
| Idempotency key    | Stable client command identifier used to prevent duplicate effects                                                    |
| RLS                | PostgreSQL row-level security, used as authorization defense in depth                                                 |
| Owner connection   | Privileged DB connection for auth/system/migration work                                                               |
| Runtime connection | Restricted `vt_api` request-path DB connection                                                                        |
| Simulation mode    | Explicit configuration for remaining nonofficial simulations; never authority to self-approve Driver/Vehicle entities |
| Reference data     | Attributed external data that informs UI/estimates but is not business truth                                          |
| Preview            | Fresh nonproduction deployment used for release verification                                                          |
| ADR                | Architecture decision record documenting context, choice, and consequences                                            |
| PRD                | Product requirements document: why and what the product must do                                                       |
| TRD                | Technical requirements document: engineering constraints and quality bar                                              |

## Pooled-freight distinctions

- **Platform freight snapshot:** Buyer-accepted road-distance/cargo-share price,
  separate from goods negotiation and legacy carrier quotes.
- **Pool preview:** Route/capacity evidence for atomic claim; reserves nothing.
  Distinct from a hosting Preview deployment.
- **Seller pickup code:** One seller's handover authorization before loading.
- **Buyer receipt code:** Physical delivery verification after quantities and
  READY photos; separate from final email/account sign-off.
- **Audited unload correction:** Revision-checked Driver typo repair before
  handover preparation, preserving history/reason; cannot approve a shortage.

See [current workflow](../domain/pooled-freight.md).
