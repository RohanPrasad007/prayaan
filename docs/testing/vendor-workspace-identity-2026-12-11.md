# Vendor identity verification — 11 December 2026

Follow-up: [Vendor focus regression](vendor-focus-refresh-2026-12-11.md) supersedes the former blocking-on-every-focus behaviour. Same-authority checks preserve the mounted view and transport generation; authorization changes/failures still retire access.

**Subsequent disposition — 11 December:** Lakshay explicitly approved closure of the implemented cards; the original implementation was moved to Done. Independent Rohan QA remains open unless separately evidenced. This does not change the recorded test results or establish hosted/device acceptance. See [current status](../status.md).

Implementation: [validated identity and sessions](../architecture/vendor-workspace-identity.md).
Cards: [scoped identity](https://trello.com/c/SwxGuvpN),
[projection companion](https://trello.com/c/Lhp4NbCJ).

## Local evidence

- Vendor Vitest:503 tests /83 files pass. Cases cover Strict Mode, failed/429
  restoration with cached data, authorized ambiguity choice, denied access,
  onboarding, partial capabilities, same-business different-person replacement,
  delayed old results, focus/draft preservation, logout failure/retry, protected
  API401 and public catalogue availability without private authorization.
- Typecheck, ESLint and production Next build pass.
- Proxy tests cover fixed Vendor header, cookie isolation, blocked alternate auth
  paths and upstream behavior. SDK tests exercise actual Better Auth routes,
  credentials/no-store/header behavior; protected document helpers share the
  transport generation and scope boundary.
- Production Chromium exercises the real client SDK and application against
  controlled intercepted HTTP, including authorized business selection after a
  wrong first Fleet membership, denied access,429/retry, failed logout/retry,
  seller-only dashboard despite a buyer query parameter,390px automated serious/
  critical accessibility checks, and existing catalogue/packing/negotiation/
  fulfilment journeys. All27 Vendor browser cases pass, including those identity and existing workflow cases.

Browser tests override the public API origin only in the child build process
to loopback4100, run Vendor production on3200 and intercept controlled replies.
Stored env files are unchanged. These are application regression tests, not
proof of real SMTP, cookie behavior across hosted origins, bank credit or device
acceptance. No database fixture is created by this change. The prior connected
three-app HTTP/RLS evidence is in [Fleet scoped-session verification](fleet-scoped-sessions-2026-12-11.md);
it was not rerun or represented as fresh Vendor browser sign-in evidence.

## Rohan independent acceptance

Use matching merged revisions. Sign in with real SMTP and a person who belongs
to Fleet plus BUYER-only/Seller-only Vendor businesses. Confirm names, selected
business, permitted modes and retained deep links on reload. Remove/suspend
membership and retry without seeing old private data. Switch people (including
two people in the same business), inspect orders/cart/drafts, and confirm no
previous account leaks. Lose the identity request and retry; public catalogue
must remain usable while private views remain blocked. Fail/retry sign-out;
private UI clears immediately and Vendor revocation does not end Fleet/Driver.
Use the [existing three-app QA](https://trello.com/c/cumHmAg1) for simultaneous
real sessions and a Driver device. Record exact revisions and screenshots.
Hosted acceptance is deferred to13 December2026 because the Vercel account is
blocked. Implementation cards remain In Progress until Lakshay authorizes Done.
