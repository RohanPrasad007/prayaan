# Admin Records — 15 December 2026

Implementation: Lakshay. [Implementation card](https://trello.com/c/xLIBcqeu).
[Rohan QA](https://trello.com/c/0rAPkTiy) remains Review with his owner label;
actual membership awaits the unavailable browser-profile connection. A label is
not assignment or independent acceptance; the connector cannot add card members.

## Delivered behavior

Records search preserves the supported business/order/consignment/trip protocol,
human public references and bounded pagination. The existing API projects business
names as `label`; both Records results and the Case business picker now consume
that actual field. The earlier Case picker assumed `name`, which its initial
fixture incorrectly supplied. The fixture now matches the owning API projection
and checks the human label plus canonical selected UUID. No search API changed.

Detail uses type-specific lifecycle summaries: business name/kind/status/created,
order status/placed, and consignment/trip status/created. Known business kinds
have human labels. Original identifiers and unknown fields remain in Technical
record details. No unprojected route, date, capacity or money value is invented.
Related business/order/consignment/trip/case cards retain exact valid identities;
an absent/invalid link identity shows the reference without an invented URL.

Context fails closed unless the requested root ID matches, bounded/read-only
flags agree, each relationship list stays within 30 records and the event list
within 50. Unavailable events differ from an explicitly empty list. Recent events
preserve recorded time, original event code and the server's newest-first order.

Bank values retain exact source paise, including zero and large string integers;
there is no floating-point conversion. The existing bank schema restricts currency
to INR. Known states explicitly describe party reports (for example, “Payee reports
credit”), not independent settlement. Unknown states remain original diagnostic
codes. The bank section repeats the operational boundary beside its records.

This is read-only presentation: no API/migration/env/dependency/access/financial
policy change, no provider payload, private media, edit or retry operation added.
Existing source/role retirement and locale-independent queries remain authoritative.

## Verification

All 67 selected production-build browser scenarios passed. Final focused Records
checks passed after extracting the typed bank-state presenter. New scenarios cover
all four raw search types, bounded navigation, long values/technical disclosure,
invalid/unbounded context, root-ID mismatch and a missing relationship identity.
The broader gate includes Case lookup against the corrected API `label`, role,
failure/reload, original source values and locale/read-count preservation.

Shared/Admin i18n, Admin typecheck/zero-warning lint, source guards and docs links
are checked. Existing localization tests still assert exact zero/large paise and
the non-settlement warning; they now open the technical disclosure before checking
an unknown field. Controlled tests intercept all writes; none were sent.

Before uses main `e0ed22f7`; after uses this implementation. The final bank fixture
was aligned from an unknown `PARTY_CONFIRMED` test value to the actual schema's
`PAYEE_CONFIRMED`. References and exact amount remain the same; this visual change
is not evidence of an actual bank-state transition or receipt of funds.

| Surface | Desktop before                      | Desktop after                     | Mobile before                      | Mobile after                     |
| ------- | ----------------------------------- | --------------------------------- | ---------------------------------- | -------------------------------- |
| Search  | [Before](before-queue-desktop.png)  | [After](after-queue-desktop.png)  | [Before](before-queue-mobile.png)  | [After](after-queue-mobile.png)  |
| Context | [Before](before-detail-desktop.png) | [After](after-detail-desktop.png) | [Before](before-detail-mobile.png) | [After](after-detail-mobile.png) |

Desktop 1440 × 1000 and mobile 390 × 844. 320px after:
[search](after-queue-small-mobile.png), [context](after-detail-small-mobile.png).
No 320px baseline captured. Horizontal overflow and serious/critical main-content
axe checks pass in the controlled context journey.

Independent QA needs actual authorized staff, matching hosted/API versions,
real permission/relationship readback, screen-reader/zoom and fluent EN/HI/KN.
Vercel account restrictions still block previews. These fixtures establish neither
hosted acceptance, financial settlement nor a 10/10 usability rating.
