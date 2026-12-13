# Per-app identity and session boundary

## App session contract (10 December 2026)

VT keeps one Better Auth person record. New sign-ins use three Better Auth
endpoints backed by the same identity database but with separate cookie names:

| App    | Auth base path     | Cookie                                     | API request header |
| ------ | ------------------ | ------------------------------------------ | ------------------ |
| Vendor | `/api/auth/vendor` | `vt-vendor.session_token`                  | `X-VT-App: vendor` |
| Fleet  | `/api/auth/fleet`  | `vt-fleet.session_token`                   | `X-VT-App: fleet`  |
| Driver | `/api/auth/driver` | `vt-driver.session_token` or native bearer | `X-VT-App: driver` |

HTTPS prefixes those cookies with `__Secure-`; the API applies `Secure`,
`HttpOnly` and `SameSite=None` for cross-site browser clients. The API does not
set a broad cookie domain. Direct API calls keep a host-only API cookie;
hosted Next.js proxies relay `Set-Cookie` to their own portal host. Fleet now
forwards only its scoped session/account cookies and forces its own app header;
Vendor now enforces the equivalent Vendor-only cookie/header boundary. In production the API requires the Vendor request `Origin`
to match `VENDOR_WEB_ORIGIN` or an exact `VENDOR_WEB_ORIGINS` entry, the Fleet
origin to match `WEB_ORIGIN` or `FLEET_WEB_ORIGINS`, and the native Driver to
use the API origin or omit `Origin`. Local loopback origins work in development.
Production and Preview client origins must each be listed explicitly for direct
browser-to-API calls; broad CORS allowlisting alone does not authorize another
app's cookie. A trusted same-origin proxy must enforce its fixed app scope,
forward only that app's cookie and set `X-VT-App` itself. It must never trust an
incoming browser-supplied app header or relay another app's cookie. No wildcard
cookie domain or token-bearing cross-portal redirect is needed. The native
Driver stores the bearer credential in secure device storage. The API stores
the authoritative app scope on the
Better Auth session row. `X-VT-App` selects which cookie to validate; it does
not grant membership, capability, driver binding or resource access. A scoped
session used with another app's header returns `401 APP_SESSION_MISMATCH` or
`401 UNAUTHENTICATED`. A request with several app cookies and no app header
returns `400 APP_SCOPE_REQUIRED`.

`GET /api/v1/me` returns only Vendor memberships to a Vendor session, only
Fleet memberships to a Fleet session, and no business memberships to a Driver
session. Business authorization also checks the session's app kind in addition
to membership and capability; the Driver API binding rejects web app sessions.

Each app sends OTP through its own auth base path, signs in there, and signs
out via its own `/sign-out`. This revokes only that session. The ordinary
client sign-out must also clear that app's private caches, drafts, context
preference and in-flight result generation. Revoke-all-devices is a separately
named account action; ordinary sign-out must never call it. Driver session
binding refuses Vendor/Fleet-scoped sessions, preserving the newer Driver
session rule among Driver sign-ins. `GET /api/v1/app-context/:scope` rejects a
different scoped app with `403 WRONG_APP_SESSION` and still checks active
membership, business capability or enrolled Driver record.

Migration `20261210016400` adds the server-assigned `appScope` to session rows.
Existing sessions are tagged `legacy` and continue on `/api/auth` during the
client transition. This compatibility path is **not** independent across web
portals. Vendor, Fleet and Driver clients now use their scoped paths/headers;
expire the legacy compatibility path only after independent three-app acceptance. A client must
not advertise independent sign-out while it still uses the legacy endpoint.
The connected API fixture `app-scoped-session-http.test.ts` verifies all three
sessions for one person, scoped logout, wrong-cookie rejection, projection
isolation and denial of a web session on Driver binding. Client-owner acceptance
still requires matching revisions and real browser/native sign-ins.

As of 8 December 2026, `GET /api/v1/app-context/:scope` resolves the authorized Vendor, Fleet or Driver identity for the authenticated person. Vendor requires active membership in an active Vendor business with active BUYER or SELLER capability. Fleet requires active membership in an active Fleet business with FLEET_OPERATOR capability. A previously chosen business ID is a hint and is accepted only if still eligible. One eligible business is selected; more than one without a valid hint returns `AMBIGUOUS` and an authorized one-time choice list. A suspended account is not treated as a new onboarding candidate. Driver context is the enrolled driver record, not a business membership. It reports whether the current authenticated session is bound to the active driver. No query mutates that binding.

