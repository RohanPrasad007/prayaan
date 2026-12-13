# ADR 0012: verified business reviews

**Status:** Accepted (7 December 2026)

## Context

Vendor and Fleet profiles need trust signals, but a free-form account review
could be posted by an unrelated party or mistaken for measured reliability.
The transaction itself must establish eligibility.

## Decision

One completed consignment permits one review from each participating business
to a different participating business. A delivered-trip fleet business counts
as a participant. The submitting actor must own the reviewer business. A
business cannot review itself or an unrelated account, and pending or cancelled
consignments are ineligible.

The review has integer 1–5 overall, communication and timeliness scores plus an
optional comment. It publishes immediately. The reviewing owner can edit it
for 14 days while published; every version is retained. A platform admin may
hide or republish with a recorded reason. Repeated identical submissions return
the existing review; changed submissions require the versioned edit route.

Public profile metrics include published-review count and means. Zero reviews
returns null means and `NO_RATINGS`; one to four reviews is a `LIMITED_SAMPLE`.
Unrated transactions do not receive an inferred positive score. Ratings are
subjective observations from completed transactions, not a guarantee of future
performance or an automatic commercial decision.

## Implementation boundary

The API owns eligibility, authorization, versioning, moderation and the public
profile contract. Vendor and Fleet screens consume the tested endpoints. A
business cannot inspect another business's revision history, although both
parties to a review can see its revisions. The immutable history records scores,
comment, state, actor and reason for each change.

## Consequences and alternatives

Clients must show the sample count and limited-sample state beside averages.
The API stores an extra revision row for each edit or moderation action. Holding
every review for prior manual approval would delay useful feedback for the small
team; public submission with admin moderation was chosen instead.
