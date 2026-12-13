# Milestone email delivery

Subjects, bodies and sender display names follow the [email product contract](../architecture/app-branding.md#email-product-contract-12-december): `EMAIL_PRODUCT_NAME > BRAND_NAME > APP_NAME > VT`. Milestones use the same resolved product as sign-in/action emails; the bare SMTP mailbox and stable Message-ID domain remain unchanged. [12 December verification](../testing/email-branding-2026-12-12.md) includes new controlled self-inbox receipts.

The API creates a durable `app.outbox_events` row in the same transaction as each
committed milestone. The worker expands eligible events into
`app.milestone_email_deliveries`, unique by source event, consignment, user and
business. It sends only to verified email accounts with an active membership in
the order's buyer business or the affected consignment's seller business. A
later membership revocation suppresses the queued email. The recipient business
must also remain active and retain its BUYER or SELLER capability for that
order. The worker rechecks this before SMTP submission and records a revoked
recipient as a failed delivery.

| Milestone          | Source of truth                                                         | Email state                                                                                                                                           |
| ------------------ | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Order confirmed    | `ORDER_ADVANCE_PAID` after `orders.status=CONFIRMED`                    | One message per consignment and active business recipient. The current advance record is a demo payment; the email does not claim bank settlement.    |
| Loading recorded   | Recorded `LOAD` event, or approved load-variance resolution             | Pending review is not announced as completed.                                                                                                         |
| In transit         | Trip start or seller self-dispatch moving a consignment to `IN_TRANSIT` | One event per consignment.                                                                                                                            |
| Delivered          | Buyer confirmation through Fleet or seller self-dispatch                | One event per consignment.                                                                                                                            |
| VT e-POD available | New immutable `delivery_proof_documents` version                        | Buyer confirmation queues an independent proof-generation job. Each new version emits its own event; proof failure does not block the delivery email. |

Each email contains the order and consignment references, the committed event
timestamp and a sign-in-gated order link. It carries no OTP, phone number,
private document URL or attachment. The e-POD is an application record, not a
government document. A multi-seller order is split by consignment so each
seller receives only its own consignment reference.

The Vendor order links to Delivery Progress. For a participating buyer or seller,
that screen reads the authenticated consignment packet and shows whether the
confirmed e-POD is pending or available. The available PDF is downloaded through
the same-origin authenticated API proxy; the server rechecks consignment access
on every read. Fleet and Driver retain their existing trip packet views.

Buyer confirmation commits `CONSIGNMENT_DELIVERED` and
`E_POD_GENERATION_REQUESTED` together. The outbox worker builds the immutable
proof only after confirmed handoff evidence, resolved unload quantities and
finalized Buyer PIN receipt are present. The receipt decision is the successful assigned-Driver PIN verification, not an additional email challenge. Its generation job retries separately from the
delivery notice. A successful new version emits `E_POD_AVAILABLE` in the same
transaction; replay of the same snapshot does not emit another event. The
authenticated `POST /trips/{tripId}/consignments/{consignmentId}/epod` route
remains an explicit retry path and can create a later version if the underlying
confirmed evidence changes. A failed generation job appears in outbox status;
it retries with bounded exponential backoff for up to 20 attempts before
dead-lettering. Operators must inspect and retry a dead-lettered job after
correcting missing evidence.

`VENDOR_WEB_ORIGIN` is the absolute Vendor app URL for that order link. The
existing `WEB_ORIGIN` is used by Fleet in this deployment and must not be used
for these emails. The worker retries if this origin is absent rather than
sending a wrong link.

The SMTP worker retries with bounded exponential backoff and dead-letters after
ten failed attempts. Permanent 5xx recipient rejection is dead-lettered at once;
transient 4xx and connection errors retain bounded backoff. `/internal/status`
reports pending, delayed, failed and confirmed hard-bounce counts;
`/internal/worker/tick` reports the number attempted in that run.
`accepted_at` means the SMTP server accepted the recipient, and the provider
Message-ID and destination address are saved with that outcome. SMTP acceptance
cannot prove inbox delivery or report a later bounce. A process crash after SMTP
acceptance but before database commit can send a second copy; a stable Message-ID
helps compatible mail servers deduplicate but does not guarantee exactly once.

When an operator receives a genuine permanent delivery-status notification from
the sending mailbox or provider, they must verify that it identifies the exact
VT Message-ID and a permanent `5xx` or enhanced `5.x.x` failure. They can then record its immutable
mailbox/provider reference with
`npm run mail:record-bounce --workspace=@vt/api -- '<Message-ID>' 5.1.2 '<DSN-reference>'`.
The command is idempotent and only accepts an SMTP-accepted message; later
milestones to that address are suppressed and the bounce appears in operator
status. A `4xx` or `4.x.x` delay is **not** a hard bounce. The command does not fetch a DSN
or establish inbox receipt automatically. Restrict its owner database credential
to operators. Do not paste a DSN body or customer address into the evidence ref.

The guarded acceptance run on 10 December 2026 sent the actual VT e-POD
template through the worker to two distinct aliases of the team's test Gmail
inbox; both arrived. A separate message to the reserved `.invalid` domain
produced a permanent DSN with the original VT Message-ID and enhanced status
`5.1.2`. See [test evidence](../testing/milestone-email-epod-acceptance-2026-12-10.md).

The test database is the guarded VT project `aqziacloliklfqxvtzjj`. The
database fan-out test rolls back its rows. Rohan's separate
[QA card](https://trello.com/c/LXZ3pqah) owns hosted and signed-in acceptance:
real test-inbox receipt for both businesses, provider feedback, worker
restart/timeout recovery, and delayed e-POD delivery. The implementation card
tracks merged code and local contract checks; it is not release acceptance.
