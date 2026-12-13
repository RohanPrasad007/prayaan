# VT tooling roadmap

**Current execution (10 December 2026):** Lakshay implements all app and API slices; Rohan tests matching builds. Original owner tables below are historical planning assignments. Installation and merged slices do not establish hosted/device acceptance; use [current status](../status.md) and the separate QA cards.

This is the agreed tooling backlog for the VT monorepo. Installing a package is not the same as migrating a feature to it. Each migration should remove the corresponding custom code, keep the existing user journey working, and update its tests.

Follow the [tooling implementation plan](tooling-implementation-plan.md) for order, ownership, migration steps, and acceptance checks.

## Installed shared UI foundation

`packages/ui` contains the complete component set offered by the shadcn CLI's `add --all` command as of 1 December 2026. Its 61 components live in `packages/ui/src/components/`; the existing Button and Separator were preserved. The generated `use-mobile` hook lives in `packages/ui/src/hooks/`. Both Next.js apps already import the shared CSS. Future UI work should import components through `@vt/ui/components/*` and use one shared implementation when both apps need the same component.

Sonner is included in that component set and mounted in both web apps. Fleet's
notification read action now uses it for transient feedback, while navigation
errors remain beside the notification list.

## Agreed additions

| Area                    | Tool or integration                                                                | Intended VT use                                                                                                                                                                |
| ----------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Local quality           | Husky, lint-staged, Prettier, Tailwind Prettier plugin                             | Format changed files before commits without reformatting the repository in one pass.                                                                                           |
| Code hygiene            | Knip, unified ESLint, Gitleaks CLI                                                 | Find unused code, align lint rules, and catch committed secrets.                                                                                                               |
| Task orchestration      | Turborepo                                                                          | Run and cache workspace build, test, lint, and typecheck tasks.                                                                                                                |
| Shared UI               | shadcn monorepo package, Storybook, Sonner                                         | Reuse web components, review them in isolation, and standardize transient notifications.                                                                                       |
| Web forms               | React Hook Form and Zod in fleet owner                                             | Replace manual form state and validation incrementally.                                                                                                                        |
| Web environment         | T3 Env for the two Next.js apps                                                    | Validate required environment variables at the application boundary.                                                                                                           |
| Web authentication      | Better Auth React client in fleet owner and vendor web                             | Use the existing backend's client session and sign-in methods instead of maintaining duplicate session plumbing. Keep VT business membership and capability rules in app code. |
| Vendor server state     | TanStack Query, already declared by vendor web                                     | Move API-backed reads and mutations to shared query keys and invalidation instead of repeated page-level loading and retry state.                                              |
| API                     | Pino and pino-http, Zod based OpenAPI generation                                   | Structured logs and a contract generated from validated route schemas.                                                                                                         |
| API and UI mocks        | MSW                                                                                | Mock the network in tests and development instead of duplicating app service behavior.                                                                                         |
| Driver tests            | jest-expo, React Native Testing Library, Maestro CLI                               | Component and Android journey testing.                                                                                                                                         |
| Vendor tests            | Vitest and React Testing Library                                                   | Add component and behavior tests to vendor web.                                                                                                                                |
| Browser tests           | Playwright in a separate `tests/e2e/web` workspace, axe, selected visual snapshots | Exercise web journeys, accessibility, and important visual states.                                                                                                             |
| Observability           | Extend Sentry, PostHog, selective Supabase Realtime                                | Observe errors and product journeys, and update only the live screens that need it.                                                                                            |
| Performance             | Next.js bundle analyzer                                                            | Inspect large web bundles during optimization work.                                                                                                                            |
| Development diagnostics | TanStack Query Devtools                                                            | Inspect fleet query cache and mutations during development.                                                                                                                    |
| Local client state      | Zustand persist, selectively                                                       | Replace hand-written browser persistence for genuine client preferences, starting with vendor workspace selection. Business records stay on the API.                           |
| Test and demo data      | Faker                                                                              | Generate varied, deterministic non-sensitive records for tests and demos; retain curated logistics edge-case fixtures.                                                         |
| Display formatting      | Shared `Intl` helpers                                                              | Use one Indian rupee, quantity, date, and time presentation policy across the two web apps without adding another dependency.                                                  |

The implementation order and completion gates are in the linked plan. The database outbox worker and mobile authentication transport need separate behavior and security designs before any replacement.
