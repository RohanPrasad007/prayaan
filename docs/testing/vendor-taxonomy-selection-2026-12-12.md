# Full Vendor taxonomy verification — 12 December 2026

Implementation: [Vendor full taxonomy](https://trello.com/c/HxPJk4Ah); independent [Rohan QA](https://trello.com/c/ScxwrHis). [Architecture](../architecture/vendor-taxonomy-selection.md). This record separates read-only shared-database evidence, controlled local browser/service fixtures and independent hosted acceptance.

## Reference coverage

Reviewed source `data/reference/vt-catalogue.tsv`: 37 categories / 356 paths / 1,509 types. Approved goods-only subset: 36 categories / 352 paths / 1,464 goods. Forty-five services are excluded. Tests load this existing source rather than inventing a smaller seed or shipping test data in the app.

A fresh read-only query of `vt-staging` / `tester` / `akshaytester5280@gmail.com` (`aqziacloliklfqxvtzjj`) matched every normalized source goods path, with zero missing. It also found one extra active Weight test category/commodity linked to two lots and two weight policies, giving 37 active categories / 1,465 active commodities / 353 distinct paths including the fixture's null subcategory. These business/test references were preserved; no seed or schema mutation was run. Source totals and current database totals must not be conflated.

## Local checks

Full Vendor suite: **751 tests across 102 files passed**. New tests cover complete reference coverage through the real HTTP adapter, cascading listing choices and Other/custom reset, complete filter metadata, dependent product options, category/subcategory chip removal, price-bound reset and zero display. A 1,509-option selector stress fixture checks end selection/scroll, unknown text and Escape without implicit writes.

**Vendor typecheck and zero-warning ESLint passed**, as did Vendor/Fleet production builds, 333-document link checks and contract freshness. All **seven production-build browser journeys passed** using controlled signed-in HTTP fixtures for desktop/mobile filter search and exact API parameters, parent-chip removal, listing keyboard/Escape/reset/Other and captured listing payload, alongside the existing catalogue and packing regressions. Such captures create no shared listing, stock or reference row. Independent hosted QA remains on Rohan's card; Vercel activation is deferred to 13 December.

```powershell
npm run test --workspace=@vt/vendor-web -- --maxWorkers=2
npm run typecheck --workspace=@vt/vendor-web
npm run lint --workspace=@vt/vendor-web
npm run test:e2e:web -- vendor-taxonomy.spec.ts vendor-catalogue.spec.ts vendor-packing.spec.ts --workers=1
npm run docs:check
npm run contract:check
```

A saturated parallel run hit existing packing-test timing and the large selector stress assertion timeout. The stress assertion now avoids repeated expensive visibility scans of 1,509 options; the final unit suite uses two workers and the final browser suite one worker. No app timeout or validation was relaxed.

No API policy, schema, environment, handoff ZIP or dependency changes are required. PR/SHA and final verification results are recorded on the linked implementation and QA cards.
