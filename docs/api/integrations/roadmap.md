# Backend integration roadmap (historical proposal)

Current11 December [infrastructure bridge](../../operations/prayaan-infra-cutover.md): canonical ledger/runtime/worker names use Prayaan; legacy role/view/locks/Vault entries remain for rolling compatibility. Storage copy is verified, but writer cutover and old-resource retirement await the coordinated13 December hosted release.

This document records the 4 November 2026 proposal. Its former separate
`VT` checkout and provider price assumptions are historical. For
current VT integration setup, use [implementation](implementation.md), the
[environment matrix](../../getting-started/environment.md), and the
[current status](../../status.md). Do not execute setup steps solely from this
proposal.

**Decision date:** 2026-11-04  
**Status:** Implementation in progress. See the [integration setup guide](implementation.md) for code, configuration, and verification requirements.
**Original scope:** The former separate backend and client repositories; all
maintained VT code now lives in this monorepo.

## Purpose

VT already owns a large commercial and logistics workflow. The goal is to use established free software and suitable free tiers for supporting capabilities, while keeping commercial authority in the backend. An integration must have a named use, an owner, a failure policy, and an honest source label. Adding a service must not silently change stock, money, dispatch, delivery, or verification rules.

This roadmap covers the eighteen approved components and one scheduling fallback. Pricing, quotas, permitted use, and provider APIs can change; review the linked official terms at implementation time. “Free” below means either open source software run on existing infrastructure or a provider tier with limits. It does not promise unlimited production capacity.

## Existing backend boundaries to preserve

- **Identity:** Better Auth owns accounts, email OTPs, sessions, and bearer authentication in `apps/api/src/auth.ts`. Business membership and driver authorization remain VT rules. Do not migrate identity to Supabase Auth.
- **Database:** `pg` pools, the restricted `prayaan_api` role, transaction-local `app.actor_user_id`, and RLS are implemented in `apps/api/src/db.ts`. Ordered SQL migrations and the VT checksum ledger remain the only schema migration authority.
- **Commerce:** Listings, price versions, stock ledger, offers, orders, freight acceptance, and demo payments are VT-owned state transitions. Money values ending in `_minor` are integer paise. No provider may rewrite historical terms or bypass atomic stock reservations.
- **Jobs:** `app.outbox_events`, the worker, and `app.integration_jobs` provide durable event and provider-job state. A scheduler wakes the worker; it does not replace this source of truth.
- **Files:** The API already authorizes private signed Supabase Storage uploads for evidence and compliance documents. Service-role credentials stay server-side.
- **Simulation:** KYC, RC, DL, payments, and e-way records remain simulated under the product decision. Draft invoices are unverified documents. New integrations must not present these as official checks or live financial transactions.

## Approved integration register

