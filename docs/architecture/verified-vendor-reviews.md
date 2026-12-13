# Verified Vendor transaction reviews

Implementation: https://trello.com/c/WBLEn0Wg. The approved [review policy](../decisions/0012-verified-business-reviews.md) remains unchanged: one review per completed consignment and directed pair of participating businesses, immediate publication, owner edits for 14 days while published, and audited platform hide/republish. It is subjective transaction feedback, never a guarantee, measured commercial reliability or automatic eligibility decision.

## Placement and scope

Order detail renders a review panel for the selected Buyer business or its matching Seller consignment, using that consignment's own delivered state rather than the aggregate order status. The API still decides eligibility and owner authority; incomplete/cancelled cargo has no form. It supplies actual participating counterpart businesses, including a delivered-trip Fleet participant, with no self choice. Changing viewer, reviewer business or consignment remounts the form and its private query scope.

Published Buyer/Seller summaries appear on order detail, the Seller listing detail and selected-business Profile. Profile Query keys include viewer, subject business and offset; counts/decimal means come from the full server envelope. Zero history shows no stars or inferred positive mean. One to four reviews is a limited sample. Transport/access errors are errors, not empty history. Pagination fetches actual published records; hidden records do not contribute. No Vendor admin moderation control is exposed.

## Authoritative owner record and edits

The additive eligibility projection returns only the requesting owner business's `existingReview` or null, plus `canEdit`. This recovers an actual hidden/pending review without leaking it through public profiles or showing another reviewer's private record. The existing owner check, participating-business/RLS boundaries and private no-store response remain in force. No schema migration is needed. A client paired with the older already-reviewed flag alone blocks duplicate submission until it has the matching API projection.

React Hook Form/Zod require explicit integer overall, communication and timeliness scores 1–5; no default positive score is filled. Comments are optional and limited to 2,000 characters. A new review POST is server-deduplicated. An edit PATCH sends the original loaded version and complete scores/comment. A background version change blocks editing until explicit authoritative reload; it cannot silently rebase an old draft. Hidden, actual pending and expired-window records are readonly. Private revision history shows server status/version/reasons only after an authorized request; denial remains an error. A successful response is required before showing publication, and a duplicate/error reloads the existing record without claiming another review.

## Verification and release

[Dated evidence](../testing/vendor-reviews-2026-12-11.md) separates controlled UI/MSW checks from the canonical real HTTP/Postgres runtime-RLS workflow. That fixture now includes a genuine Seller order-item relationship, needed for order visibility under RLS; it creates only synthetic test users/cargo/admin identity and cleans all rows. No production member is granted a role. Its controlled delivered status does not prove a real Driver journey.

Deploy the matching API/Vendor artifact before claiming hidden-review/edit recovery. Rating schema migration 121 is already available on canonical VT and no new DDL is introduced here. Canonical packing schema is now applied under the [reviewed rollout](../operations/migration-rollout-2026-12-11.md); this does not establish independent browser acceptance. Vercel verification is deferred to 13 December and Rohan's independent signed-in browser evidence remains pending.