The endpoint returns `userId`, the profile display name, `app`, `state` and either the authorized context or null. It does not expose the other app's business list. A failed HTTP request is a retryable error for the client, not `ONBOARDING_REQUIRED`. The [endpoint reference](../api/endpoint-reference.md) and generated OpenAPI contract are the wire format. The guarded VT database has actor-scoped membership and driver-context functions in migrations `20261208014100` and `20261208014200` so suspended businesses remain visible to their own members without weakening the general business RLS. The connected test covers membership order, buyer-only Vendor, a suspended Fleet and Driver, forged preference, another account and missing Driver enrollment.

## Remaining rollout

### Fleet workspace projection client implemented on 11 December

Fleet OTP completion and restoration now resolve the existing authorized Fleet
projection before accepting a workspace. The Header, guarded routes and repository
IDs use that one context; first-membership/kind/role and unscoped UUID fallbacks
are removed. Ambiguous accounts make one authorized, server-validated choice;
denied access and retryable failures cannot become onboarding. Actor boundaries
clear private Query state and retire old identity/profile results. See the
[client design](fleet-workspace-identity.md) and
[verification](../testing/fleet-workspace-identity-2026-12-11.md).

The subsequent [scoped Fleet lifecycle](fleet-scoped-sessions.md) implements
`/api/auth/fleet`, the fixed-scope proxy and private transport/logout boundaries.
Local and connected API checks pass; independent real cross-app/hosted acceptance remains open.

### Driver client implemented on 11 December

The Driver client now uses its scoped OTP, sign-in, get-session and sign-out
endpoints and forces its scope header on all JSON and private PDF requests.
Only scoped Driver cookies are captured; a returned bearer is retained separately
and is never synthesized from a signed cookie. SecureStore keys now use guarded Prayaan-name compatibility reads/removal; the
SQLite outbox and existing partitions retain their historical identity. Their existence
is not proof of a scoped session: a rejected legacy session needs a fresh login.

Explicit OTP login activates an invitation when supplied, binds the current
session, then checks the authorized Driver context and real Better Auth
session identity/expiry. Cold restore only reads those authorities; it never
rebinds an old session over a newer Driver login. No Vendor/Fleet business
selector is introduced. Missing enrollment, suspension, incomplete identity and
lost binding have explicit sign-in/Fleet-contact guidance. Dashboard identity
must match the context; Driver and employing Fleet names come from that context.

Logout clears the visible profile/KYC immediately, retires in-flight store
results and clears local KYC assets. Credential cleanup removes private packet
cache and active-Driver preference while leaving the original owner's durable
outbox intact. A transport generation rejects late JSON/PDF/auth results; KYC
uploads and push registration check the same generation between async stages.
Replay requires both server identity readback and the in-memory verified Driver
at the POST boundary. An account switch leaves the original operation retryable
with its original owner/key; it is not a business conflict or confirmed action.
Network restoration failure offers retry without inventing a profile or erasing
credentials. [Local evidence and outstanding acceptance](../testing/driver-identity-2026-12-11.md)
separate mocked-native checks from real Android and cross-app sign-in proof.

On 12 December, the [enrollment boundary follow-up](../testing/driver-enrollment-boundaries-2026-12-12.md)
also revokes the verified in-memory Driver and persisted active partition after
failed session/profile validation. Credentials survive retryable failures; durable
outbox rows and original idempotency keys remain untouched. Queue reads and new
offline writes require the persisted owner to match the verified Driver, so an
old preference alone cannot expose the queue. A generation change retires old
HTTP results, and an old failed request cannot revoke a replacement identity.
The auth store clears local KYC assets on missing/failed restoration and never
publishes approved access when its subsequent KYC identity refresh fails.
Suspension screens retain the server's actionable guidance instead of linking
to a protected Help route that the suspended account cannot enter.

The old `/api/auth` endpoint and `better-auth.session_token` remain for legacy
compatibility and the separate Admin staff session. All three current clients now send fixed scoped paths/headers;
Vendor implements [validated workspace and scoped lifecycle](vendor-workspace-identity.md). Fleet proxy cookie
isolation and cache/context cleanup have local tests, with [evidence and limits](../testing/fleet-scoped-sessions-2026-12-11.md).
The hosted API migration and
simultaneous signed-in browser/native acceptance remain open while deployment
is unavailable. The legacy endpoint can be removed only after that rollout.
