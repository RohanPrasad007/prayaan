# Fleet owner client data model

This page explains the fleet client's view of data. It is not a copy of the
database schema. Ordered SQL migrations under `infra/database/migrations`
are authoritative for tables, columns, constraints, and RLS; use the
[schema catalogue](../../database/schema-catalogue.md) and
[migration guide](../../database/migrations-roles-and-rls.md).
The [OpenAPI contract](../../api/openapi.yaml) defines wire fields.

| Client model area                | Meaning and owner                                                                                        |
| -------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Owner business and membership    | API-authorized fleet workspace; the browser's selection is not permission                                |
| Vehicle and document             | Registration, capacity, availability, upload/review state; private media is accessed through signed URLs |
| Driver                           | Activation, Admin KYC approval/pending status, duty, eligibility and current assignment                  |
| Transport request and assignment | Offer and dispatch state, resource pairing, acknowledgement, reassignment history                        |
| Trip                             | Route, milestones, incident and evidence projections received from the API                               |
| Subscription and transaction     | Demo entitlement, validity, payment record and receipt reference                                         |
| Notification                     | Server feed item and durable read state                                                                  |

Client interfaces live in `apps/fleet-owner/src/models`, connected projections
in `src/api/repositories`, and controlled test fixtures beside their tests; runtime uses connected repositories. The
[adapter guide](../../api/model-adapters.md) explains server-to-client
translation. Use server IDs, status, monetary paise, and timestamps after a
connected write; local display references are not database keys. Update this
page only when a model boundary changes, not for every generated SQL column.

## Operating bases and corridors

Operating bases retain immutable user-confirmed versions. Corridors retain their own version plus both base ID/version snapshots; later base changes do not move corridor or booking history. Directed gate pairs, not city/PIN strings, define canonical identity. Trip and request road reads preserve source/profile/observation/version separately from the accepted freight amount. See [the complete workflow](../../architecture/fleet-operating-corridors.md).

## Pooling projections

The preview/claim models retain current trip/cargo/GPS/vehicle/price fingerprints,
road geometry and per-receiver ETAs. A preview is advisory and reserves nothing;
only a confirmed claim changes request/cargo/route state. `package_capacity` is
not automatically the physical bag count. Refer to
[packing capacity](../../architecture/packing-capacity.md) and
[current pilot](../../domain/pooled-freight.md).
