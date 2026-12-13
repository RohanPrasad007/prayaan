# Fleet owner API contract map

This page maps fleet client responsibilities to the shared VT contract. It is
not a second endpoint specification. Current route paths, methods, request
bodies, response shapes, and permissions are defined by the
[OpenAPI document](../../api/openapi.yaml),
[endpoint reference](../../api/endpoint-reference.md), and API route source.

## Authentication and tenancy

The fleet browser uses Better Auth email OTP and a credentialed session
cookie. It does **not** authenticate with a fleet JWT bearer token or phone
OTP. The Next `/api/*` proxy keeps the browser on the same origin. The API
checks active fleet business membership and capability before resource work;
PostgreSQL RLS adds tenant enforcement. The client must not infer authority
from a selected workspace or a hidden button.

## Domains used by the portal

| Client area            | API ownership                                                                                |
| ---------------------- | -------------------------------------------------------------------------------------------- |
| Login and workspace    | Better Auth email/session routes; `/api/v1/me` and business membership                       |
| Vehicles and documents | Fleet vehicle routes, private upload intents, upload completion, and authorized review       |
| Drivers                | Roster, activation, pending Admin verification, duty/eligibility                             |
| Requests and dispatch  | Transport requests, trip planning, route, assignment, acknowledgement, reassignment, pooling |
| Account                | Subscription, demo payment records, notifications and read state                             |

The adapters in `apps/fleet-owner/src/api/repositories` map server rows to
`src/models`; `src/services` applies client validation and operation
feedback. After mutation, use the confirmed server response and refresh the
affected scoped query. Do not fall back to local seed data in API mode.

## Wire rules

Successful business routes normally return `{ "data": ... }`. Errors use
`{ "error": { "code": "...", "message": "..." } }`; route-specific
field details are documented in the generated contract. Server IDs, status,
versions, monetary paise, and time values are authoritative. Retryable
mutations use a stable `Idempotency-Key` with the same body on replay.

For current adapter behavior and open browser checks, see
[API integration](api-integration.md) and [project status](../../status.md).
