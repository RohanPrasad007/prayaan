# Fleet owner connected QA cases

These cases exercise the current fleet portal against the single VT release
target. Use a dedicated synthetic fleet account and controlled records;
capture the app revision and request IDs. The
[endpoint reference](../../api/endpoint-reference.md) and
[OpenAPI contract](../../api/openapi.yaml) define exact payloads.

| Case                 | Action and assertion                                                                                                                                            |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Email session        | Request a real email OTP, verify it, refresh the page, expire or sign out, and confirm private routes close                                                     |
| Workspace isolation  | Switch an authorized business; verify lists and query caches are scoped; an unrelated business receives 403                                                     |
| Vehicle and document | Create a vehicle, select real file bytes, complete private upload, read its pending review state, and verify only an authorized reviewer can change it          |
| Driver               | Register and activate a synthetic driver, check duty and eligibility, and verify ineligible assignment is rejected                                              |
| Request              | Read an offered request, reject with a 3–500 character reason or accept; confirm state from a fresh API read                                                    |
| Dispatch             | Plan a compatible vehicle and route, assign a driver, acknowledge, then reassign with an explicit pair and reason; verify the former assignment remains history |
| Subscription         | Exercise demo checkout and billing; confirm a result page appears only for a recorded transaction reference and that no real payment is claimed                 |
| Failure              | Force network, authorization, conflict, and duplicate-submit errors; verify no local success or optimistic state survives a rejected server write               |

The local Vitest suite covers many domain rules, and the checked-in Playwright
suite covers unauthenticated API-mode guards, controlled responses, accessibility and a sign-in visual baseline; the old seeded create journey has been removed. Neither proves the table
above on a current hosted client revision. Record completion in the
[release rehearsal](../../operations/release-rehearsal.md); see
[project status](../../status.md) for open gates.

## Current two-order demonstration

Use [the end-to-end procedure](../../testing/pooling-account-to-delivery.md) for initial dispatch and later on-route claiming. Fleet reviews automatic road/capacity/deadline results and physical fit; buyer accepts VT pricing. Treat manual carrier bidding and a new assignment as separate legacy/ordinary use cases, not prerequisites to add cargo to the travelling truck.
