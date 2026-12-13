# Business authorization inside transactions

Implementation: [connection-reuse card](https://trello.com/c/jA6H17LF).
The [13 December audit](../operations/project-review-2026-12-13.md) reproduced
runtime pool starvation when a transaction held one connection and its business
authorization requested another from the same bounded pool.

## Calling convention

`requireBusiness(actor, businessId, capability?, ownerOnly = false, queryContext = pool)`
uses the existing runtime pool for ordinary nontransaction calls. A caller inside
`transaction(async (client) => ...)` must pass that actor-scoped `client` as the
fifth argument. Do not pass the owner/auth pool or open a second connection.

```typescript
await transaction(async (client) => {
  await requireBusiness(actor, businessId, 'SELLER', true, client);
  // Read and write through this same client.
});
```

The runtime transaction sets app.actor_user_id locally before executing the
callback. The authorization SQL and parameters retain active membership, active
business, capability, owner-only and app/business-kind predicates. A denied check
still raises 403 FORBIDDEN / Business access denied; query failures propagate.
The helper never retries authorization outside the supplied transaction.

This is explicit connection reuse, not a cached authorization decision, owner
privilege escalation or a new ambient transaction. Transaction BEGIN/COMMIT/
ROLLBACK and client release remain in db.ts. A failed authorization causes the
existing transaction wrapper to roll back preceding writes. Existing isolation
level and row-level security remain in effect.

## Audited callers

Nineteen transaction-bound calls now pass their existing client:

| Route module           | Calls | Operations                                              |
| ---------------------- | ----- | ------------------------------------------------------- |
| consignment-packing.ts | 2     | Seller packing-plan visibility and locked cargo recheck |
| consignments.ts        | 1     | Pickup/delivery contact correction                      |
| direct-bank.ts         | 1     | Reporting-business dispute withdrawal                   |
| offers.ts              | 6     | Proposal, counter/decision and conversion paths         |
| packing-profiles.ts    | 1     | Versioned profile update                                |
| rfqs.ts                | 7     | Publish and bid/negotiation decisions                   |
| split-delivery.ts      | 1     | Fleet split reconciliation                              |

Nontransaction calls retain their previous default query path. The call-site
review also checked local helpers for indirect transaction calls to
requireBusiness. Future helpers that perform authorization while a caller holds
a runtime transaction must receive and use that client as well.

No endpoint payload, client adapter, environment variable, dependency, migration,
pool-size or deployment-setting change is needed. The hosted runtime remains
four connections and the local runtime eight; enlarging the pool would merely
move the starvation threshold.

See [verification and QA](../testing/transaction-business-authorization-2026-12-13.md).
