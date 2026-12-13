# Vendor packing management — 11 December 2026

**Subsequent disposition — 11 December:** Lakshay explicitly approved closure of the implemented cards; the original implementation was moved to Done. Independent Rohan QA remains open unless separately evidenced. This does not change the recorded test results or establish hosted/device acceptance. See [current status](../status.md).

Implementation: https://trello.com/c/oMyssQYK. Base `1c5b8b4868b9f478f769b568012febeb3a6bd4fe` (PR #477). See [packing contract](../architecture/packing-capacity.md) and [listing handoff](../api/listing-packing-handoff.md).

## Delivered behavior

- Listings' packing editor now creates, revises and archives reusable profiles through the existing API. A revision pins `expectedVersion`, preserves actual mm/g values and optional stack height, and appends a new immutable version. Sale unit and business remain fixed. Stale errors retain entered measurements; a newer background version disables the old draft until explicit reopen.
- Revising a library profile does not silently relink a listing or replace any booked snapshot. Superseded on 12 December: valid existing pinned versions may remain; the seller explicitly chooses Use version N for this listing and saves listing packing to adopt a correction. Archive has an explicit confirmation describing new-booking impact; it preserves historical booked versions and leaves unavailable listing links visible for deliberate repair.
- Inline profile reset supplies explicit form values, preventing React Hook Form's native ancestor-form reset from clearing unsaved listing/stock fields. Profile operations still use button actions without nested forms or accidental parent submission.
- Profile business/unit replacement remounts drafts. In-flight profile, listing and consignment completions cannot update the replacement workspace or invoke its refresh callback. Mutations have synchronous duplicate guards; malformed/mismatched profile, lot and consignment replies cannot produce a success message.
- Seller order packing reads the saved, pinned consignment declaration through a scoped Query, validates identity/version and shows saved package count, conservative kg upper bound, external m³, per-item sale quantity/unit and partial-pack notice. A failed/mismatched read has retry. The summary remains planning: actual packed measurements, staging, pickup scale evidence and physical truck fit stay separate.

Current superseding [packing correction evidence](packing-version-correction-2026-12-12.md) covers earlier load validation, physical review and version adoption. The following test totals are the dated 11 December checkpoint.

## Verification

The full Vendor suite passes460 tests across79files; the packing subset passes18 cases after adding the final late-listing completion regression. Tests cover exact linked quantities and versions, missing/archived/wrong-unit options, explicit-unit profile create/revise, fixed scope and preserved max-stack value, stale edit/readback, explicit archive, no silent relink, retained parent form fields, duplicate save, late workspace replies and pinned saved-plan retry/measurement wording.

The two real HTTP/PostgreSQL/runtime-RLS packing fixtures pass against canonical `vt-staging`, `tester`, `akshaytester5280@gmail.com`, project `aqziacloliklfqxvtzjj`, schema through174. They cover profile versions/isolation/archive and listing-linked exact consignment plans. No new migration, environment variable, dependency or production API behavior is introduced. Vendor typecheck, lint and production build pass.

Production-build Chromium passes profile revision, unsaved stock preservation, explicit current-version relinking and confirmed archive with exactly PUT/PATCH/DELETE writes. At390px the dialog has no horizontal overflow and its axe scan has no serious/critical violations. Replies are controlled fixtures; this does not certify actual login or hosted behavior. The test exposed zero-size profile controls with the shared FieldGroup's unused size containment inside the dialog. The local packing groups now use normal containment and wrapping action rows; the same visible-control journey passes after the fix. Other FieldGroup contexts were not certified by this test. Related upstream reference: [Chromium containment issue379030050](https://issues.chromium.org/issues/379030050).

## Rohan acceptance

1. Use matching merged API/Vendor and current canonical database. Sign in as an actual Seller, use another business/account for isolation, and prepare a controlled confirmed order before pickup/staging.
2. Create a named physical profile with explicit sale units/pack, dimensions, gross weight and optional safe stack limit. Attach it to a matching-unit listing and choose one default. Confirm no parent listing/stock form submits or resets during profile work.
3. Revise only one measurement. Verify the expected version, preserved stack limit and new version. Existing listing link and booked order snapshot must retain their old version. Explicitly choose Use version N for this listing, then save listing packing; only future bookings adopt it.
4. Open two editors; advance the profile/listing elsewhere. The stale editor must retain the draft/error and block silent rebasing. Switch business while a save is pending; no old completion may refresh or overwrite the new workspace.
5. Cancel archive once, then confirm archive on a disposable controlled profile. Old snapshots remain readable; new selections/bookings reject it. Repair affected listing defaults deliberately. No invented dimensions or automatic acceptance.
6. On Orders, read the saved plan and distinguish its conservative weight/volume from final packed measurements. Choose only linked matching-unit options, save full exact quantities once, and verify the new consignment/packing revisions. Missing legacy declarations, locked/assigned/ready cargo, wrong Seller and stale writes must explain their blockers.
7. Test read/response failure and retry, including an unknown mutation outcome using authoritative refresh. Record actual API/client revisions, redacted IDs and PASS/FAIL/NOT RUN. Real login/media/hosted/full delivery are independent acceptance, with Vercel testing deferred to13December2026. Original remains In Progress/uncompleted until Lakshay explicitly approves Done.
