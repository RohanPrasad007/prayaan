# Seller pickup PIN survives ordinary cargo refresh

Branch: `rohan/fix-pickup-pin-refresh`, base main.

The Seller pickup panel was keyed by the cargo revision and held the one-time issuance response in that same component. Automatic order readback returning a new revision destroyed the panel and its secret. The server retained the active hashed challenge, so the replacement panel showed active-PIN timing but could not display the digits.

The regression was reproduced before this change: advance the same consignment revision in the post-issuance order readback; the PIN disappears. Slow readiness readback alone did not reproduce it. A read-only inspection confirmed issuance for the reported consignment, but the exact revision transition during that live click was not captured. This PR fixes the reproduced state-loss path rather than claiming a complete live trace.

## Change

- Keep the PIN only in component memory scoped to user, business, order and consignment.
- Keep the existing version-keyed child for forms, drafts and pending writes. A new cargo revision still resets those, rather than silently rebasing old measurements.
- Stamp non-secret readiness reads with a request sequence. Reads begun before issuance cannot retire its new challenge. Digits remain hidden until current matching ACTIVE readiness and order reads are confirmed.
- Clear memory on expiry, fresh revoked/expired/verified state, replacement challenge/trip, or scope/permission loss. No secret enters React Query, browser storage, logs or status GETs. Full reload/navigation still intentionally drops the one-time value.
- Preserve server expiry, cooldown, generation authorization, idempotency and Driver verification; no backend or schema changes, no automatic PIN issuance.

## Verification

- Before fix: newly added integration regression fails because digits disappear on version readback.
- PASS: affected Order Details/fulfilment suites, 52 tests, covering version readback, older cached readiness delivery, fresh revocation/expiry/verification, replacement challenge/trip, account/business switches, local expiry, no additional POST, cache secrecy, versioned draft reset and existing lost-response/reload/cooldown guards.
- PASS: full Vendor suite, 122 files / 930 tests; Vendor typecheck and lint. Commit localization guards run before push.
- NOT RUN: live authenticated browser generation or Driver verification, production build against shared dev .next, physical devices. No real PIN generated/reissued by this task and no live record edited.

## Manual acceptance on updated build

1. Open a ready assigned Seller consignment. Explicitly generate/reissue once when allowed. A previously lost one-time value cannot be recovered from the stored hash; this change protects the next successful response.
2. Wait for automatic readiness/order readback, including a newer consignment revision. The same current PIN remains visible after confirmation. A regular refresh of prerequisites must not generate another PIN or restart its lifetime/cooldown.
3. While a read is pending or has failed, the UI must not authorize another write or show unconfirmed digits. An older pre-issuance read must not erase the private response; a fresh matching read restores its display.
4. Verify/replace/revoke/expire the challenge using isolated data. The previous PIN disappears and cannot resurrect after later refreshes. Trip/user/business/consignment changes must not reveal the previous secret.
5. Edit a measured-cargo draft, then refresh to a new cargo revision. The draft/confirmation still resets; existing expected-version and uncertain-write guards remain in force.
6. Full browser reload intentionally retains only server timing, not the private digits, and never automatically issues a replacement. Reissue explicitly after the existing cooldown if the previous value was lost.
