# Corrected delivery quantity and current proof — 13 December 2026

## Cause

The reported delivery saved an unload correction from 100 to 1,000. Server item quantities now match at 1,000 loaded and delivered. Two signed proofs exist: one before correction/resubmission, and the newer proof selected by `DELIVERY_SUBMITTED`. The Driver repository used the first matching locally cached signature for PIN verification. It sent stale proof rather than the server-submitted proof. The API correctly rejected `DELIVERY_PROOF_MISMATCH` before comparing the PIN; failed-PIN attempts stayed zero. A later Buyer request to generate another code separately hit the one-minute issuance cooldown.

## Change

Verification reads fresh trip facts in the same Driver session and resolves the exact selected consignment's submitted proof. Cache order, upload order and the latest unsubmitted upload cannot choose the proof. Ordinary delivery submission events are accepted only for an unambiguous single consignment. Pooled events must name the exact consignment/drop; latest preparation is selected deterministically by timestamp and event ID. Missing, foreign or ambiguous facts fail before sending the PIN. No new upload or quantity entry is required just because local proof cache is missing after reopening. Response validation still checks exact trip, cargo, proof and completed receipt.

The pooled API projection now orders history newest first and selects only the submitted preparation event, matching verification's server rule. It retains earlier events and evidence as history. Quantity corrections, PIN validation, expiry, attempts, permissions and backend evidence checks remain intact. No migration, dependency or API schema change.

## Validation

- Driver suite passes (424 tests / 62 suites), including 100 → 1,000 delivery correction followed by verification, old/corrected/unsubmitted cached proofs, reopening with empty cache, wrong Buyer/cargo, ambiguous links, malformed latest history, equal timestamps, server read failure and Driver session change.
- Focused API suites: 37 tests pass, including pooled current proof projection.
- Driver typecheck/lint and tracked-source API typecheck pass. Full API typecheck has a pre-existing error in the unrelated untracked `auto-consignment-packing.ts`; it was not changed.
- Read-only check of the reported delivery, under the actual Driver database scope, confirms the new resolver chooses its server-submitted proof.
- No live Buyer PIN was consumed, receipt finalized, quantity changed or proof rewritten by this work. No authenticated native walkthrough was performed.

## Manual acceptance

1. Reload the Driver app with this branch, then reopen this delivery's PIN screen. Keep the saved 1,000 quantity and proof.
2. Generate a fresh Buyer delivery PIN if the old one has expired; enter it in the Driver app.
3. Confirm delivery completes using the submitted proof without requesting another upload or quantity record.
4. Repeat a test delivery with 100 entered first, correct to 1,000 with an audit reason, submit and verify. Reopen before verification and repeat with an extra unsubmitted photo. Only submitted proof may be sent.
5. In a two-Buyer route, verify one receipt cannot consume another Buyer's code/proof. Invalid or expired codes must still fail.

PIN-generation cooldown UX is a separate issue; this fix addresses the original phone-side proof mismatch.
