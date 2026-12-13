# Trade Chat Realtime

The vendor Trade Chat subscribes to a private `offer:<uuid>` Supabase Realtime
topic. The API issues a five minute JWT only after its normal session and
offer-party checks. A `changed` broadcast carries an event kind, not message
text; the browser refetches the offer from the API. The API remains the source
of truth.

## Configuration

Use only Supabase `vt-staging` (`aqziacloliklfqxvtzjj`) in the `tester`
organization for VT. The API needs `SUPABASE_URL`, server-only
`SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_PUBLISHABLE_KEY`, and the project's
`SUPABASE_JWT_SECRET` (at least 32 characters) outside tests. Put the same
values in the `vt-api` Vercel Preview scope and any Production scope used for
this single VT target. Never put the JWT secret or service role key in a web
app's environment.

The current JWT secret is the **legacy** key that Supabase still accepts to
verify tokens. If that key is revoked, replace the custom-JWT signing method
and verify private subscriptions before retiring it. A publishable key alone
cannot sign the API's user tokens.

## Message path

1. `POST /api/v1/offers/:id/messages` commits the message and an
   `OFFER_MESSAGE_SENT` outbox event in one transaction.
2. After commit, the API sends a best effort `changed` broadcast immediately.
   This keeps the browser responsive between scheduled worker ticks.
3. The worker processes the durable outbox for account notifications and a
   second invalidation broadcast. Duplicate `changed` frames are harmless:
   consumers refetch; they do not append a second message.
4. While subscribed, the browser also reconciles every 30 seconds. If the
   grant or socket fails, it falls back to 3.5 second polling.

Supabase Cron currently calls the protected API worker tick every two minutes.
Do not enable QStash as a second scheduler. `npm run integrations:check
--workspace=@vt/api` reports credentials and scheduler configuration,
not live delivery.

## Verification

From the monorepo root, start `npm run dev:api`. For the browser check, start
`npm run dev:vendor` with `NEXT_PUBLIC_VT_API_BASE_URL` set to
`http://localhost:4000`. Then run:

```sh
node scripts/check-realtime-live.mjs --browser
```

The check uses three existing `@example.test` sessions and an existing
synthetic active offer. It temporarily adds buyer and seller memberships,
posts one uniquely marked message, verifies participant grants, an outsider
denial, two private subscriptions, live broadcast delivery, two browser tabs,
the absence of rapid polling, and a prompt buyer refetch. It removes its
memberships, message, notification, and outbox row in `finally`. Run it only
against a target where those synthetic fixtures are disposable.

For a deploy, verify `/health` and `/ready` on the exact Vercel revision,
then repeat a signed-in two-party chat journey on the protected Preview URL.
Check a 200 token response, successful private channel join, no 3.5 second
polling, and a newly sent message appearing in the other account. A green
configuration check alone is insufficient.
