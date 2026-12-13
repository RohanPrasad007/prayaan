# API structured logging

The API uses Pino and pino-http for JSON request and worker logs. Each HTTP response carries a validated `X-Request-ID`; a malformed supplied value is replaced. Async request context passes that ID to nested worker stages invoked by the protected scheduler route. Standalone worker polls emit the same structured event fields without an HTTP request ID.

HTTP logs include request ID, method, matched route template, status, and duration. The route template is captured when the response completes, after Express routing. They do not include request or response bodies, raw URLs, query strings, headers, or error messages and stacks. Pino also redacts credential-shaped fields in application log objects. Unexpected API and worker errors log only an error type and safe codes; Sentry remains the error diagnostics channel.

Do not log OTPs, passwords, bearer tokens, cookies, raw request objects, or payment payloads. Add explicit allowlisted fields to a log call only after checking their privacy impact. Use `contextualLogger()` inside worker stages that can run under an HTTP request so their events share the request ID.

The notification SSE route also uses `contextualLogger()` when the stream
fails. It emits an error type and request ID, while the browser receives the
stable `STREAM_UNAVAILABLE` code. The exception message and stack stay out of
application logs.

Database pool failures and idempotency persistence/release failures use the
same structured logger. They retain safe pool or operation context and an error
type, without printing exception messages, SQL details, or connection URLs.

SMTP OTP delivery, integration adapter failures, listing image cleanup,
Realtime broadcast failures, and the serverless pooler warning also use the
shared logger. Their event fields contain provider or operation codes, HTTP
status, resource IDs, and error types; raw exception text and payloads are
excluded. Email OTP and action confirmation codes are never printed to the API
terminal. The separate development phone `OTP_MODE=console` prints phone test
codes and is rejected in production configuration.

Verify with `npm exec -w apps/api vitest run src/logging.test.ts`, `npm run typecheck -w apps/api`, and the API test suite. The logging test sends synthetic secrets in headers and a query string and confirms none appear in captured log output.
