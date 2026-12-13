# Fleet owner API handoff

Use this checklist when fleet UI and API owners change a connected workflow.
The [shared contract](../../api/openapi.yaml) and route source define the
wire format; this page records the handoff procedure.

1. Name the user action, fleet business, route, current request/response, and
   missing field or behavior. Include the loading, empty, error, and forbidden
   states seen in the UI.
2. Lakshay changes the API route/schema, permission checks, migration if
   needed, endpoint reference, OpenAPI generation, and denial/integration
   tests. Applied SQL migrations are immutable.
3. Lakshay updates the fleet adapter under `src/api/repositories`, client model
   mapping, service validation, and form or page behavior. API failures
   remain errors; local repositories are isolated test fixtures only.
4. Regenerate and check `packages/api-contract` through
   `npm run openapi:check`. Run API, database, fleet typecheck/test/lint/build,
   and one connected client journey where the change warrants it.
5. Record the revision, test evidence, target project ref, and any remaining
   UI or device gap in [release rehearsal](../../operations/release-rehearsal.md).

Do not send database owner URLs, SMTP credentials, OTPs, session cookies, or
Vercel bypass values through a client bundle or PR. The API and database, not
the frontend, decide fleet business authority. See
[frontend integration](../../api/frontend-integration.md) for cross-client
rules and [Git handoff](../../team/git-handbook.md) for the PR routine.
