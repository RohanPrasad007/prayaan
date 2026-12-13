# Information architecture and route map

## Vendor web

| Area            | Routes                                                    |
| --------------- | --------------------------------------------------------- |
| Entry/auth      | `/`, `/login`, `/onboarding`                              |
| Role dashboards | `/dashboard`, `/dashboard/buyer`, `/dashboard/seller`     |
| Supply          | `/catalogue`, `/catalogue/[id]`, `/listings`              |
| Purchase        | `/cart`, `/checkout`, `/orders`, `/orders/[id]`           |
| Fulfilment      | `/orders/[id]/fulfilment`, `/issues`, `/issues/[id]`      |
| Negotiation     | `/rfqs/[id]`, `/negotiations`                             |
| Account         | `/notifications`, `/subscription`, `/profile`, `/support` |

## Fleet owner web

| Area        | Routes                                                                                         |
| ----------- | ---------------------------------------------------------------------------------------------- |
| Entry/auth  | `/`, `/login`, `/verify-otp`, `/onboarding`                                                    |
| Portal      | `/dashboard`, `/states`, `/notifications`, `/profile`                                          |
| Vehicles    | `/vehicles`, `/vehicles/add`, `/vehicles/availability`, `/vehicles/[id]`, edit/upload children |
| Drivers     | `/drivers`, `/drivers/[id]`                                                                    |
| Demand      | `/transport-requests`, request detail, vehicle selection, driver assignment                    |
| Execution   | `/assignments`, `/assignments/[id]`, reassignment, pooling                                     |
| Entitlement | `/subscription`, billing, checkout, result, locked                                             |

## Driver app

| Area           | Routes/screens                                                                               |
| -------------- | -------------------------------------------------------------------------------------------- |
| Entry/auth     | root redirect and `(auth)/sign-in`                                                           |
| Main tabs      | home, shipments, alerts, profile                                                             |
| Setup          | permissions, KYC, sync status                                                                |
| Trip           | checklist, pickup, quantity, evidence, navigation, active, e-way demo, delivery OTP, summary |
| Support/safety | help, SOS, incident report/detail                                                            |
| History        | history list/detail                                                                          |

## Internal Admin web

The staff client in `apps/admin-web` has `/login`, `/dashboard`, `/cases`, `/lookup` and `/audit` routes. A same-origin `/api` proxy forwards authenticated requests. The API checks the fixed platform roster on every request; ordinary business membership never grants access. See the [Admin guide](../apps/admin-web/overview.md) for role and acceptance limits.

## Navigation principles

- Route groups are structural and should not leak into user-facing URLs.
- Deep links must restore the required auth/business/assignment context or route
  to a safe recovery screen.
- Protected portals use one shared shell per application, not duplicated page shells.
- Critical actions remain near the canonical detail view; dashboards summarize
  but do not become an alternate source of truth.
- Mobile trip flow prioritizes the current required action while preserving a
  visible route to help, sync status, and incident reporting.
- Unknown IDs, unauthorized state, and stale links use explicit not-found/access
  experiences rather than blank screens.