| #   | Component                               | Role                                             | Priority                | Cost model                                              | Dependency or gate                                                 |
| --- | --------------------------------------- | ------------------------------------------------ | ----------------------- | ------------------------------------------------------- | ------------------------------------------------------------------ |
| 1   | Drizzle ORM                             | Typed PostgreSQL access                          | Foundation              | Open source                                             | Preserve current `pg`, RLS actor context, and SQL migration ledger |
| 2   | Supabase Cron                           | Wake existing worker and scheduled maintenance   | Foundation              | Hosted Postgres module; confirm availability in project | Secure call to protected worker endpoint                           |
| 3   | Cloudflare Turnstile                    | Protect public web OTP entry                     | Foundation              | Free tier                                               | Server verification; mobile flow handled separately                |
| 4   | OpenRouteService                        | Road distance and ETA estimates                  | Logistics               | Free API key with limits                                | Geocoded locations and route-source metadata                       |
| 5   | AGMARKNET via data.gov.in               | Agricultural market reference prices             | Marketplace             | Open government data; API access conditions apply       | Commodity, unit, market, and freshness mapping                     |
| 6   | Expo Push Service                       | Driver device alerts                             | Communication           | Sending free; device credentials required               | Driver app token registration and worker delivery                  |
| 7   | Scalar                                  | Human-readable API reference                     | Foundation              | Open source package                                     | Accurate OpenAPI response and auth contracts                       |
| 8   | Sentry                                  | Backend error visibility                         | Foundation              | Free tier with limits                                   | Redaction and request/event correlation                            |
| 9   | PostGIS                                 | Spatial fleet corridors and nearby queries       | Logistics               | Supabase PostgreSQL extension                           | Canonical coordinates and reviewed spatial indexes                 |
| 10  | PostgreSQL full text search + `pg_trgm` | Catalogue search and typo tolerance              | Marketplace             | Database capability/extension                           | Search ranking, indexes, pagination                                |
| 11  | India Post PIN directory                | PIN, district, state, and delivery-office lookup | Locations               | Open government dataset                                 | Refresh and source-date policy                                     |
| 12  | Upstash Redis                           | Shared transient limits and selected caches      | Foundation, conditional | Free tier with limits                                   | Clear need beyond current Better Auth limits                       |
| 13  | React Email                             | Reusable transactional email templates           | Communication           | Open source                                             | Existing SMTP remains delivery transport                           |
| 14  | `pdf-lib`                               | Downloadable draft commercial documents          | Documents               | Open source                                             | Immutable invoice snapshot and draft watermark                     |
| 15  | QR code generation                      | Scannable consignment or handoff reference       | Documents               | Open source                                             | Server-side expiry and validation                                  |
| 16  | Sharp                                   | Listing-image normalization and compression      | Media                   | Open source; consumes server compute                    | Preserve evidence originals                                        |
| 17  | PostHog product analytics               | Workflow funnel and adoption events              | Operations              | Free tier with limits                                   | Minimal, privacy-reviewed event payloads                           |
| 18  | Supabase Realtime                       | Selected live message and trip views             | Communication           | Free tier with limits                                   | Private authorization compatible with Better Auth                  |

