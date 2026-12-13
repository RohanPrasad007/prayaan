# ADR 0008: zero-budget operational integrations

**Status:** Accepted (2026-12-03)

## Context

VT is a small team with no integration budget or registered business entity.
Some simulated workflows exist because an official provider integration is
unavailable under those constraints. Large B2B transaction amounts make a
per-transaction gateway commission unacceptable to the team.

## Decision

- Driver emergency help provides native dialer shortcuts for 112 and 1033.
  The driver separately records a server-confirmed `DRIVER_SOS` notification
  for active fleet members. The app does not claim a call was placed, a person
  read the notification, or emergency services were dispatched. A fleet
  member must monitor the VT inbox; the page refreshes while open. No paid
  SMS, voice, or emergency dispatch integration is assumed.
- Seller pickup confirmation requires an active member of the actual seller
  business to declare cargo ready and issue the short-lived pickup code.
  Buyer stand-in access is removed from the API and database insert policy.
  Historical `DEMO_BUYER_CONFIRMED` records remain identifiable as history.
- Direct-bank payment recording and party-issued e-way/document records now
  have approved first-release policies in [ADR 0009](0009-direct-bank-payment-record.md)
  and [ADR 0010](0010-official-document-and-eway-path.md). Their API and client implementations now have dedicated handoffs: [direct bank](../api/direct-bank-payment-handoff.md), [party e-way](../api/party-eway-handoff.md), and [manual review](../api/manual-document-review-handoff.md). Real bank and official-bill acceptance remain unavailable. Subscription billing and official
  provider integrations remain unresolved. Do not turn a payer claim into
  settlement or a supplied document into official verification. Keep current
  simulated paths clearly labelled until the replacement workflows pass.

## Next decision for the team

Implement and test the approved direct-bank and party-issued document paths.
Separately decide whether VT offers free pilot access without subscription
billing. Check provider eligibility and business-registration requirements
before committing to any official verification integration.

## Consequences

The two operational changes can work without a paid provider. Fleet alerts
depend on the recipient opening VT; they are not a guaranteed delivery or
on-call service. Seller pickup needs an actual seller account. The remaining
simulated commerce and compliance paths cannot be described as production
integrations or silently converted to real states until replacements pass.

## Alternatives

A payment gateway and paid messaging provider were deferred because of the
team's cost constraint. A buyer acting for a seller was removed because it
cannot establish that the seller confirmed the handoff.

## References

- [India Emergency Response Support System (112)](https://www.mha.gov.in/emergency-response-support-system-erss)
- [NHAI highway helpline 1033 FAQ](https://nhai.gov.in/nhai/sites/default/files/mix_file/HO-FAQ.pdf)
