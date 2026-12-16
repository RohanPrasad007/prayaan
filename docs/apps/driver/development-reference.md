# Driver app development reference

[Android identity migration and rollback](../../operations/android-identity-migration.md) now defines the current package/EAS/storage/QR boundaries, safe old-outbox reconciliation and a read-only installed-version collector. Storage migration/logout races and credential-copy failure paths are covered by controlled tests. Independent installed-build, deep-link and FCM acceptance remains with Rohan; no physical-device cutover is claimed.

[Unified KYC review](../../architecture/unified-review-workspace.md) shows overall approval and remaining action, expandable current document outcomes and the final rejection reason. Required evidence is Aadhaar front and driving licence; Aadhaar back remains optional. Foreground/manual refresh coalesces and uses validated background session restoration without remounting the KYC screen. Cold/error/account boundaries remain blocking; trip and offline mutations are untouched. [Controlled tests and real-device QA](../../testing/unified-review-workspace-2026-12-11.md).

Active Trip now keeps execution under Permitted Operations/current pooled stop.
The former Corridor Screens card is removed. Compact e-way, incident and SOS
buttons remain directly below operations for single and pooled trips; see
[the action cleanup record](../../testing/driver-active-actions-2026-12-11.md).

The Pooled Route screen uses shared native six-box OTP inputs, level-2 Cards,
semantic timeline/receipt Badges and existing typography tokens. Input disability
preserves readiness/busy gates. See the
[verification and Android QA](../../testing/driver-pooled-ui-2026-12-11.md).

See [road rendering and current-stop navigation](road-navigation.md) for the
implemented geometry/GPS distinction, launch guards and independent Android QA.

The driver client is the Expo SDK 58 / React Native app in `apps/driver`.
Expo Router owns the route tree under `apps/driver/app`. Zustand manages
client state, TanStack Query supports selected server reads, and repository
interfaces separate connected API adapters from local drafts/outbox storage. The native
Android app is the release target; web export is a development aid.

See [native naming compatibility](../../architecture/app-branding.md) before switching installed packages.

## Routes and responsibilities

| Area           | Routes                                                                                                                |
| -------------- | --------------------------------------------------------------------------------------------------------------------- |
| Entry          | `/`, `/(auth)/sign-in`, `/(app)/permissions`, `/(app)/kyc`                                                            |
| Work queue     | `/(app)/(tabs)`, `/(app)/(tabs)/shipments`, `/(app)/shipments/[id]`, `/(app)/history`                                 |
| Trip execution | `/(app)/trip/active`, `pickup`, `checklist`, `quantity`, `evidence`, `delivery-otp`, `summary`, `pooled`, `documents` |
| Support        | `/(app)/(tabs)/alerts`, `/(app)/incident/report`, `/(app)/sync`, `/(app)/help`, `/(app)/sos`                          |

Use the route files for the full list and screen behavior. The
[API integration guide](api-integration.md) describes the connected boundary;
the [driver data model](data-model.md) describes local types.

## Data modes and honest limits

The VT API adapters own auth, driver, trip, shipment, evidence, incident,
notification, and SOS flows. The sync queue uses local SQLite storage and
replays supported trip, quantity, incident and location mutations to the API.
Help is server-backed and online-only; its local component retains retry state,
not proof of submission. Official e-way issuance remains unavailable; authorized
trip document packets are a separate supported read/cache flow. The API owns identity, assignment authorization, trip
transitions, and evidence acceptance.

The checked-in Maestro Android flow validates the native sign-in screen and
invalid-email message only. Earlier builds and exploratory journeys are
recorded in [device testing](../../operations/driver-device-testing.md).
A current-revision connected trip, evidence, delivery, and offline recovery
journey remains open. Physical-device camera, GPS, push, and background
behavior also remain unverified.

## Work locally

From the repository root:

```sh
npm ci
npm run dev:driver
npm run typecheck --workspace=@vt/driver
npm run test --workspace=@vt/driver
```

`npm run dev:driver` starts Metro on localhost and opens the installed Driver
development APK on a connected Android device or emulator. Install a matching
development APK first. For Expo Go, use
`npm run start --workspace=@vt/driver`.
When using the local API at `http://localhost:4000`, run `npm run dev:api`
in another terminal and `adb reverse tcp:4000 tcp:4000` to forward the Android
device's API requests to your computer. Repeat the forwarding after reconnecting
the device or restarting the emulator.

