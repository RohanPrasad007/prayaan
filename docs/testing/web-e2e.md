# Web journey test

The Playwright suite lives in `tests/e2e/web`, outside app source. It builds
and starts the fleet web app on port 3100 in API mode. The suite checks the
unauthenticated fleet route guard, sign-in accessibility, and desktop visual
layout. It also starts vendor web on port 3200 for catalogue search and
outage recovery against controlled API responses. It does not prove connected OTP delivery, API persistence, or tenant
isolation. The earlier local demo vehicle journey was removed with the
application's local mode.

Run `npx playwright install chromium` once on a development machine, then
`npm run test:e2e:web` from the repository root. The config pins the desktop
Chromium device and a 1280×800 viewport. Failed traces and screenshots are
written under the ignored `tests/e2e/web/test-results/` directory.
The `Web E2E` GitHub Actions workflow is disabled with the other workflows
because the account budget is exhausted. Run this command locally when fleet,
shared UI, or browser-test code changes, and attach the result and relevant
failure trace to the PR. It does not require provider credentials.

The separate axe check scans the fleet sign-in page for automatically
detectable WCAG 2.0 and 2.1 A/AA issues after its heading appears. It uses
`@axe-core/playwright` and fails on violations. This scan supplements manual
keyboard and assistive-technology review; extend it to stable authenticated
screens as the browser journeys grow.

## Connected vendor checkout on a disposable database

`npm run test:e2e:vendor-db` builds and starts vendor web at
`http://127.0.0.1:3200`, starts the API in the test process at
`http://127.0.0.1:4100`, and uses Playwright to sign in a synthetic buyer,
add a lot to the cart, enter a delivery address, and record a demo advance.
It checks the saved order status, consignment destination, and advance amount.
It requires a disposable local PostgreSQL database with all migrations and
the runtime role already installed, plus Chromium from
`npx playwright install chromium`. Set `NODE_ENV=test`, `DATABASE_URL`, and
`RUNTIME_DATABASE_URL`; both database URLs must target
`127.0.0.1/prayaan_test`. The command refuses shared or hosted databases.
The test creates synthetic rows and resets the disposable Better Auth rate
limit table, so use a fresh local database when repeatability matters. Keep
ports 3200 and 4100 free before running it.

The fleet sign-in page has a reviewed desktop screenshot in
`tests/e2e/web/__screenshots__/fleet-sign-in.png`. Playwright uses the pinned
Chromium device and 1280×800 viewport, waits for fonts, disables animations,
and compares against that image with a 2% pixel difference limit. Run the
normal `npm run test:e2e:web` command to check it. Update the baseline only
after inspecting the rendered page and approving a deliberate visual change:
`npx playwright test --config=tests/e2e/web/playwright.config.ts fleet-visual.spec.ts --update-snapshots`.

`vendor-fulfilment.spec.ts` uses controlled browser/API fixtures for measured staging and code issuance plus seller-managed dispatch/proof followed by buyer email-action sign-off. It checks preserved requirements, E.164 normalization, no seller auto-confirmation and accessibility of seller controls. It does not prove deployed auth, SMTP, bank transfer or Android acceptance.
