# ADR 0019: Successful Buyer PIN verification is final receipt

Status: approved by the project decision recorded on [the delivery card](https://trello.com/c/35AxuAPE), 13 December 2026.

Sharing the exact delivery PIN expresses the Buyer's receipt decision. Successful verification by the assigned Driver atomically completes that delivery; PIN issuance/display alone never does. Remove the following carrier email OTP, receipt checkbox and confirmation button. Every Buyer/consignment or split gate retains its own scoped proof and PIN. Order/trip/resource closure waits for all required obligations; payment remains separate.

This supersedes the separate post-PIN Buyer email/sign-off requirement in PR #530, the earlier pooling/split flow and older verification records. Seller/self-dispatch keeps its existing explicit Buyer proof/email-confirmation path. Login/unrelated sensitive-action OTPs remain. Historical verified-pending and disputed records are excluded from automatic completion and require reviewed, audited reconciliation. Arrival/GPS and account/PIN attribution investigations are not decided here.

See [architecture and operations](../architecture/delivery-pin-final-receipt.md) and [evidence/rollout/independent QA](../testing/delivery-pin-final-receipt-2026-12-13.md).
