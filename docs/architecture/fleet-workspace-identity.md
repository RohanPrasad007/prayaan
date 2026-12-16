# Fleet workspace identity

Workstream: [verified Fleet workspace](https://trello.com/c/vSCcvvBa). This client slice is implemented with [local verification and independent acceptance steps](../testing/fleet-workspace-identity-2026-12-11.md); the separate [scoped sign-in/logout companion](https://trello.com/c/9dKcwqzi) is not completed by it.

The authority is `GET /api/v1/app-context/fleet` for the authenticated person. A Fleet business UUID, kind, role label, membership-array order or stored preference is not sufficient. The resolver checks active membership, active business and FLEET_OPERATOR capability on the API. The client validates the returned app, actor, state, required capability and coherent context/choice shape.

OTP completion and restoration load the real person and Fleet projection before accepting client identity. One eligible context is READY; multiple contexts require an explicit one-time authorized choice; ACCESS_DENIED is access guidance, not onboarding; only ONBOARDING_REQUIRED opens registration. A failed request is retryable and cannot manufacture a business or reuse private content.

The Header reads only the resolved context and displays **Fleet · business name**. It never initializes from `businesses[0]` or an asynchronous owner-name fallback. The same context drives repository business IDs. Preferences are actor-scoped hints that the API must validate again; old unscoped IDs are never authority. New onboarding waits for session/context readback rather than appending a fabricated business to local authentication state.

Cold resolution and actual account/workspace/access boundaries hide old private UI, clear Query state and retire late responses. Ordinary focus revalidation preserves mounted content and drafts until an actual boundary or failed check is established; unchanged authorization does not restart the app. Session/identity request generations prevent an older mismatched person read from clearing a newer account. Repository business reads reject a workspace change before returning results. The browser coalesces focus/visible-tab identity revalidation without entering cold initialization. Network errors and malformed projections have explicit retry guidance.

The subsequent [scoped-session companion](fleet-scoped-sessions.md) migrates Fleet to `/api/auth/fleet`, scoped cookies and X-VT-App, with transport/logout cleanup and local/connected checks. Actual simultaneous portal/native acceptance remains separate. The [shared identity/session contract](app-identity-context.md) remains the rollout authority. No database/env/dependency change is required for either Fleet client slice.

## Dashboard presentation and scoped recovery

The [Dashboard contract and verification](../testing/ux/fleet-dashboard/verification.md)
keeps actor/business keys for the overview and each bounded trip read. Cached
sections never transfer across business/account boundaries; late scope mismatches
reject. Partial operational failure stays local, while entitlement/context gates
remain authoritative. Locale and focus do not restart reads or writes. This adds
no independent identity cache or permission.

### Fleet Vehicles list/detail — 14 December 2026

Fleet Vehicles validates current business after roster reads and rejects explicitly foreign returned rows. Detail requires authoritative server state and is keyed to business/session generation/route; late reads cannot cross that boundary. Explicit access denial hides cached rows. Private preview reads check session/business again, never persist signed URLs and revoke local files on close/unmount.
[Implementation contract, local evidence and independent QA](../testing/ux/fleet-vehicles/verification.md).
