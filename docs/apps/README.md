# Applications

## Internal operations dashboard

Next.js staff-only client at `apps/admin-web`. It shows operations health,
internal case triage, exact-reference lookup, audit events and owner-controlled
staff access. See the [admin overview](admin-web/overview.md).

## Vendor web

Next.js buyer/seller portal at `apps/vendor-web`. It covers catalogue browsing,
cart and checkout, listings, RFQs, negotiations, orders, fulfilment, issues,
notifications, subscriptions, onboarding, and profile management.

- [Overview and commands](vendor-web/overview.md)
- [API integration](vendor-web/api-integration.md)
- [Client data model](vendor-web/data-model.md)

## Fleet owner

Next.js fleet operations portal at `apps/fleet-owner`. It covers vehicle and
driver management, documents, transport requests, assignment and reassignment,
pooling, notifications, subscriptions, and fleet states.

- [Overview](fleet-owner/overview.md)
- [Architecture](fleet-owner/architecture.md)
- [Local development and demo reset](fleet-owner/local-development.md)
- [API integration](fleet-owner/api-integration.md)
- [API use cases](fleet-owner/api-use-cases.md)
- [Model mapping](fleet-owner/model-mapping.md)
- [Testing](fleet-owner/testing.md)

## Driver

Expo/React Native application at `apps/driver`. It covers driver activation,
permissions, KYC, assignments, active-trip workflows, location, evidence,
incidents, delivery, synchronization, and alerts.

- [Development reference](driver/development-reference.md)
- [API integration](driver/api-integration.md)
- [Integration agreement](driver/integration-agreement.md)
- [Backend requirements](driver/backend-requirements.md)
- [Client data model](driver/data-model.md)
- [Historical changelog](driver/changelog.md)

For server behavior shared by all clients, use the [API documentation](../api/overview.md).

## Cross-client source of truth

Use [current pooled freight](../domain/pooled-freight.md) and the
[account-to-delivery test](../testing/pooling-account-to-delivery.md) to connect
these four clients. App handbooks do not independently redefine pricing,
receipt order, correction authority or the current release evidence.
