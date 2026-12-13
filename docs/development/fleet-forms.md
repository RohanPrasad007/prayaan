# Fleet owner forms

Assign Driver uses an unchecked physical-fit/road-access confirmation plus an
optional1000-character note. Effective schedule values remain visible while
editing is collapsed; invalid ordering still blocks submission. Consent resets
when the vehicle/cargo gate identity changes. [Full dispatch contract](../architecture/dispatch-review-confirmation.md).

Vehicle registration now preserves `409 VEHICLE_REGISTRATION_EXISTS` through HTTP, repository and operation feedback as an explicit registrationNumber field error. Banner/inline copy is privacy-safe, the invalid input receives focus and an associated description, and correcting the plate clears its old error before resubmission. Unrelated conflicts/network/server failures retain their classification; unknown causes get refresh/retry/support guidance. Existing captured-user/business, entitlement and duplicate-submit guards remain. See [verification](../testing/fleet-duplicate-registration-2026-12-11.md). A local fleet lookup supplements the authoritative global API constraint and never exposes another fleet.

The add vehicle form is the first React Hook Form and Zod migration in the fleet app. Its schema checks registration length, positive payload and volume, and positive whole-number package capacity before calling `vehicleService.safeRegisterVehicle`. The service still checks duplicate registrations and subscription eligibility; its field errors map back to the form. The API independently validates the submitted values in `apps/api/src/routes/fleet.ts`.

Shared shadcn `Field`, `FieldLabel`, and `FieldError` components provide accessible labels and error descriptions. `isSubmitting` disables the submit button while the service request is pending. The service preserves package capacity when building the record, so the same value reaches the API.

Run `npm run test -w apps/fleet-owner` for the vehicle acceptance tests and `npm run typecheck -w apps/fleet-owner` after changing the form. Before migrating another form, inspect its API contract and keep its server-side checks; client-side validation is for immediate feedback, not authorization.

The edit vehicle form also uses React Hook Form, Zod, and shared Field controls.
It resets from the loaded vehicle, validates positive payload and volume before
saving, maps service field errors back to inputs, and blocks duplicate submits.
The registration remains read-only. `safeUpdateVehicle` retains package capacity
when updating weight or volume, and the acceptance test checks that value.
Existing API body type and category strings are kept as selectable current
values, so changing capacity does not require reclassifying a vehicle.
Other high-change forms remain follow-up migrations in workstream 8.

The sign-in email form now uses React Hook Form and a Zod schema in
`apps/fleet-owner/src/app/(auth)/login/view.tsx`. It trims the email and keeps
the existing required/invalid messages before requesting an OTP. Service
failures remain attached to the email field, while an in-flight guard blocks a
second request if the form is submitted twice before React updates the button.
The OTP dispatch service and redirect handling are unchanged. The sign-in tests
cover validation, trimmed dispatch, service failure, and duplicate submission.

The OTP verification screen keeps its specialized six-slot input, focus, paste,
resend timer, and success dialog. A synchronous guard now prevents a second
verify or resend request before the loading state renders, and blocks either
action while the other is in flight. Its regression tests submit or click twice
in the same React event turn and assert one service call.
