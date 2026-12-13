# Driver backend requirements and gaps

The driver app already has VT API adapters. This page records remaining
backend/client integration needs; it does not propose a parallel API. The [OpenAPI contract](../../api/openapi.yaml),
[endpoint reference](../../api/endpoint-reference.md), and API route code
define implemented paths.

| Requirement                   | Current state                                                                                                                                                                            | Next proof or work                                                                                                                               |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Email sign-in and activation  | Better Auth and driver binding implemented; native sign-in reached a hosted dashboard in an earlier build                                                                                | Repeat on a build from the current revision and test refresh, expiry, sign-out                                                                   |
| Assignment and trip execution | API routes and mobile adapters exist; a partial Android pickup/load journey was exercised                                                                                                | Repeat complete trip and delivery in the app, including reassignment and duplicate replay                                                        |
| Media evidence                | Private signed upload and evidence routes exist; client now requires confirmed IDs                                                                                                       | Device-run failed upload, resume, and item-level delivery evidence                                                                               |
| Offline synchronization       | SQLite outbox replays only supported trip start, incident, and load-event actions; OTP and uploads stay online; location has a scoped persistent replay path                             | Prove conflict, retry, and account-switch behavior on Android; define retention and background retry policy                                      |
| E-way bill                    | No government issuance/verification integration. The client loads party-supplied consignment evidence and opens freshly authorized private downloads through `src/services/partyEway.ts` | Test current assignment access, expiry, cancellation, vehicle mismatch and private download on Android; authentic-bill acceptance is unavailable |
| Help                          | Driver Help submits to account-scoped `POST/GET /driver/support-requests` and shows server-confirmed history                                                                             | Verify retry, account switching, and a real request on Android; no automatic offline Help queue                                                  |
| Emergency SOS                 | Native dialer shortcuts and connected `POST /driver/sos` fleet inbox alerts exist                                                                                                        | Verify on Android and with a signed-in fleet member; inbox recording is not dispatch or receipt                                                  |
| Location, push, hardware      | API and device paths are partial                                                                                                                                                         | Verify consent, authorization, delivery, background behavior and physical-device permissions                                                     |

An API addition needs route authorization, validation, OpenAPI, generated
types, denial and integration tests, a client adapter, and device evidence.
Use the [handoff](integration-agreement.md) and
[release checklist](../../team/release-checklist.md). Do not present demo
KYC, e-way, payments or a local queue as official or server-confirmed.

### Driver Help API handoff

The [endpoint reference](../../api/endpoint-reference.md) defines
`POST /driver/support-requests`, the account-wide list, and own-detail read.
Shared request and response types are exported from `@vt/api-contract`.
Generate one UUID `clientRequestId` when the driver submits; persist and reuse
it for retries after reconnect. The server derives the driver from
the bound session, checks an optional trip assignment, and returns the same
record with `replayed:true` for an identical retry. A different payload with
the same key is a `409`. Do not pass the local `driverId` as authority.

`OPEN` confirms storage for VT intake only. The API does not notify dispatch,
guarantee an operator response. The internal Admin cases workspace provides
bounded staff triage; it is not a guaranteed response or dispatch service. The
Driver UI says “request received by VT” only after the server responds or an
authorized readback finds the matching client request ID. It keeps the form and
the persisted retry key on network failure. History comes from the account-scoped
API; a driver switch discards any in-flight result. There is no automatic Help
outbox or claim that an operator has seen an `OPEN` request.
The SQLite outbox has no timed retry backoff or automatic 14-day expiry. It
isolates visible rows by the active driver and can replay when the sync screen
opens. Each queued action carries its own retry limit and stable idempotency
key; a queued action is not server-confirmed until the API accepts it.

## Implemented pilot versus open proof

The [two-order pilot](../../domain/pooled-freight.md), session restoration,
measured delivery correction and receipt-readiness contract are implemented on
the current branch. These are not requests for a second backend implementation.
Remaining gaps include real-device/hosted acceptance, configured FCM/push proof,
scheduled/repeated/split pooling, Vendor/Fleet client adoption and installed Driver acceptance of the merged app-scoped session API, and Fleet's
missing variance-review UI. Keep a dated acceptance gate separate from a missing
API feature.
