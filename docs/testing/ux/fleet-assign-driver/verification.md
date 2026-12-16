# Fleet Assign Driver — card 414

Branch `rohan/414-fleet-assign-driver`, based on current `origin/main`, independent of the Driver redesign stack.

The long assignment page now follows four numbered, linked review sections: Driver, Schedule, Booked stops & fit, Confirm. The form stays mounted, so navigation/disclosure does not reset selected Driver, saved schedule, stop plan or holds. Ineligible Drivers remain available in a disclosure with actual Driver/current-assignment recovery links when those IDs exist. Physical-fit review now sits with booked stop order and capacity review. Final confirmation repeats the exact entered/saved window and keeps existing route/version, hold, readiness, eligibility, explicit schedule-save and idempotent dispatch gates. Early assignment warning remains distinct from pickup authorization.

## Verification

- PASS: full Fleet suite, 108 files / 712 tests. Final focused dispatch suite: 17 tests; Fleet typecheck and lint.
- PASS: integration assertions for four navigation targets, physical review inside the booked-stop section, collapsed/expanded ineligible reasons and exact Driver/assignment links. Existing schedule validation/restoration, optional pooling, required-read retry and safe dispatch contract coverage remain passing.
- Browser read attempted at localhost:3001; it reached FLEET_SESSION_UNAVAILABLE and hid private workspace content. No live dispatch was attempted.
- NOT RUN: authenticated desktop/mobile before/after screenshots, keyboard/screen-reader and fluent Hindi/Kannada acceptance; production build (the user's dev server shares .next). No 100% or 10/10 certification.

## Manual acceptance

1. Open an accepted request with a selected vehicle. Use each numbered link; verify Driver choice and schedule remain unchanged.
2. Expand ineligible Drivers. Review reasons; Driver and current-assignment links must target the actual records. Unavailable Drivers cannot be selected.
3. Reopen an unfinished plan. Verify the original saved start/end remain. Editing a saved schedule still requires the existing explicit save/audit flow; no automatic replacement window.
4. Review the actual booked pickup/drop order and cargo fit together. Reorder stops and confirm current route/version/hold checks still apply.
5. Confirm once. Simulate road-save failure, refresh and retry: recovery must use the same existing trip, without duplicate dispatch. Saved selections survive ordinary recoverable errors under the existing flow.
6. Check the awaiting-Seller warning: early assignment is allowed where server policy allows it, but readiness/PIN/loading checks are not bypassed.
