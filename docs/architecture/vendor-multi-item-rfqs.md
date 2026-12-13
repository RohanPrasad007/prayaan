# Vendor multi-item RFQs and quotations

Implementation: [Vendor RFQ card](https://trello.com/c/9fsVsqP8).
Verification and independent acceptance: [12 December evidence](../testing/vendor-multi-rfq-2026-12-12.md).

## Request and quotation identity

The existing API supports 1–50 RFQ items. Vendor list/detail now preserve every
item ID, title, variety/specification, quantity, original unit and optional
listing link. Multi-item cards open with mouse or keyboard. Their summary shows
an item count, never a sum of incompatible quantities such as kilograms/litres.
The existing creation dialog still authors one item; this card completes detail,
quotation and comparison for the API's multi-item requests.

Detail and quotation retain the existing read-only mandi reference for each
item's own listing/unit or explicit canonical selection. A benchmark never
replaces the supplier's entered price or mixes package/mass units.

The supplier quotes every requested item exactly once. The adapter rereads the
current request before POST, checks completeness, uniqueness, current quantities,
validity and buyer/self-bid state, and uses actual RFQ item IDs. The API remains
authoritative for membership, seller capability, deadlines, targeted listing
ownership and transactional persistence. Missing/duplicated/foreign or excessive
quantities never become a partial payload. The existing single-item path remains.

## Exact amounts and comparison

Prices accept positive rupees with at most two decimal places; quantities accept
positive values with at most four decimal places, bounded by the requested amount.
Each price becomes integer paise. Each line rounds half-up to paise using the
same four-place quantity scale as API `lineTotalMinor`; the total sums rounded
lines with BigInt. Display formatting keeps large integer amounts exact.

Readback retains line prices, quantities, line totals and full quotation total.
It rejects incomplete identities or inconsistent supplied totals. Comparison
shows each line in its own unit and marks any underfilled line as partial.
Only complete quantities with unexpired, submitted quotations qualify for
lowest-comparable highlighting. The Buyer alone may award; expired quotations
are blocked, with expiry checked again at click time. Freight and payment remain
separate from commercial quotation totals.

## Submission and recovery

The multi-item form uses RHF/Zod and a user/business/RFQ-scoped Query mutation.
Seller capability is required, and the Buyer cannot bid on its own request.
Duplicate clicks are blocked. Success requires a server-returned bid ID; no
mock success or automatic POST retry is used. Relevant RFQ detail/list reads
invalidate only after confirmed submission. Actor/business/request changes reset
draft state and suppress old completions/callbacks.

An unchanged uncertain attempt retains its in-memory idempotency key and exact
valid-until timestamp for deliberate retry within that session. A reload clears
that in-memory recovery state: inspect the server's quotation list before
starting another submission. This is not a durable offline queue. Typed pickup
text still requires the saved, confirmed gate/version before it is included.

## Award and booking boundaries

Buyer comparison preserves the selected bid ID and refreshes the award status.
Generic free-text RFQs remain quotation/award records. Order conversion is
available only when every requested line is linked to a listing; existing
awarded-order reuse, saved destination, receiver and current-price consent still
apply. The UI does not create listing links, aggregate mixed units or silently
replace accepted commercial prices.

No API/schema/environment/dependency change is required. Controlled client
tests do not establish real hosted acceptance or a successful business transaction.
