# Web diagnostics and display formatting

Fleet owner mounts TanStack Query Devtools only during local development. It is
loaded separately from the main provider and omitted by the production build.
Use `npm run dev:fleet` to inspect query keys, freshness, retries, and cache
invalidations while working on API-backed screens. Devtools expose local query
data, so do not open them while screen sharing account data.

The shared helpers in `packages/ui/src/lib/format.ts` format rupees, quantities,
and instants for the two web apps. `formatInr` accepts **rupees**; convert paise
first. Invalid numeric values and timestamps display `—`. Amounts use `en-IN`
grouping. Quantities preserve four decimal places of catalogue precision.
Date and time helpers display an instant in `Asia/Kolkata` so server and browser
renders agree even when a viewer's computer uses another zone.

The instant helpers are for timestamps with a timezone (`Z` or an offset), not
date-only business values such as a subscription end date. Preserve the original
calendar day for those fields and decide its display rules at the domain
boundary. Product cards and transport-request details are the first migrated
screens; remaining inline `toLocaleString` calls should move as their owning
screens are changed.

Run `npm test --workspace=@vt/ui` for the formatter cases. The tests
cover Indian digit grouping, invalid values, and a timestamp crossing midnight
between UTC and Kolkata. Run both web builds to check shared-package imports.
