# Fleet demo and connected-mode limits

The fleet app uses connected API repositories for application journeys.
The former browser seed repository has been removed; isolated tests use mocks.
Do not describe a test fixture as server-confirmed, and do not turn an API
failure into a local success.

| Feature                    | Current boundary                                                                                                                                                         |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Identity                   | Application sign-in uses Better Auth email OTP and an API session; isolated tests use fixtures                                                                           |
| Fleet documents            | Upload requires selected file bytes. Connected mode uses private Storage intents and authorized status reads; independent document/entity decisions belong only to Admin |
| Subscription and payment   | ₹899 checkout is a demo transaction; no bank or UPI payment or tax invoice is issued                                                                                     |
| Driver/vehicle compliance  | Independent Admin document review plus explicit entity approval; no Fleet/Driver self-approval, statutory RC/KYC or issuer verification                                  |
| Dispatch and routing       | The pilot uses provider road geometry and automatic deadline/capacity checks; legacy route/demo data is illustrative. Physical fit and truck safety are not certified    |
| Notifications and realtime | Connected paths require authorization and server confirmation; test fixtures are isolated                                                                                |
| Data persistence           | Connected business records live in the VT database; local records belong to isolated tests                                                                               |

The [fleet overview](overview.md) names the user routes; the
[API integration guide](api-integration.md) explains the adapter boundary.
The [project status](../../status.md) lists connected journeys still awaiting
a current-revision pass.

Vehicle detail requires a deliberate **Demo approve** action for each pending
RC, fitness, insurance, and PUC document. The connected **Run demo review**
action stays disabled until all four have been reviewed. It does not approve
documents in bulk or run AI, OCR, or a VAHAN lookup. A rejected review leaves
the current vehicle state unchanged; there is no automatic compliance countdown.
