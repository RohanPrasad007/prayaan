# Requirements traceability

This matrix connects product outcomes to technical authority and release evidence.
It is intentionally capability-level; route-by-route detail lives in the API
reference.

| Capability                          | Product requirements | Primary implementation                                                             | Required evidence                                                                                     |
| ----------------------------------- | -------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Email identity/session              | FR-ID-01             | Better Auth config, email delivery, client auth adapters                           | Auth unit/DB tests, browser/native preview sign-in                                                    |
| Business tenancy/capabilities       | FR-ID-02/03          | Membership/capability routes, actor transaction, RLS                               | Positive/negative RLS and API tests                                                                   |
| Driver activation/session           | FR-ID-04/05          | Driver activation/session routes and client auth store                             | Auth/KYC suite, DB tests, physical preview login                                                      |
| Listings and stock                  | FR-MKT-01/03/04      | Catalogue routes, version tables, stock ledger                                     | Domain/API/DB tests, vendor build/smoke                                                               |
| Cart/order                          | FR-MKT-02/03         | Cart/order routes, idempotency, snapshots                                          | Unit/DB tests, buyer preview journey                                                                  |
| RFQ/bid                             | FR-MKT-05            | RFQ routes and integrity triggers                                                  | State/permission tests, buyer/seller journey                                                          |
| Versioned offer                     | FR-MKT-05            | Offer routes, versions, action confirmation                                        | Integrity/race tests, conversion journey                                                              |
| Trade Chat                          | FR-MKT-06, FR-INT-04 | Offer messages/outbox, Realtime grant and private topic, vendor query invalidation | Participant/outsider tests, live two-party browser check, fallback check                              |
| Carrier freight agreement           | FR-MKT-07            | Freight invitations/quotes, immutable versions, acceptance and payment snapshots   | Quote revision and pre/post-advance DB tests, buyer/fleet journey                                     |
| Commercial payment records          | FR-MKT-08            | Commercial routes, simulation labels, provider guards                              | Direct-bank state/authorization tests; payee confirmation of credit; real bank acceptance unavailable |
| Fleet resources                     | FR-FLT-01/02         | Fleet routes, compatibility, reservations                                          | Vehicle-fit/race/RLS tests, fleet smoke                                                               |
| Driver execution                    | FR-FLT-03/04/05      | Assignment/execution/location routes, offline adapter                              | API/DB tests, driver suite, offline/device smoke                                                      |
| Seller pickup and pre-ready booking | FR-FLT-07            | Seller readiness/code routes, trip guards, cargo source                            | Seller-only/pooled/reassignment DB tests and cross-client smoke                                       |
| Driver SOS                          | FR-FLT-08            | SOS route, fleet notification, native dialer                                       | Fleet inbox and connected Android smoke; no dispatch claim                                            |
| Offline driver queue                | FR-FLT-09            | SQLite outbox, idempotent execution routes                                         | Persistence/replay/conflict tests and device network-loss smoke                                       |
| Private evidence                    | FR-FLT-06            | Media intents, storage verification, signed reads                                  | Storage smoke and authorization denial tests                                                          |
| Notification/outbox                 | FR-INT-01/02         | Outbox, notifications, worker leases                                               | Unit/DB tests, bounded worker heartbeat                                                               |
| Fleet-business inbox                | FR-INT-05            | Business-scoped notification routes, RLS, fleet cache keys                         | Two businesses/one dispatcher plus separate-account isolation tests                                   |
| Provider reference data             | FR-INT-03            | Integration adapters, snapshots/mappings                                           | Adapter tests, attribution/freshness UI review                                                        |
| Push delivery                       | FR-INT-04            | Push delivery tables and worker                                                    | Device/preview verification before claiming delivery                                                  |

When a product requirement changes, update this matrix, affected contracts,
test evidence, and release acceptance in the same change.
