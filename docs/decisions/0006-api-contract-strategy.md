# ADR 0006: verified contract with platform-local clients

**Status:** Accepted

## Context

Vendor, fleet, and driver use different runtime/session/offline constraints.
Sharing HTTP client runtime code risks web/native coupling, while hand-maintained
types can drift from the API.

## Decision

Maintain a deterministic OpenAPI inventory plus a human endpoint/permission
reference. Verify endpoint schemas incrementally before generating shared types.
Keep auth, cookies, retries, idempotency, offline queues, and transport adapters
inside each client platform.

## Consequences

Route changes update contract and affected adapters together. The implemented `packages/api-contract` shared
package contains verified type-only artifacts and must not import Express,
database, browser-only, or native-only runtime code.
