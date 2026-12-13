# VT audit, round 2 — 3 December 2026

> Historical record — current status: [VT status](../status.md). Results, owners, paths and configuration below describe the recorded revision/date. Recheck current source and the release guide before executing old commands.

This round follows the [first full audit](full-audit-2026-12-03.md). It starts from `main` commit `6ad2d54` and focuses on browser coverage omitted in that pass, especially the connected vendor web app. No new database migration or hosted configuration change was made.

## Findings and fixes

| Finding | Evidence | Resolution |
| --- | --- | --- |
| Private vendor pages stayed open for a signed-out user | Local browser test reached `/orders` without a redirect. The page disabled its list query but showed an empty business workspace. | The auth provider redirects signed-out users from orders and detail, dashboard, cart, checkout, negotiations, RFQs and detail, issues, notifications, profile, subscription, and listings to sign-in with a return path. Public catalogue and support remain accessible. This is a navigation guard; the API remains the authorization boundary. |
| Vendor sign-in failed automated WCAG AA contrast | Axe found small text in the login card and footer below the 4.5:1 threshold. | Darkened the affected text. The sign-in scan now has no detected WCAG A/AA violations. |
| Vendor footer claimed live service status without checking it | The footer always said “System Online” and exposed framework names. | Removed the unconditional status badge and replaced implementation text with the product tagline. The simulated payment disclosure remains visible. |

## Verification

- `npm run test:e2e:web`: 19/19 passed, including 13 private vendor paths, two public paths, vendor sign-in accessibility, and the three existing fleet checks. The Playwright harness now starts both Next.js applications in connected mode.
- Vendor unit suite: 38 files, 125/125 tests passed.
- Vendor TypeScript check passed. ESLint passed with the existing `<img>` performance warning in the order invoice dialog.
- GitHub `main` and `staging` had the same code tree at the start of this round. Fresh staging deployments from the prior audit were still Vercel rate limited with “retry in 24 hours”; no claim is made that hosted aliases run this round’s code.

## Still outside this round

Signed-in hosted buyer/seller and fleet quote journeys, Android device camera/location/push/offline replay, payment/compliance provider outcomes, and cleanup of synthetic data in the shared VT database still need separate evidence. The web tests exercise signed-out navigation and sign-in accessibility; they do not prove business transaction success. GitHub Actions jobs still cannot start, and `main` still lacks required checks. See the first audit for the broader security, dependency, and integration inventory.
