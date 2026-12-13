# Verified ratings: Vendor and Fleet handoff

**Backend revision:** `1f61942` (PRs [#335](https://github.com/LaKsHaY5280/vt/pull/335) and [#346](https://github.com/LaKsHaY5280/vt/pull/346), 7 December 2026). Migration 121 is applied to the guarded VT database. This is an implementation handoff for local client work; a matching hosted, signed-in Vendor/Fleet journey is still unverified.

The [accepted policy](../decisions/0012-verified-business-reviews.md) and [endpoint reference](endpoint-reference.md#verified-business-reviews) are authoritative. All paths below have the `/api/v1` prefix and require a VT session. The generated [OpenAPI](openapi.yaml) and [TypeScript types](../../packages/api-contract/src/generated.ts) carry the complete shapes.

## Client flow

The [Vendor implementation](https://trello.com/c/WBLEn0Wg) supplies completed-consignment rating/edit forms on order detail and published profile summaries on Seller catalogue detail, Buyer/Seller order detail and the selected business Profile page. All private eligibility/history and public profile Query keys include the viewer and relevant business; changing the reviewer business resets its unsaved form. See [client architecture](../architecture/verified-vendor-reviews.md) and [dated verification](../testing/vendor-reviews-2026-12-11.md).

Before rendering a form, `GET /consignments/:consignmentId/review-eligibility?reviewerBusinessId=...` is authoritative. Its targets now include `existingReview` (the requesting reviewer's own current record or null) and `canEdit` (published and within 14 days). This private owner-only projection retains an actual HIDDEN/PENDING record that cannot appear in the public profile. It never exposes another reviewer's private record. New Vendor clients require this matching additive API projection to recover an existing review; older APIs fail closed rather than allowing duplicate submission. No database migration or change to the immediate-publication policy is introduced.

1. Use the active buyer, seller or fleet business ID. Offer a rating only after the relevant consignment is `DELIVERED`; the API still decides eligibility. The reviewer must own its business and the subject must be a different participating business. A delivered-trip fleet business is a participant.
2. Submit `POST /reviews` with `consignmentId`, `reviewerBusinessId`, `subjectBusinessId`, integer `overall`, `communication` and `timeliness` scores from 1 to 5, and an optional comment of at most 2,000 characters. An example body is:

   ```json
   {
     "consignmentId": "<delivered-consignment-uuid>",
     "reviewerBusinessId": "<active-business-uuid>",
     "subjectBusinessId": "<counterparty-uuid>",
     "overall": 5,
     "communication": 4,
     "timeliness": 3,
     "comment": "Delivery as agreed"
   }
   ```

   The first successful response is `201` with `{ "data": { "id": "<review-uuid>", "status": "PUBLISHED", "version": 1, ... }, "replayed": false }`. Repeating the identical submission returns `200` with `replayed: true`. A changed duplicate returns `409 REVIEW_ALREADY_EXISTS`; use the edit route rather than creating another review.

3. Edit through `PATCH /reviews/:reviewId` with `expectedVersion` and the complete scores/comment. A stale version returns `409 REVIEW_VERSION_CONFLICT`; a hidden review or an edit after 14 days returns `409 REVIEW_EDIT_CLOSED`. Reload the authoritative review before presenting a retry.
4. Show `GET /businesses/:businessId/reviews?offset=0&limit=20` on the counterpart's active profile. The response includes published `data` and `metrics` with `sampleCount`, means as decimal strings or `null`, and `status` of `NO_RATINGS`, `LIMITED_SAMPLE` (1–4), or `OBSERVED`. Show the sample count and the notice; never turn missing ratings into a positive score. Hidden reviews disappear from public list and metrics.
5. `GET /reviews/:reviewId/revisions` is private to the reviewer/subject business members and platform admins. The route includes score, state, actor, reason and version history. Ordinary profile visitors must not see it.

Self-review returns `400 SELF_REVIEW`; pending or cancelled consignments return `409 REVIEW_NOT_ELIGIBLE`; an unrelated business cannot submit or inspect private history. Treat `403` as access denial and `404` as unavailable data, not as an empty rating state.

Platform admins alone may `PATCH /reviews/:reviewId/moderation` with `{ "expectedVersion": 2, "status": "HIDDEN", "reason": "Specific review reason" }`; `PUBLISHED` republishes. Every moderation increments the version and appends an immutable revision. Vendor and Fleet clients should display the resulting status but never expose an admin control to business users.

## Local test target and fixtures

Run `npm run dev:api` with the documented API environment and a migrated VT database. The connected fixture in [`apps/api/src/reviews-db.test.ts`](../../apps/api/src/reviews-db.test.ts) creates synthetic verified and unverified accounts, two businesses, a delivered and a non-delivered consignment, and a fixed-policy isolated Admin fixture. The suite refuses shared/non-loopback databases and uses only approved roster identities.
Use an isolated disposable database for tests that create privileged roster rows.
The [Admin audit](../operations/admin-audit-2026-12-11.md) found residual fixture
Admins on the shared target; migration 177 has since preserved and disabled
those extra grants. A passing fixture alone does not prove absence of residue. Run `node scripts/check-db-target.mjs` before any test against the guarded VT database, then:

```sh
npm exec --workspace=@vt/api -- vitest run src/reviews-db.test.ts --maxWorkers=1 --no-file-parallelism --testTimeout=60000
```

The fixture covers eligibility, actor isolation, duplicate/retry behavior, edits, admin hide/republish, version conflicts, revision history and public metric changes. Do not use its random fixture IDs in a manual client session. For UI work, create controlled synthetic delivered consignments with memberships for each role. Hosted acceptance requires a matching deployed API revision and signed-in Vendor/Fleet journeys; the local test does not establish that.
