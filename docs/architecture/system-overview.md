# System architecture

Current11 December [infrastructure bridge](../operations/prayaan-infra-cutover.md): canonical ledger/runtime/worker names use Prayaan; legacy role/view/locks/Vault entries remain for rolling compatibility. Storage copy is verified, but writer cutover and old-resource retirement await the coordinated13 December hosted release.

## Runtime topology

```text
Vendor web ───────┐
Fleet owner web ──┤
Admin web ────────┼── HTTPS + Better Auth session ──> Express API
Driver app ───────┘                                      │
                                                        ├── PostgreSQL + RLS
                                                        ├── private object storage
                                                        ├── realtime authorization
                                                        ├── SMTP / OTP delivery
                                                        ├── routing and market data
                                                        └── worker / scheduled jobs
```

The web clients use credentialed browser requests. The native driver client
retains the signed Better Auth cookie in its platform session layer. The API is
the only public boundary to business data; clients never connect directly with
database owner or storage service-role credentials.

## Application architecture

| Unit        | Framework                               | Routing                          | State and data                                       |
| ----------- | --------------------------------------- | -------------------------------- | ---------------------------------------------------- |
| Vendor web  | Next.js 16, React 19, Tailwind 4        | App Router under `src/app`       | TanStack Query, Zod, local and API adapters          |
| Fleet owner | Next.js 16, React 19, Tailwind 4        | App Router under `src/app`       | TanStack Query, Zustand, service/repository boundary |
| Admin web   | Next.js 16, React 19, Tailwind 4        | App Router under `src/app`       | Staff-only API, bounded local state                  |
| Driver      | Expo 58, React Native 0.88, Expo Router | File routes under `app`          | TanStack Query, Zustand, session adapter             |
| API         | Express 5, TypeScript                   | Route modules under `src/routes` | `pg`, Better Auth, domain helpers, workers           |

## API request path

1. Express establishes request ID, security headers, CORS, and JSON handling.
2. Better Auth verifies the session for protected routes.
3. The API resolves business membership, capability, driver binding, or a
   separate active platform staff role for `/platform` endpoints.
4. Request-path database work uses the restricted `prayaan_api` role.
5. The actor ID is set transaction-locally so PostgreSQL RLS enforces the same
   tenant and participant boundaries as the route.
6. Domain state changes and outbox events commit atomically.
7. Workers lease and process outbox/integration work with bounded retries.

## Data ownership

- `better_auth` schema: user identity, sessions, verification, and auth support.
- `app` schema: marketplace, fleet, execution, media, notifications, and audit state.
- `prayaan_meta` schema: ordered migration checksum ledger.
- Private object storage: listing media and fleet/driver evidence accessed only
  through short-lived signed URLs.

For detailed rules, see [data and persistence](../database/README.md), the
[endpoint reference](../api/endpoint-reference.md), and the
[frontend integration contract](../api/frontend-integration.md).
