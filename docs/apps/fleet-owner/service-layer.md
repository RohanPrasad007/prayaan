# Fleet owner service and repository boundary

`ApiError.fromResponse` is the shared JSON error normalizer. Recognized domain codes (including VEHICLE_REGISTRATION_EXISTS), backendCode, requestId and string-only fieldErrors survive `executeSafeOperation`/`operationFailure`; repository validation retains its field map. Classification of typed API errors precedes legacy message matching, so a sign-in/network/server failure is not reclassified because its text contains "required" or "already". The vehicle form also uses this helper for unexpected/preflight failures. No failure feedback promises that a timed-out remote mutation was rolled back.

Fleet pages in `apps/fleet-owner/src/app` call domain services under
`src/services`. Services validate user input, coordinate operations, and
return feedback. Repositories under `src/repositories` delegate to connected
adapters in `src/api/repositories`. Tests mock those boundaries; application
runtime uses the API. The app uses
TanStack Query for selected server
reads and scoped invalidation; Zustand handles small client state.

| Layer               | Responsibility                                                                               |
| ------------------- | -------------------------------------------------------------------------------------------- |
| Route and view      | Render loading, empty, error, permission and success states; collect validated input         |
| Service             | Apply client-side business preconditions and convert operation errors into user feedback     |
| Repository          | Map domain operations to API; tests replace boundaries with fixtures                         |
| API client          | Send credentialed requests, idempotency keys and errors through the same-origin proxy        |
| VT API and database | Authorize fleet membership, execute authoritative transitions, persist state and enforce RLS |

Connected services cannot promise atomicity from a sequence of separate
client-side updates. The API response and a fresh read decide final state.
After a failed request, do not persist a parallel browser record or navigate
to a success page. Form field errors stay beside their controls; short
success notices may use the shared Sonner toaster. See
[API integration](api-integration.md), [forms](../../development/fleet-forms.md),
and the [tooling plan](../../development/tooling-implementation-plan.md).
