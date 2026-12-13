# Driver and API integration agreement

This agreement applies to `apps/driver` and `apps/api` in the VT monorepo.
The generated [OpenAPI contract](../../api/openapi.yaml), the
[endpoint reference](../../api/endpoint-reference.md), and current route
source define the wire contract. Earlier Version 6 proposal paths are not
current authority.

1. The API owns Better Auth identity, driver activation/binding, business
   permissions, trip transitions, idempotency, media acceptance, and
   PostgreSQL tenant protection. The driver UI does not authorize work.
2. The native client uses `/api/auth/driver`, forces `X-VT-App: driver`, and keeps
   returned bearer/Driver-only cookie credentials in secure device storage. It
   restores only a real enrolled ACTIVE Driver with a currently bound session;
   only explicit OTP login may bind a new session. It
   connects to the single HTTPS `vt-api` target. It never embeds a Vercel
   bypass, service-role key, database URL, or SMTP credential.
3. The repository interface is the client boundary. Implemented domains use
   `src/services/api` adapters; Help retry drafts and the SQLite outbox have
   separate, explicit local boundaries. An API failure must not be shown as local
   server success.
4. A trip action records the backend response and server IDs before the UI
   advances. Evidence requires uploaded bytes and confirmed media/evidence
   IDs. Idempotency keys remain stable across safe retries.
5. Official e-way issuance remains unavailable; authorized document packets are
   separate. Help requests are server-backed and online-only, while the sync
   outbox replays only its supported trip/incident/quantity/location actions. SOS has a
   connected fleet alert but does not contact emergency services. These
   boundaries are documented in [API integration](api-integration.md). A new server contract for
   any of them needs an agreed route, permission model, data retention,
   failure/retry design, tests, and updated docs.
6. Rohan supplies native screen and device evidence; Lakshay supplies API,
   database, generated contract, and denial-test evidence. Use a synthetic
   actor and record exact app build/revision and API target in the
   [device record](../../operations/driver-device-testing.md).

## Canonical Trip Lifecycle State Transitions

The API and database own the connected trip lifecycle. The
[domain state machine](../../domain/state-machines.md) records the canonical
server progression:

```text
PLANNED -> AWAITING_ACK -> ACKNOWLEDGED -> IN_PROGRESS
                                      -> DELIVERY_PENDING_CONFIRMATION -> DELIVERED
permitted pre-completion state -> CANCELLED
```

The driver's lowercase local `TripStatus` values are UI projections,
not additional server states. The connected adapter maps each allowed command
to the API and advances only after the server confirms it. Assignment
acknowledgement and buyer delivery confirmation are separate gates.

## Screen-to-API Mapping Matrix

| Native area                                  | Connected authority                                             | Local-only boundary                                                                                         |
| -------------------------------------------- | --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Sign-in, activation, KYC                     | Better Auth email OTP and driver binding                        | Pending Admin Verification until independent document review and explicit entity approval; no self-approval |
| Dashboard, shipments, history                | Driver assignment and trip reads                                | No seeded connected fallback                                                                                |
| Pickup, checklist, quantity, trip milestones | Trip execution and load-event commands                          | UI state is not server confirmation                                                                         |
| Evidence, delivery OTP, summary              | Signed media upload, evidence, and delivery confirmation routes | Local drafts cannot count as server confirmation                                                            |
| Alerts and incidents                         | Durable notifications, acknowledgements, incident routes        | No seeded connected fallback                                                                                |
| Sync, e-way, SOS, help                       | Partial sync, SOS, and account-scoped Help request contracts    | Party-supplied e-way evidence and Help require a connection; official issuance remains unavailable          |

The Expo Router files under `apps/driver/app` define the screen list. The
[driver development reference](development-reference.md) maps route groups;
the [OpenAPI document](../../api/openapi.yaml) defines exact paths and payloads.

## Media upload architecture

The API issues a short-lived presigned upload-url for authorized private
objects. The client uploads actual bytes to that URL, then calls the
appropriate completion or evidence route. A local URI, pending upload, or
failed transfer is not a server evidence ID. Keep storage service credentials
off the device; see the [API integration guide](api-integration.md).

A passing mock test or API script is not a completed Android journey. The
[project status](../../status.md) lists the current release gaps.

## Current pilot acceptance

The [pilot workflow](../../domain/pooled-freight.md) controls seller-code versus
buyer-receipt timing, same-assignment insertion and audited corrections. Do not
reorder receipt before quantities/photos merely to make two screens look alike.
Successful Buyer PIN verification is final receipt and survives reload, without an extra carrier email sign-off. Historical verified-pending rows need reviewed reconciliation, not another PIN.
Retain actual IDs/versions and use same-actor checks before and after asynchronous
work. Connected synthetic HTTP/RLS evidence is not native camera/OTP acceptance.
