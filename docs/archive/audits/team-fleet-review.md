# Fleet frontend review, 2026-11-01

> Historical record — current status: [VT status](../../status.md). Results, owners, paths and configuration below describe the recorded revision/date. Recheck current source and the release guide before executing old commands.

The supplied `BACKEND_FLEET_REQUIREMENTS.md` is a team request list. This
records the implemented routes and the schema values the frontend should use.
All routes below have the `/api/v1` prefix and require a Better Auth session.

| Review item | Implemented contract |
| --- | --- |
| Vehicle detail and edits | `GET/PATCH/DELETE /vehicles/:vehicleId`. Edits are fleet-owner scoped; registration and owner are immutable. DELETE archives the record and preserves trip history. |
| Vehicle availability | `PATCH /vehicles/:vehicleId/availability` accepts `AVAILABLE`, `UNAVAILABLE`, or `MAINTENANCE`. An active assignment blocks taking a vehicle out of service. `SUSPENDED` is used for archived vehicles. |
| Driver detail and edits | `GET/PATCH/DELETE /drivers/:driverId`. PATCH accepts name and E.164 phone. DELETE sets account status `DEACTIVATED`, clears the standing truck, and revokes active driver sessions; it cannot interrupt an active assignment. Duty remains separate from account status. Licence authenticity stays simulated. |
| Transport request | `GET /transport-requests/:requestId` for fleet or buyer participant; `POST /transport-requests/:requestId/reject` with a reason moves an `OPEN` request to `REJECTED`. The consignment stays `READY` for another carrier request. |
| Assignments | `GET /assignments?businessId=<UUID>` returns the fleet's latest 100 assignments with trip, driver, vehicle, and acknowledgement fields. |
| Subscriptions | `GET /subscriptions?businessId=<UUID>` returns current/latest demo subscription summary and driver counts. `GET /subscriptions/transactions?businessId=<UUID>` returns demo transaction rows. There is no live payment or invoice provider. |
| Notifications | `PATCH /notifications/:notificationId/read` is supported alongside POST. All notification reads and mutations are scoped to the authenticated recipient. |
| Metrics | `GET /fleet/metrics?businessId=<UUID>` returns counts and a fleet utilization percentage. |
| Query errors | Fleet list/metrics endpoints return `400 INVALID_BUSINESS_ID` for a missing or malformed `businessId`. |

Migration files `20261101003500` through `20261101003700` add archive and
rejection fields and expand vehicle/request status constraints. Apply them to
the API's target database before deploying these routes. The
[endpoint reference](../../api/endpoint-reference.md) is the frontend route
contract; `npx tsx apps/api/src/fleet-ops-verify.ts` runs a live development
database check of these flows.
