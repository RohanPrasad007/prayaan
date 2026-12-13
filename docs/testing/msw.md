# Controlled API mocks with MSW

The first MSW handler group covers the vendor catalogue `GET /api/v1/lots` API. It runs only in Vitest and returns a contract-typed lot with a fixed timestamp. The test calls the real `vtFetch` path through `catalogueApiService`, verifies the UI mapping, then overrides the handler with a 503 to verify the service surfaces an error instead of silently returning mock success.

The handler is in `apps/vendor-web/src/test/msw/catalogue-handlers.ts`; it is test code, not an app runtime fallback. The server starts, resets handlers, and closes inside the test file, so unrelated tests and production builds do not intercept requests. Add handlers by API group and keep response fields aligned with `@vt/api-contract`.

Run `npm exec -w apps/vendor-web vitest run src/services/api/catalogue-api.service.test.ts` or the full vendor test suite. Real API integration tests remain separate and must not use MSW. Future migrations should replace duplicate per-test fetch stubs one service at a time.

The same MSW boundary also verifies that failed commodity and unit reference
requests propagate a 503 in connected mode. The catalogue screen shows a filter
availability warning while retaining any loaded product results; it does not
replace failed reference data with hard-coded fixture options.
The commodity reference success case now checks that one contract-shaped API
response supplies both distinct category names and commodity names for filters.

The order-dispute handler group covers list, detail, report, and reply routes.
Its fixed fixture conforms to the generated response type, including the
`dispute_id` on each detail message. The service test calls the real API
adapter through `vtFetch`, checks the active-business query and request
bodies, and verifies a 503 is propagated. The handlers live in
`apps/vendor-web/src/test/msw/dispute-handlers.ts`; they are used by Vitest only.
Run `npm exec -w apps/vendor-web vitest run src/services/api/order-dispute-api.service.test.ts`.
