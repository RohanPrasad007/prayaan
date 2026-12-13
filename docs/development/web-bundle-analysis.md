# Web bundle analysis

The two Next.js 16.4.6 apps use Next's built-in Turbopack analyzer. No extra
analyzer package or production runtime dependency is needed. From the repository
root, run `npm run analyze:fleet` or `npm run analyze:vendor`. Each command makes
a production analysis build and saves an interactive report under that app's
ignored `.next/diagnostics/analyze/` directory. Open its `index.html` or run
`npm exec --workspace=@vt/fleet-owner -- next analyze` (substitute
`@vt/vendor-web` for the vendor app) for the interactive view.

The generated route summary is under each app's ignored
`.next/diagnostics/analyze/data/route-summaries.json`; it is not a tracked
repository file. Compare the same route and
build environment before and after a change. `client.size` counts client modules
assigned to that route, including shared modules, so do not add route totals or
interpret the number as a single navigation's network transfer. The compressed
column is the analyzer's compressed module estimate, not a measured browser load.

## Initial baseline

These figures were generated on 2 December 2026 with Node 26, Next.js 16.4.6,
and `next analyze --output` on Windows. The local environment had
`NEXT_PUBLIC_DATA_MODE=local` for fleet and `NEXT_PUBLIC_USE_MOCK=true` for
vendor before those modes became test-only. These figures are historical and
must not be used as a current connected-build baseline. Rebuild both apps in
API mode before setting a performance budget; record the mode with every
comparison.

| App         | Route                 | Client KiB | Compressed KiB |
| ----------- | --------------------- | ---------: | -------------: |
| Fleet owner | `/login`              |      1,146 |            382 |
| Fleet owner | `/vehicles`           |      1,196 |            402 |
| Fleet owner | `/vehicles/add`       |      1,215 |            408 |
| Fleet owner | `/vehicles/[id]/edit` |      1,222 |            412 |
| Vendor web  | `/login`              |      2,338 |            466 |
| Vendor web  | `/catalogue`          |      2,408 |            492 |
| Vendor web  | `/listings`           |      2,413 |            492 |
| Vendor web  | `/orders/[id]`        |      2,411 |            489 |

The vendor routes include substantially more client module code than fleet
routes in this baseline. Use the analyzer's import chains to choose a concrete
split or server-side move, then record the same route values after that change.
Keep analyzer output out of Git because it is generated and environment-specific.

At baseline, repeating the vendor analysis with `NEXT_PUBLIC_USE_MOCK=false`
produced the same four route totals. The client graph included the roughly
1 MiB uncompressed `taxonomy.seed.ts` module. The follow-up below measures
whether that module was actually requested by the browser.

## Mock taxonomy loading follow-up

The mock storage engine now loads the large taxonomy seed only when its mock
catalogue service needs it. To measure the effect, both `main` and the changed
tree were built with `NEXT_PUBLIC_USE_MOCK=false` on Windows, then served with
`next start`. Fresh headless Chromium pages visited `/login`, `/`, and
`/catalogue` through `networkidle` while recording JavaScript responses.

| Route        | Original `main`                             | With lazy mock taxonomy            |
| ------------ | ------------------------------------------- | ---------------------------------- |
| `/login`     | Requested the 1,120,281-byte taxonomy chunk | Did not request the taxonomy chunk |
| `/`          | Requested the same chunk                    | Did not request the taxonomy chunk |
| `/catalogue` | Requested the same chunk                    | Did not request the taxonomy chunk |

The changed build still emits a roughly 1 MiB taxonomy asset for mock mode,
and the analyzer's route totals remain around 2.3–2.4 MiB because its graph
counts that lazy module. The table describes observed initial requests on
these three routes, not a CDN-compressed transfer estimate or every route.
The seeded taxonomy remains available to mock catalogue calls.

[Next.js package bundling guide](https://nextjs.org/docs/app/guides/package-bundling)
describes the built-in analyzer and its export format.
