# Fleet owner model mapping

The connected client maps VT API responses to the fleet models used by its
views. The implementation is in `apps/fleet-owner/src/api/repositories` and
`src/models`. The [shared adapter guide](../../api/model-adapters.md)
explains conversion rules. API wire shapes belong in the generated
[OpenAPI contract](../../api/openapi.yaml); database columns belong in the
[migration-backed schema catalogue](../../database/schema-catalogue.md).

| Resource                       | Connected adapter                                                | Client use                             |
| ------------------------------ | ---------------------------------------------------------------- | -------------------------------------- |
| Owner business and profile     | `apiOwner.repository.ts`                                         | Active workspace, identity, onboarding |
| Requests                       | `apiTransportRequest.repository.ts`                              | Acceptance and rejection               |
| Vehicles and drivers           | `apiVehicle.repository.ts`, `apiDriver.repository.ts`            | Capacity, availability, KYC            |
| Assignments and trips          | `apiAssignment.repository.ts`, `apiTrip.repository.ts`           | Dispatch, reassignment, execution      |
| Documents                      | `apiDocument.repository.ts`                                      | Upload and verification state          |
| Notifications and subscription | `apiNotification.repository.ts`, `apiSubscription.repository.ts` | Inbox and demo billing                 |

The `src/repositories/repositoryRegistry.ts` boundary delegates to connected
adapters. Test fixtures and example prices are illustrative. Never treat a client display model or a
client-selected business ID as database authority. For an individual field,
check the adapter, its tests, and the current OpenAPI schema together.
