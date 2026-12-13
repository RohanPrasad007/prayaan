# API integration setup

The [13 December remediation](../../operations/review-remediation-2026-12-13.md)
records the authenticated dated PIN import and current worker402 gate.
integrations:check now distinguishes an active schedule from a recent completed
tick and exits nonzero for stale completion or conflicting schedules. Optional
telemetry/challenge/push providers remain opt-in; configuration is not delivery.

Historical 11 December [infrastructure bridge](../../operations/prayaan-infra-cutover.md): canonical ledger/runtime/worker names use Prayaan; legacy role/view/locks/Vault entries remain for rolling compatibility. Storage copy is verified, but writer cutover and old-resource retirement await hosted release. Later identifier cleanup and the 13 December remediation supersede this bridge as current implementation status; retain its dated compatibility notes as history.

Integrations are server-side adapters behind the API. Clients never receive
provider secrets and never call database, storage service-role, SMTP, QStash,
Sentry, PostHog, or routing credentials directly.

## Current integration classes

| Integration           | Purpose                                | Activation boundary                                                                                                        |
| --------------------- | -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| SMTP                  | Email OTP and action confirmations     | Production requires verified sender credentials                                                                            |
| Supabase Storage      | Private listing and fleet/driver media | Create private buckets, then verify signed upload/read/cleanup                                                             |
| Supabase Realtime     | Participant-scoped invalidation        | Trade Chat private broadcasts and API-issued grants are implemented; verify credentials and two-party delivery per release |
| Supabase Cron         | Current bounded worker schedule        | Verify the protected tick, heartbeat, and exactly one active schedule                                                      |
| QStash                | Alternative signed worker schedule     | Enable only if Cron is removed; verify both signing keys                                                                   |
| OpenRouteService      | Geocoding and road estimates           | Reference output only; not truck-certified routing                                                                         |
| data.gov.in/AGMARKNET | Market reference prices                | Never reprices listings, bids, offers, or orders                                                                           |
| Expo push             | Driver notifications                   | Disabled until physical-device token lifecycle and delivery are verified                                                   |
| Turnstile             | OTP abuse challenge                    | Enforce only after every client implements the challenge flow                                                              |
| Upstash Redis         | Distributed auth rate limiting         | Optional; authentication fails closed if configured Redis is unavailable                                                   |
| Sentry/PostHog        | Error and product telemetry            | Remove secrets and personal data before capture                                                                            |

## Mandi reference contract

The mapped endpoint uses an operator-reviewed VT commodity, source commodity,
state, and optional exact variety, market, and grade. Its response keeps the
provider's INR-per-quintal price and adds rounded paise per requested mass unit.
The source observation date, fetch time, source mode, freshness, pagination, and
mapping are returned so the client can show a reference rather than a trade
price. The `market:map` command accepts optional variety, market, and grade in
that order; pass an empty argument to skip an earlier optional field.

The former resource ID has no API. On 10 December 2026 the
[official variety-wise resource](https://data.gov.in/resource/variety-wise-daily-market-prices-data-commodity)
returned current 9 December Wheat records with min, modal and max INR/quintal,
variety, grade, market and state. Its OGD sample key is capped at ten records;
VT's normal 50-row page rejects that truncation. The existing active Buzziee
OGD key is configured only in the ignored local API environment. One reviewed
Wheat/Madhya Pradesh mapping, 50-row live read and durable snapshot were
verified in the `vt-staging` database in `tester`. The OGD license permits
commercial use with source and license attribution; keep that attribution in
the UI. Vercel rejected environment updates with a fair-use block, so the
hosted API has no key/resource configuration or live readback; defer that gate
to 13 December. Other mappings and provider quota still need review. The API returns `UNAVAILABLE` or a dated `STALE` snapshot
when the provider cannot be used; neither state permits automatic repricing.

## Setup sequence

1. Copy variable names from `apps/api/.env.example` into the selected
   environment. Enter real values only in the secret store.
2. Apply database migrations and provision `prayaan_api`.
3. Create and verify private storage buckets with the API workspace commands.
4. Configure one worker scheduler and verify authenticated bounded execution.
5. Enable providers one at a time, run their explicit smoke/check command, and
   record the result without secrets.
6. Keep optional client-facing features disabled until the relevant vendor,
   fleet, or driver flow has passed preview testing.

Useful commands include `integrations:check`, `integration-smoke`,
`create-storage-bucket`, `storage-smoke`, `create-fleet-documents-bucket`,
`setup:qstash`, and `setup:cron` in the API workspace. Read each command's
source and required environment before running it against shared infrastructure.

The dated state from the imported backend is preserved in the
[2026-11-11 integration audit](../../archive/audits/backend-integrations-2026-11-11.md);
it is historical evidence, not current deployment state.
