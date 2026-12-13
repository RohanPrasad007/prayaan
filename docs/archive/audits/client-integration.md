# Client integration audit

> Historical record — current status: [VT status](../../status.md). Results, owners, paths and configuration below describe the recorded revision/date. Recheck current source and the release guide before executing old commands.

Read-only inspection of the configured `riddhi/main` Git remote at commit
`c1bb8bb` on 2 November 2026. These client files are **not** in this backend
checkout, and no client code was changed here. The backend API tests do not
prove that a browser or physical phone completed a journey.

| Client                                | Observed state                                                                                                                                                                                                                                                                                                      | Required integration work                                                                                                                                                                                                                                            |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vendor e-commerce (`apps/vendor-web`) | Next.js API client sends credentials and uses email OTP. The backend now supports `GET /api/v1/offers?businessId=...` and offer chat; clients still need to remove local thread fallbacks and surface API errors. RFQ listing calls `GET /api/v1/rfqs` and bid rejection calls a route not present in this backend. | Read offers through `/offers?businessId=...` or `/offers/mine?businessId=...`, render current versions and `items[]`, and send `{"responseType":"ACCEPT"}` directly when the user accepts. Use documented RFQ routes. Keep transactional state server-authoritative. |
| Fleet dashboard (`apps/fleet-owner`)  | Next.js App Router app with a real email OTP repository and credentials-included HTTP client. `apiConfig.ts` defaults to API mode outside tests. Its integration tests mock `fetch`, so passing them does not prove deployed API, CORS, or session-cookie behavior.                                                 | Set `NEXT_PUBLIC_DATA_MODE=api` and `NEXT_PUBLIC_VT_API_BASE_URL` for the integration build; run the fleet journey in a browser against that build, including reapproval notifications and rejection.                                                                |
| Driver mobile app (`deriver-app`)     | The remote branch contains only `.gitkeep`; `rc-fleet` is the same. No installable app or test harness is available.                                                                                                                                                                                                | Add the actual app repository/checkout, then implement the device offline queue, location permissions/batching, session binding, and real Android/iOS tests.                                                                                                         |

The vendor and fleet source trees are in a separate Git remote and use their
own release process. The three-client email journey remains a release gate
until these client changes and a real driver app are available. Use
`FRONTEND_ENDPOINT_REFERENCE.md` for current endpoint payloads and
`docs/release-rehearsal.md` for the test sequence.
