# Zod-driven OpenAPI migration

Road preview/commit now share `routes/road-route-schema.ts` between runtime
validation and generated input bodies. The road/physical confirmation literals
remain required; their notes are optional/max1000. [Dispatch boundary](../architecture/dispatch-review-confirmation.md).

Shared runtime Zod schemas now drive OpenAPI inputs for fleet vehicles and
corridors, trip scheduling and exceptions, transport requests, carrier quotes,
business creation/profile settings, RFQs, cart items, consignment readiness,
order disputes, driver incidents/media/KYC/location/push, and Realtime token
queries. The [tooling implementation plan](../development/tooling-implementation-plan.md)
tracks the completed slices and remaining groups. The Realtime topic schema
requires an `offer:` or `trip:` prefix followed by the same lowercase UUID
shape at both boundaries.
Its pickup location schema lives in `apps/api/src/booking-location-schema.ts`
so contract generation can import it without starting the API database layer.
Route-specific `*-schema.ts` modules under `apps/api/src/routes/` export the
request schemas; routes parse requests with them, and
`scripts/generate-openapi.mjs` converts them to OpenAPI 3.1 JSON Schema. The
generated document remains
`docs/api/openapi.yaml`, and `packages/api-contract/src/generated.ts` remains
the generated client type source.

The generator runs with `tsx` to resolve TypeScript route schema imports. It uses `io: 'input'` because OpenAPI describes the submitted body, while Zod defaults add fields to parsed output. The generated request schema intentionally includes Zod's UUID pattern and positive constraints. The routes still enforce membership and resource-state checks after parsing. Zod JSON Schema cannot express the pickup location's paired latitude/longitude refinement; runtime parsing enforces it.

The specification update requires at least one field. Zod enforces this with
`refine`; its JSON Schema exporter does not represent that refinement, so the
generator adds `minProperties: 1` to that request body. A parity test checks
both the generated shape and the runtime empty-body rejection.

Run `npm run openapi`, `npm run contract:generate`, and
`npm run openapi:check` after changing a schema. Route contract tests compare
generated request bodies with Zod's JSON Schema output and check runtime
parsing. Typecheck API and affected clients before merging a contract change.

Other route groups still use the existing generator's manually maintained request and response schemas. Migrate each group separately, including response contracts and runtime validation where useful; do not replace the entire generator in one change.
