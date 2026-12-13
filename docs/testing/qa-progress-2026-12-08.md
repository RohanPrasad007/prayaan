# Connected QA progress — 8 December 2026

> Historical record — current status: [VT status](../status.md). Results, owners, paths and configuration below describe the recorded revision/date. Recheck current source and the release guide before executing old commands.

## Observed local browser evidence

A disposable synthetic inbox was created using [Mail.tm](https://docs.mail.tm/), following user authorization. No inbox password, token, OTP, cookie or full email is included here. The temporary inbox credentials remain outside the repository for continuation; the synthetic account/workspace has not been deleted.

Fleet at localhost:3001 sent an actual sign-in request to localhost:4000. The send endpoint returned 200, a real recipient message arrived, and entering its code through the Fleet UI returned 200 from sign-in and reached onboarding. A synthetic workspace named `VT QA Disposable 20261208` was created with 201. Its ID is `d8c14f1a-0959-4c76-8738-a493820eb442`; use that exact ID for any authorized cleanup. No real customer account or financial payment was used.

The local API stopped responding during initial subscription reads. The UI disabled payment and exposed Retry. After restarting the local API, Retry restored the workspace and locked entitlement. One simulated subscription POST returned 201. Billing showed one confirmed demo transaction (`SW-PAY-8122`), active entitlement and validity through 7 January 2027. The result URL initially showed **Result not verified** despite that persisted record.

## Billing defect and fix

`GET /subscriptions/current` returns an entitlement projection without an ID. The client maps that projection to `sub-active`; comparing a transaction's real subscription UUID against that placeholder always fails. The result page now also reads the authorized subscription records and matches the transaction subscription ID and active Fleet business. Confirmation still requires current active entitlement and an active matching record. A failed identity/history read or wrong Fleet cannot establish confirmation.

Reopening the same result URL after the fix displayed **Demo Transaction Confirmed**, the same reference and validity, without another payment. This is local browser acceptance, not hosted acceptance. The short legacy display reference remains existing behavior; it is not a bank reference or tax invoice.

## Outstanding acceptance

| Task                                                         | Observed                                                                                                       | Still required                                                                                                                           |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| [Real OTP and hosted sign-in](https://trello.com/c/VrfsaK0U) | Real recipient receipt and local Fleet sign-in                                                                 | Matching hosted Vendor/Fleet security challenge, Vendor sign-in, separate action-confirmation email/action                               |
| [Umra billing recovery](https://trello.com/c/HH2IKCNK)       | Local simulated purchase, one billing record, active entitlement, failed read/retry, corrected result reopened | Deliberately lost committed response and ambiguous retry; exact hosted revision acceptance                                               |
| [Android incident photo](https://trello.com/c/nKugtJnS)      | Emulator available; installed package reports version 1.0.0/code 1                                             | Exact APK source/build provenance, synthetic enrolled Driver/assigned trip, real private Storage upload/retry/linkage/denial and cleanup |
| [Android offline recovery](https://trello.com/c/Cct8m4pB)    | Emulator available                                                                                             | Same-build SQLite restart/replay, lost-response readback, cross-account isolation and one persisted server result                        |
| [Umra vehicle documents](https://trello.com/c/9j2i9kmZ)      | Synthetic Fleet account now available                                                                          | Synthetic vehicle/driver, actual private file upload and per-document review/failure/expiry acceptance                                   |

The staging API `/health` and `/ready` returned HTTP 402 (`DEPLOYMENT_DISABLED`) during this run. The local API reached both health and database-backed readiness 200, but uses the configured shared remote database/Storage target. The destructive incident HTTP fixture explicitly permits loopback PostgreSQL only; it was not pointed at that shared target. No OTP challenge, enrollment or document-review gate was bypassed. No Android trip journey is claimed, and these cards are not complete.

The remaining address, pooling, app-session and qualified-request implementation cards retain their backend dependencies. Earlier PRs #396 and #397 are separate client work, not acceptance evidence for these journeys.
