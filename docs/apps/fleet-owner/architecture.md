# Fleet owner architecture

The fleet portal is the Next.js App Router application in `apps/fleet-owner`.
Read the [app overview](overview.md) for routes and commands and the
[system architecture](../../architecture/README.md) for the cross-app topology.

## Boundaries

| Code                               | Responsibility                                                  |
| ---------------------------------- | --------------------------------------------------------------- |
| `src/app`                          | Next layouts, pages, route handlers, and colocated client views |
| `src/components` and `src/layouts` | Reusable application UI and portal shell                        |
| `src/api/client`                   | HTTP requests, errors, and session-aware API client             |
| `src/api/repositories`             | Connected VT API resources and response mapping                 |
| `src/repositories`                 | API-backed repository interfaces and registry                   |
| `src/services`                     | UI-facing workflow rules and validation                         |
| `src/data`                         | Remaining client data helpers; no browser demo database         |
| `src/models`                       | Client domain types                                             |
| `src/hooks` and `src/stores`       | Selected TanStack Query reads and small Zustand UI state        |
| `src/tests`                        | Unit, component, and connected-boundary tests                   |

The `src/app/api` route proxies browser API calls to the configured VT API.
The API is the authority for authenticated business data, permissions, and
persistence. There is no local repository fallback after a failed request. See the
[service boundary](service-layer.md), [API integration](api-integration.md),
and [model adapters](../../api/model-adapters.md).

## UI and framework

`page.tsx` defines a Next route and often renders a colocated `view.tsx`.
The shared shadcn controls live in `packages/ui`; fleet-specific styling is
in `src/assets/index.css` using Tailwind CSS 4. There is no JavaScript
Tailwind config. Forms use React Hook Form and Zod on migrated paths. The
[shared UI guide](../../design/shared-ui.md) and [forms guide](../../development/fleet-forms.md)
cover the current conventions.

## Canonical operating and route data

`features/locations` owns the operating-base editor, ordered dispatch stop editor, provider-only geometry and request/trip road panels. `/service-areas` uses actor/business-scoped Query caches and owner-only versioned writes. The API resolves saved-base versions; the client never fabricates route distance or assignment state. See the [full data/recovery workflow](../../architecture/fleet-operating-corridors.md).

## Security and deployment

Better Auth owns the browser session. The API resolves business membership and
enforces tenant and resource permissions; a selected business ID from a client
is not authorization. Keep secrets outside `NEXT_PUBLIC_*`. The
[environment guide](../../getting-started/environment.md) and
[status page](../../status.md) list the current release target and open
connected-journey gates.
