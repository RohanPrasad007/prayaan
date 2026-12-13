# Order dispute analytics

The API records two low-volume PostHog milestones from the durable outbox:

| Outbox kind                | PostHog event                 | When recorded                                                 |
| -------------------------- | ----------------------------- | ------------------------------------------------------------- |
| `ORDER_DISPUTE_REPORTED`   | `vt_order_dispute_reported`   | A consignment dispute and its outbox event commit together.   |
| `ORDER_DISPUTE_REPLY_SENT` | `vt_order_dispute_reply_sent` | A buyer or seller reply and its outbox event commit together. |

These kinds do not create inbox notifications or payment effects. The worker
processes them even when PostHog is disabled; an absent project key makes the
analytics send a no-op. The worker hashes the reporting or replying business ID
for `distinctId` and the dispute ID for `aggregate_hash`. It sends no
complaint text, message, order, location, money, raw business ID, or user ID.
The worker does not broadcast these events over Supabase Realtime.

Use `POSTHOG_PROJECT_KEY` and `POSTHOG_HOST` only in the API environment. To
check the event mapping and redaction locally, run
`npm exec -w apps/api vitest run src/analytics.test.ts`. Check the worker
outbox backlog before attributing missing events to the PostHog provider.
