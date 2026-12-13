# Milestone email and e-POD acceptance — 10 December 2026

> Historical record — current status: [VT status](../status.md). Results, owners, paths and configuration below describe the recorded revision/date. Recheck current source and the release guide before executing old commands.

## Scope and environment

The guarded database target was VT tester `aqziacloliklfqxvtzjj`. The live
mailbox was the configured Gmail sender account, with separate `+vt0` buyer and
`+vt1` seller aliases. All order, consignment and document references were
synthetic. No customer mailbox or production order was used.

## Observed results

| Check                                                                        | Result                                                                                                                                                                                                                                        |
| ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Buyer-confirmed delivery queues a proof-generation event per consignment     | Passed in `active-pooling-http-db.test.ts` with two pooled consignments.                                                                                                                                                                      |
| Independent proof generation, immutable version and authenticated PDF access | Passed in `document-packet-db.test.ts`. The worker created version 1; replay created no duplicate event; changed sign-off created version 2. An unrelated seller received 404 for the other seller's PDF.                                     |
| Buyer and affected seller fan-out; duplicate event processing                | Passed with two recipients for one e-POD event, no second row on repeated enqueue, and no row for the unrelated seller.                                                                                                                       |
| Partial delivery, timeout and restart-style retry                            | Passed. Buyer accepted once; seller simulated `ETIMEDOUT` and later accepted on a separate invocation. Buyer was not resent.                                                                                                                  |
| Actual VT e-POD template delivery                                            | Passed with `VT_LIVE_MAIL_ACCEPTANCE=1`: the worker submitted two separate recipient jobs through configured Gmail SMTP; IMAP found both messages in the test inbox by subject and recipient alias.                                           |
| Asynchronous permanent bounce                                                | A controlled message to `example.invalid` was SMTP-accepted. The sending inbox received a failure DSN containing the original VT Message-ID and enhanced status `5.1.2`. Migration 163 and the reconciliation command now accept that status. |
| Hosted worker and user journey                                               | Unverified. Vercel reports the VT account blocked, so no matching hosted API deployment or continuous worker run could be tested.                                                                                                             |

The live test requires the guarded VT database, configured SMTP credentials and
Gmail IMAP access. It is opt-in; the normal test run never sends mail:

```powershell
cd apps/api
node ../../scripts/check-db-target.mjs
$env:VT_LIVE_MAIL_ACCEPTANCE='1'
npx vitest run src/document-packet-db.test.ts --maxWorkers=1 --no-file-parallelism
Remove-Item Env:VT_LIVE_MAIL_ACCEPTANCE
```

The database fixture cleans up its synthetic rows. One combined test run hit a
transient database connection timeout; its remaining synthetic rows were
identified by test IDs and recent timestamps, removed, and a readback confirmed
zero recent test businesses and consignments. Both focused database tests then
passed individually. Do not infer stable hosted operation from this local run.

## Remaining release evidence

Run the same buyer and seller journey against a matching hosted API and worker.
Verify signed-in links, worker interruption/restart, pending and dead-letter
alerts, real user access isolation, and an authentic provider DSN reconciled
against an accepted database delivery. SMTP acceptance and one Gmail inbox do
not prove delivery to external buyer or seller providers.
