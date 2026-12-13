# Fleet freight price display

The approved pilot uses Buyer-accepted VT-calculated prices. `/quotes` is the
published tariff explanation and job-list handoff, not a required carrier bid
form. The old PLACED-only invitation form described by the original
[Fleet card](https://trello.com/c/ivPmCIBw) was superseded by this pilot before
the current work; restoring it for CONFIRMED orders would reintroduce an obsolete
booking prerequisite. Legacy carrier-quote APIs and accepted history remain
separate; the [Vendor picker/counter-offer proposal is retired](../decisions/0017-retire-vendor-freight-bidding-proposal.md).

Transport request detail consumes the API's current freight projection:
ACCEPTED, INDICATIVE, STALE or UNAVAILABLE. It shows an agreed amount separately
from reference-only pricing, labels stale/missing amounts unavailable, explains
Buyer approval/repricing, and links directly to `/quotes` for the published
pricing rule. Accepted freight is not payment or bank settlement.

The mapper retains decimal string paise and formats with BigInt division,
including nonzero paise and Indian grouping. Unsafe numeric JSON, fractions,
negative and invalid values never become money. Current top-level amount/status
take precedence over retained nested or preformatted values. STALE/UNAVAILABLE
suppress old nested totals. A disagreeing or numerically unsafe detailed legacy
breakdown is not manufactured to fit the current total; exact top-level display
still works. Valid itemized records remain available below the summary.

No quoting, acceptance, payment, dispatch, routing-provider or database write is
added by this read/display change. [API projection](transport-request-freight.md)
and backend authorization remain authoritative. See
[dated verification](../testing/fleet-freight-display-2026-12-11.md) for local
checks and separate Rohan signed-in/mobile/hosted acceptance.