For native Android E2E testing (`npm run test:e2e:android`), the Android
E2E command requires a connected emulator, a matching installed development
build, Metro, and Maestro. Follow
[Android E2E setup](../../testing/android-e2e.md) and
[EAS/device guidance](../../operations/driver-device-testing.md). Use the
[environment guide](../../getting-started/environment.md) for mock and API
settings. Never put an API bypass or mail credential into `EXPO_PUBLIC_*`.

## First cleanup slice

[Trello scope](https://trello.com/c/Nd577uQt) is limited to the shared local
image reader used by KYC and trip evidence. Both paths now use one reader to
identify JPEG and PNG from the file header before requesting an upload.
Extensionless documents behave the same as files with a recognized extension.
Other formats receive a message to choose a JPEG or PNG.

The slice touches the upload adapters and their existing callers. Expo Router
routes, native configuration, and Help business behavior were outside that historical
cleanup slice. Verify with the Driver Jest suite, typecheck, and lint. Device evidence
for a camera JPEG and an Android document-provider PNG is tracked separately
on the [upload acceptance card](https://trello.com/c/vr54Kaj5).

## Connected follow-ups

- Android push needs the VT Firebase Android app configuration for
  `com.prayaan.drivers` and the matching FCM V1 service-account credential
  in the existing [Expo project](https://expo.dev/accounts/lakshay52800/projects/vt-driver).
  An authorized Expo project member can configure the key using
  [Expo’s FCM V1 guide](https://docs.expo.dev/push-notifications/fcm-credentials/).
  Keep the private service-account JSON out of Git. Rebuild the development
  APK after adding the Firebase app configuration. Record token registration
  and on-device receipt on the [push card](https://trello.com/c/tTpX1csM).
- The [support-request contract](../../api/endpoint-reference.md) now has a
  connected `IHelpRepository` adapter. Verify authenticated submission, confirmed
  request history, retry after failure, and driver-account isolation on Android.
  Help requests are not queued while offline and `OPEN` means stored, not seen
  by an operator.

## Driver app language and trip selection

English/Hindi now cover the entire Driver app, including login, activation/KYC, dashboard, shipments, pickup/load/delivery, pooled routes, history, documents, notifications, profile, help, permissions, incidents and sync recovery. App language is available before login and in Profile/work queue. The public device preference remains `vt_driver_language`; unreadable values fall back to English and failed saves can be retried. Business records and machine codes are preserved. [The localization architecture](../../architecture/driver-app-localization.md), [coverage inventory](../../testing/driver-localization-coverage.md) and [verification/QA](../../testing/driver-app-localization-2026-12-12.md) replace the former queue-only scope. Real device/TalkBack acceptance remains separate with [Rohan](https://trello.com/c/mnygfja0).

Current work excludes delivered and cancelled consignments. Status follows each
consignment rather than copying a whole trip's status to every load. Missing
schedules, package counts and identities are not generated by the adapter;
provisional cargo is labelled. A cargo-ready flag does not establish freight or
pickup-code eligibility.

Queue actions carry the selected trip and consignment. An inaccessible explicit
trip link fails visibly instead of opening an unrelated active/history trip.
Pickup and summary validate that the selected consignment belongs to that trip.
This does not implement stop-level execution or change backend handover gates.

Verify with Driver Jest, typecheck and lint. Regression coverage includes
language persistence/races/save failure, separate current/history actions,
per-consignment delivery states, missing facts, read retry and a driver switch
while a prior request is pending. Native smoke checks cover wrapping, selection
and restoring language after restarting the existing development APK.

## Current execution and recovery

Use [pooled freight](../../domain/pooled-freight.md) for the current screen order.
`/(app)/trip/pooled` shows the current pickup/drop and verified receipts.
`pickup`/`checklist`/`quantity` handle the seller side; `evidence` records each
buyer's unloading before receipt verification; `summary` shows saved results.

On reload the app restores identity before KYC/operational gating. Confirmed
measurements are read-only until the explicit, online delivery correction action
is selected. A receipt code stays unavailable until saved counts and both photos
are ready; after verification, view the final receipt summary or historical review guidance, not
another upload form. GPS may be queued locally, but only uploaded, fresh accurate
trip telemetry is eligible for matching. Native dependency changes still need a
new installed build; JavaScript reload alone cannot fix a missing native module.