**Scheduler fallback:** If Supabase Cron cannot be enabled on the actual project or cannot meet the worker schedule, use Upstash QStash to call the protected worker endpoint. Do not schedule the same worker from both systems. Vercel Hobby Cron's once-daily minimum is not sufficient for timely notification processing. QStash's free allowance is currently 1,000 delivered messages per day; delivery attempts and retries count toward usage. A five-minute schedule alone is 288 calls per day. [Supabase Cron](https://supabase.com/docs/guides/cron), [QStash pricing](https://upstash.com/pricing/qstash), [Vercel Cron limits](https://vercel.com/docs/cron-jobs/usage-and-pricing)

## Workstream A — data access, search, and locations

### 1. Drizzle ORM

**Use:** Supply TypeScript schema types and typed queries for new or converted repository functions. Begin with read-oriented catalogue and reference data, then consider small writes. Drizzle supports the existing `node-postgres` driver and can introspect an existing PostgreSQL database. [Drizzle PostgreSQL connection](https://orm.drizzle.team/docs/get-started-postgresql), [Drizzle schema pull](https://orm.drizzle.team/docs/drizzle-kit-pull)

**Design:** Keep `apps/api/src/db.ts` as the connection and actor-context boundary. A Drizzle query made for an authenticated actor must use the restricted runtime role and the same transaction in which `app.actor_user_id` is set. Use a schema representation of the private `app` namespace and explicit mappings for `bigint`, `numeric`, timestamps, JSONB, and enums/check-constrained text. Never convert paise to floating-point rupees in a repository method.

**Migration ownership:** Keep SQL files in `infra/database/migrations/` and the `prayaan_meta.schema_migrations` ledger authoritative. Do not run `drizzle-kit push` or `drizzle-kit migrate` against this database. Schema pull is a starting snapshot, not permission to recreate RLS policies, triggers, functions, or grants. Retain reviewed SQL for high-contention stock, payment, claim, and trip transitions until there is a concrete reason to convert each operation.

### 9. PostGIS

**Use:** Store or derive canonical coordinates for pickup, delivery, and fleet service areas. Use spatial queries to find plausible fleets and nearby assets; OpenRouteService remains the road-routing source. City text can remain a display field, but it should not be the sole long-term corridor key.

**Design:** Introduce coordinates with a source and confidence/freshness field. Choose one coordinate order at the API boundary, use appropriate geography/geometry types and spatial indexes, and keep private driver positions behind existing participant access and retention rules. Fleet visibility must still be restricted by business authorization. Install PostGIS in a non-exposed extension schema. [Supabase PostGIS guide](https://supabase.com/docs/guides/database/extensions/postgis)

### 10. PostgreSQL full text search and `pg_trgm`

**Use:** Replace the current `ILIKE '%query%'` title filter in `GET /api/v1/lots` with indexed title/description/category search and controlled typo tolerance.

**Design:** Decide a normalized search document and ranking rules for title, commodity, and seller. Keep existing filters and pagination compatible. Use a GIN index for full text and a reviewed trigram index only where fuzzy matching materially helps. Avoid a separate search service until PostgreSQL search has a defined product limitation. `pg_trgm` is available among Supabase PostgreSQL extensions. [Supabase extensions](https://supabase.com/docs/guides/database/extensions)

### 11. India Post PIN directory

**Use:** Suggest district/state and detect obvious PIN entry mistakes in origin and destination addresses. Import a versioned snapshot from the official All India PIN directory; it is described as a monthly dataset. [Official catalogue](https://data.gov.in/catalog/all-india-pincode-directory-through-webservice)

**Design:** Keep the source date and import version. A PIN can map to multiple offices; do not assume one PIN uniquely identifies a street address or truck-accessible pickup point. Allow reviewed manual address details when a current PIN is absent from the published snapshot. This directory is an address aid, not geocoding or route verification.

### 12. Upstash Redis

**Use:** Introduce only for cross-instance transient needs: public OTP/request limits, short-lived route/geocode cache, and market-feed response cache. Better Auth already has a rate limiter; first identify which limits need a shared store across Vercel instances.

**Design:** Keys need tenant and purpose namespaces, explicit TTLs, and bounded cardinality. Never cache authorization decisions, OTP values, stock balances, order state, or ownership claims as authority. PostgreSQL remains the source of truth. Redis failure should degrade noncritical caching and must not silently disable a required abuse limit. The current free tier lists 256 MB and 500,000 commands/month. [Upstash Redis pricing](https://upstash.com/pricing/redis)

## Workstream B — identity, email, scheduling, and communication

### 2. Supabase Cron or QStash fallback

**Use:** Wake `GET /internal/worker/tick` frequently enough to process outbox notifications, integration jobs, and retention work. Also consider distinct scheduled tasks for market import and location cleanup only where their ownership is clear.

**Design:** Confirm Cron availability in the actual Supabase Free project before selecting it. Supabase documents Cron as `pg_cron` with run history, but its general documentation does not state a separate Free-plan entitlement guarantee. Secure the HTTP call without putting a reusable secret into a public table or response. Bound each tick, prevent overlapping duplicate schedules, and retain the worker's existing database leases and retry state. If using QStash, verify its request signature in addition to limiting the destination endpoint. [Supabase Cron](https://supabase.com/docs/guides/cron), [QStash schedules](https://upstash.com/docs/qstash/features/schedules)

### 3. Cloudflare Turnstile

**Use:** Protect the browser email OTP request and selected anonymous forms from scripted abuse. Keep Better Auth's existing attempt limits and server-side rate limits.

**Design:** Verify every Turnstile token on the API before initiating OTP delivery; never trust only the frontend widget. Bind expected action and hostname, handle expired/replayed tokens, and provide a deliberate native-driver-app path because the mobile app is not a normal browser page. Turnstile cannot replace account authorization or prevent abuse of authenticated endpoints. Its Free plan supports independent use and has widget/hostname limits. [Turnstile plans](https://developers.cloudflare.com/turnstile/plans/)

### 6. Expo Push Service

**Use:** Deliver assignment, acknowledgement deadline, exception, and delivery alerts to the driver device. In-app notifications remain the durable record.

**Design:** The driver app registers and rotates Expo push tokens; the API binds a token to the authenticated driver/device and revokes it on logout or invalid receipts. The outbox worker sends a short, nonsensitive payload, records ticket and receipt outcomes, retries transient failures, and does not consider a successful provider receipt proof that the human saw the alert. Expo says push sending has no cost and a per-project rate limit; Android needs FCM setup, while iOS device credentials require a paid Apple Developer account. [Expo push FAQ](https://docs.expo.dev/push-notifications/faq/), [setup](https://docs.expo.dev/push-notifications/push-notifications-setup/)

### 13. React Email

**Use:** Replace hand-written HTML strings in OTP delivery with reusable sign-in and action-confirmation templates; later add order and trip notification emails where useful.

**Design:** Keep Nodemailer/SMTP as the sending transport. Generate both accessible HTML and plain text, avoid putting private order details into subject lines, and version wording that explains code expiry and purpose. This is a template library, not an email delivery provider. [React Email](https://github.com/resend/react-email)

### 18. Supabase Realtime

**Use:** Selected negotiation-chat and trip-progress views after the underlying read permissions are explicit. The existing bounded notification stream can remain for the inbox.

**Design:** Better Auth sessions cannot be treated as Supabase Auth sessions. Define a server-controlled authorization bridge for short-lived, participant-scoped private channels or server-originated broadcasts. Never publish raw private `app` table changes to a public channel or expose the service-role key in a client. Account for fan-out: one database event delivered to many subscribers consumes multiple messages. Supabase currently lists a Free-plan Realtime message allowance. [Supabase Realtime usage](https://supabase.com/docs/guides/platform/manage-your-usage/realtime-messages)

## Workstream C — freight and market sources

### 4. OpenRouteService

**Use:** Provide road distance and travel-time estimates for freight quotes and trip planning, using origin/destination coordinates. Geocoding may be provided through the same account where permitted. [OpenRouteService API](https://openrouteservice.org/dev/)

**Design:** Add an adapter to the existing integration-job framework. Persist provider name, route profile, observed time, coordinate pair, distance, duration, and fallback status with the quote snapshot. Cache repeated corridor requests within quota. Reject obviously invalid coordinates and never silently convert an unavailable route into a zero-cost or zero-distance quote. Validate heavy-vehicle profile behavior for Indian corridors before describing any result as truck-safe; an ETA is an estimate, not a legal route guarantee.

### 5. AGMARKNET via data.gov.in

**Use:** Show external reference prices only for mapped agricultural commodities and mandis. The official dataset exposes daily minimum, maximum, and modal wholesale prices. [AGMARKNET dataset](https://www.data.gov.in/catalog/current-daily-price-various-commodities-various-markets-mandi)

**Design:** Ingest through a scheduled, versioned provider adapter. Maintain a reviewed mapping from VT commodity, variety, unit, location, and date to source records. Normalize units before comparing with listing prices; retain raw source and conversion metadata. Display source market and publication date. Never treat a missing or old feed as a current price, and never use a benchmark as an automatic seller price or negotiated term.

## Workstream D — API, errors, documents, and media

### 7. Scalar

**Use:** Present the generated OpenAPI document as a browsable reference for the buyer/seller, fleet, and driver teams. [Scalar Express integration](https://scalar.com/docs-for/express)

**Design:** First complete typed success/error envelopes, Better Auth operations, bearer/cookie security schemes, idempotency headers, and minor-unit money documentation. The rendered reference should be served from the same reviewed contract committed with the backend, not from a manually divergent list of endpoints. Never expose production credentials or private example data in examples.

### 8. Sentry

**Use:** Capture unhandled API and worker failures with request ID, release, safe route name, job ID, and environment. Include provider adapter failures without sending secrets or raw payloads. [Sentry](https://sentry.io/)

**Design:** Instrument Express and the worker entry points. Scrub Authorization/Cookie headers, OTPs, email addresses where not required, documents, location coordinates, bank-like references, and provider secrets. Set sampling and retention suitable for a free tier. Keep the existing `/internal/status` operational counts as a separate signal.

### 14. `pdf-lib`

**Use:** Produce downloadable versions of the already stored proforma and commercial invoice drafts. The existing endpoint serves HTML from a stored snapshot. [pdf-lib](https://pdf-lib.js.org/)

**Design:** Render exclusively from the immutable draft snapshot and preserve its version. Include a conspicuous `UNVERIFIED DRAFT` mark and the seller-supplied tax-data notice. Format paise as rupees only for display; never recalculate authoritative amounts from formatted text. An official GST invoice remains outside this integration.

### 15. QR code generation

**Use:** Print scannable consignment references on draft transport documents or initiate an on-site delivery handoff. [node-qrcode](https://github.com/soldair/node-qrcode)

**Design:** The QR contains an opaque reference or short-lived challenge, not a permanent OTP, bearer token, or private document URL. The backend must still check role, trip/consignment, status, expiration, and single use before a scan changes state. A QR image itself is not proof of delivery.

### 16. Sharp

**Use:** Normalize size, orientation, and format for seller listing photos to reduce Storage use and improve catalogue performance. [Sharp](https://sharp.pixelplumbing.com/)

**Design:** Process only accepted image types with pixel/dimension and output-size limits. Keep processing out of the critical order transaction. Preserve original driver, KYC, RC, and cargo evidence rather than replacing it with a recompressed derivative. Review Vercel function memory/time usage before choosing synchronous versus job processing.

## Workstream E — product insight

### 17. PostHog

**Use:** Measure aggregate progression through onboarding, listing publication, offer conversion, checkout, request acceptance, assignment, and delivery. Optional feature flags may stage noncritical capabilities. The current free tier lists 1 million analytics events per month. [PostHog pricing](https://posthog.com/pricing)

**Design:** Define a small server-emitted event dictionary with stable event names and safe metadata. Do not send OTPs, documents, precise driver routes, invoice contents, or full buyer/seller messages. Analytics delivery must never block a business transaction. Remote feature flags must not become the authority for stock, payments, RLS, or delivery rules.

## Implementation sequence and dependencies

1. **Architecture boundary review:** Reconcile current route behavior, worker ownership, error handling, configuration, and SQL migrations before integrating new tools. Record the actual current schema version and update stale handoff documents.
2. **Foundation:** Drizzle read-path pilot; complete OpenAPI and publish Scalar; instrument API/worker with Sentry; protect browser OTP with Turnstile. Choose Supabase Cron after checking project availability, otherwise QStash.
3. **Search and geography:** Add indexed PostgreSQL search and PIN snapshot import; establish coordinates, then PostGIS corridor matching. Introduce Upstash Redis only for an identified cross-instance limit or cache need.
4. **External data:** Add OpenRouteService and AGMARKNET through the current provider-job boundary with source, freshness, quotas, and explicit unavailable states.
5. **Communication and documents:** Add React Email, Expo push, draft PDF output, QR references, and listing-image processing. Add Realtime only after private authorization is designed.
6. **Product insight:** Add minimal PostHog events after the relevant business events and privacy rules are stable.

Every integration should add configuration names to `.env.example`, document who provisions credentials, avoid secrets in logs or database payloads, and define behavior when the provider is unavailable. Each schema change should be a new reviewed SQL migration. No integration should depend on a client directly accessing private `app` tables or the Supabase service-role credential.

## Decisions intentionally retained

- No live payment gateway, settlement, or recurring charge is selected. Order and subscription payments remain demo records.
- KYC, RC, and DL remain simulated. E-way records remain non-official. External document-check vendors are outside this approved set.
- VT remains the authority for orders, stock, offer versions, freight approvals, dispatch claims, driver/vehicle eligibility, and delivery confirmation.
- Supabase Storage and Better Auth remain in place; the approved additions complement them.
- Public OpenStreetMap tile or Nominatim servers are not a default production dependency. Their public services have usage restrictions, and a separate map-display decision is needed if the clients require a map. [OSM tile policy](https://operations.osmfoundation.org/policies/tiles/), [Nominatim policy](https://operations.osmfoundation.org/policies/nominatim/)
