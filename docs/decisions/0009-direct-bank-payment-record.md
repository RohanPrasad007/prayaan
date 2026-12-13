# ADR 0009: direct bank payments with an auditable VT record

Current delivery assignment: Lakshay implements the API and every client; Rohan tests matching builds. Named app owners below record the original decision assignment and do not require unavailable members to act. See [ownership](../team/ownership-and-review.md).

**Status:** Accepted for the first release (2026-12-07). Product approval covers the direct-bank, payee-confirmed model; the API state machine is implemented, while matching client acceptance and real bank evidence remain open. See the [current handoff](../api/direct-bank-payment-handoff.md).

## Context

VT's B2B amounts can be too large for a retail UPI flow, and the team cannot
afford a payment-aggregator fee. VT must not receive, hold, or settle the
buyer's money. The parties should complete as much of the workflow in VT as
possible, and VT should record the commercial event automatically where it has
first-party evidence. A typed UTR alone does not prove settlement.

## First-release workflow

1. Freeze an order or freight invoice revision: payer, payee legal name,
   beneficiary bank details, amount, currency, due date, and a unique VT
   payment reference. Changes create a new revision; both parties see the
   same instruction. Verify beneficiary details out of band before first use
   or any change. Never silently replace them.
2. Buyer initiates a **direct** NEFT or RTGS transfer from its own bank to the
   seller or carrier's bank. VT can show a copyable instruction and open a bank
   app where supported. The bank controls authorization and settlement; VT
   cannot keep the entire transfer inside its app without a bank arrangement.
3. VT creates `INSTRUCTED` automatically when the instruction is issued. The
   buyer may submit UTR, time, amount, and receipt, creating `PAYER_CLAIMED`.
   That status means only that the buyer reported a payment.
4. The beneficiary checks its bank statement and confirms the matching credit,
   creating `PAYEE_CONFIRMED` with confirmer, timestamp, credited amount, and
   reference. A mismatch enters `DISPUTED`; a reversal is a separate event.
   VT must not label either earlier state “paid” or release a payment-dependent
   step as if money were received.
5. Store immutable state changes, source, actor, order revision, and evidence
   references. Restrict payer and payee views to their transaction. Keep bank
   account data and receipts access-controlled and use retention limits.

The first release automatically records VT's own instruction and each
party's in-app actions. It **cannot automatically verify a bank credit** from
UTR or a screenshot. Automated settlement reconciliation requires a contracted
bank/payment-data integration that can identify inbound credits, the parties'
authorization, commercial terms, and legal review. Until that is available,
payee confirmation is the control point.

## Operating rules for the first release

- Goods payment goes directly from the buyer to the selling business named on
  that order revision. Freight payment goes directly from the agreed freight
  payer to the carrier business named on the accepted quote. VT never acts as
  beneficiary or holds funds. A multi-seller order has separate seller payment
  records; never infer that one transfer paid every seller.
- The payee's business owner publishes the beneficiary details. The payer must
  confirm them through a channel independent of the instruction display before
  the first transfer and after every change. A change voids the old instruction
  and requires a new version and payer acknowledgement. Do not automatically
  carry a payer claim or payee confirmation to the new version.
- `PAYER_CLAIMED` never satisfies a payment-dependent release. Only the payee's
  authenticated confirmation of matching bank credit can create
  `PAYEE_CONFIRMED`. If parties choose credit terms, record that agreement as a
  separate commercial authorization; never describe it as payment. Existing
  cargo readiness, freight acceptance, OTP and safety checks remain separate.
- Either party may report a mismatch or reversal. Freeze payment-dependent
  release while disputed. The payee and payer can add evidence; a platform
  admin coordinates the case but cannot invent bank settlement or unilaterally
  change the amount credited. A reversal appends an event and removes the
  current paid indication. Require a fresh payee confirmation after correction.
- A submitted UTR/receipt is a payer claim. The bank statement or an approved
  bank-data feed is the evidence for credit. Record provenance, actor, time,
  amount, beneficiary and source revision; restrict raw account details and
  receipts to the parties and authorized platform staff. Show transaction
  status in VT while the payer authorizes the transfer in its bank's surface.

## Release and ownership gates

- Lakshay: define the API state machine, idempotency and audit fields; prevent
  a payer from confirming its own credit. Shivendra: show the same explicit
  states in Vendor web. Rohan: test the connected order/trip handoff where a
  payment-dependent step is involved.
- Product/team: first-release operating rules above are approved. Implement
  and test the state machine, party confirmation, dispute/reversal handling,
  business scoping and client copy before enabling a real payment-dependent
  journey. Approval of this ADR alone does not enable live money flow.
- Legal/bank review: confirm the actual bank product and VT's role before
  claiming that a particular regulatory exemption applies.

## Consequences and alternatives

This avoids VT custody and a gateway charge but requires the user to authorize
payment in a bank-controlled surface and the payee to confirm receipt. A
gateway or virtual-account callback could reduce manual reconciliation later;
neither has been secured or priced. Manual UTR submission alone was rejected
because it cannot establish receipt. This proposal narrows the unresolved
payment-design item in [ADR 0008](0008-zero-budget-operational-integrations.md)
once accepted; subscription billing remains separate.

## References

- [RBI RTGS FAQ](https://www.rbi.org.in/scripts/FS_FAQs.aspx?Id=65)
- [RBI NEFT FAQ](https://rbi.org.in/scripts/FAQDisplay.aspx?Id=60)
- [RBI Payment Aggregators Directions, 2025](https://rbi.org.in/SCRIPTS/NotificationPreVersion.aspx?Histid=361&id=12896)
