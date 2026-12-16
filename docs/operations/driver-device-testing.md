# Driver device testing path

Install the standalone test APK from [Prayaan Driver](https://prayaan-driver.vercel.app/driver.html). Confirm the release API is `https://prayaan-api.vercel.app`.

VT has one connected release target. The driver always uses its API adapters;
`EXPO_PUBLIC_VT_API_BASE_URL` must point to that target's HTTPS API
origin. A Vercel protection bypass must never be embedded in the mobile app.
On 2026-12-01, Vercel Authentication was removed from the API project after
checking that anonymous business and internal requests still returned 401.
The web apps remain protected by Vercel Authentication.

## Android on this workstation

The `Medium_Phone` Android emulator and SDK 58 Expo Go are installed. A local
Metro launch opened Expo Go, but the app did not reach an interactive screen
during the first 2026-12-01 probe. The subsequent EAS `vt-test` APK build
`f34f5f68-b7ff-4f3e-9e3d-48460aac9d2d` finished, installed on the Android
17 emulator, and opened the native sign-in screen. That screen exposed a
hardcoded personal email and legacy brand; source was corrected afterward, so
this APK is not the final source revision. The same APK then requested a real
email OTP from the hosted API, verified it, and rendered the authenticated
driver dashboard. The driver now always uses connected API adapters; the old
mock-mode build setting has since been removed.
One OTP attempt failed because ADB typed the six digits incompletely; entering
each digit separately succeeded. This verifies native authentication and a
dashboard load on an emulator. Trip actions, offline replay, and hardware
capabilities still need device runs.
The corrected Android `vt-test` build
`6c5c7265-25fc-4cc4-b929-1eeea2f6fcf7` finished from source commit
`e0e3569`. Its APK installed on the same Android 17 emulator. After clearing
app data, it launched with `Welcome to VT`, an empty email field, and the
`driver@example.com` placeholder. The old personal email and brand were absent.
This second build received a sign-in screen check; the authenticated dashboard
check above used the first build before those two presentation fixes.
The subsequent Android build `4d57266e-e106-4c3b-9e3d-b52d8ea7277c`
contains the auth status bar contrast fix. It installed and launched after an
app-data reset on the Android 17 emulator. Its screenshot showed dark, legible
clock, signal, Wi-Fi, and battery icons on the pale sign-in background, along
with VT branding and an empty email field. Authenticated trip actions were not
repeated on this build.
Expo Go can check early JavaScript and navigation behavior; it is not the
release binary.

### Connected Android journey, 2026-12-01

An Android 17 `Medium_Phone` emulator ran the current driver JavaScript in
Expo Go against the VT HTTPS API. The synthetic driver
signed in with a real email OTP, loaded an assigned trip, and opened its pickup
screen. The seller issued a pickup code and the driver entered it in the app;
the screen then showed `AT PICKUP` with a server-confirmed event. The app
initialized the preload checklist with zero completed checks, blocked an
incomplete submission, accepted all checks, selected a gallery image, and
started the trip. Reopening the trip showed `IN TRANSIT` from the hosted API.
The delivery screen blocked submission until all required checks and both
photo slots were filled. The emulator then reached the receiver OTP screen.

This was a synthetic journey, not a production release pass. The selected
gallery images were test artifacts, not actual weighbridge or delivery proof.
At the time of the run, the live adapter could label failed photo uploads as
pending while advancing locally. A later read-only hosted query confirmed one
`LOAD` and one `UNLOAD` event, both `RECORDED`, for the test trip. The screen's
initial pending label did not reflect the eventual server result. The adapter was changed
to require uploaded bytes and server evidence IDs, and to stop before delivery
if either upload fails. Those changes passed typecheck and repository tests;
the full Android UI journey has not yet been repeated with the corrected
binary. The app's location permission prompt opened, but the emulator denied a
GPS fix because its device settings were unsatisfied. Push delivery, offline
replay, background location, camera hardware, and a physical phone remain
unverified. At the time, the sync screen did not prove server replay. The
current app uses a SQLite outbox for supported trip-start, incident, and
load-event operations; its Android reconnect journey still needs a repeat.

The live adapter retains confirmed evidence IDs on the device across app
restarts. It does not provide a server-backed evidence list; the current
SQLite outbox supports only the documented mutation types. Live Save Draft controls were hidden on pickup quantity
and delivery preparation because they could submit load events while claiming
only local draft storage. A real resumable draft flow remains to be built.

EAS build `d3bdfd63-7ba6-443c-bfa4-07707f3c634f` finished during this run,
but it predates the evidence and session fixes above. Use a later build from
the merged revision for the final native repeat.

Once Metro and the API are reachable, use the emulator for repeatable sign-in,
trip, offline queue, and evidence checks. Capture screenshots, Android logs,
request IDs, app revision, and emulator OS version. Repeat permission, camera,
location, push, background, and reconnect checks with an installable native
build. Use a physical Android device for final hardware behavior.

## Expo EAS access and builds

Sign in with your own Expo account. The Driver workspace is linked to the organization’s
`@lakshay52800/vt-driver` Expo project. `apps/driver/eas.json` defines the
`vt-test` profile with the single target API URL. Old demo-KYC flags have no approval effect; independent Admin document/entity approval is required.
Run
`npx eas-cli@latest build --platform android --profile vt-test` from
`apps/driver` to create an installable APK. Do not put an Expo password or
access token in Git or chat. Use an iOS Simulator build for automated iOS checks;
a physical iPhone build needs Apple signing and device access. Record build IDs
and install the exact tested artifacts before reporting a device pass.

The `vt-test` profile is an internal preview APK; it does not contain Expo
developer tools and will not appear as a development build. The separate
`development` profile extends the same Android APK and hosted API settings,
enables `developmentClient`, and includes `expo-dev-client`. Run
`npx eas-cli@latest build --platform android --profile development` from
`apps/driver` for an Expo development build. Once installed, start Metro from
`apps/driver` with the same live API settings (PowerShell):

```powershell
$env:EXPO_PUBLIC_VT_API_BASE_URL = 'https://prayaan-api.vercel.app'
npx expo start --dev-client
```

Open the app through the development launcher. Metro does not inherit
`eas.json` build-profile environment variables; without the API setting it
can point at the wrong origin. The driver no longer has runtime mock repositories.
This build depends on Metro for JavaScript and is for connected device testing;
use `vt-test` to check the standalone app without Metro.

The iOS Simulator build `2c2e5e4f-8fc6-45ea-bae2-967b49647243` finished
without Apple signing. Expo's hosted Simulator service reported unavailable for
the current account. The manual `Driver iOS Simulator` GitHub Action is now
disabled with the other workflows because the account budget is exhausted. Its
checked-in definition downloads
an EAS simulator archive, boots an iPhone on `macos-15`, installs and launches
the app, and uploads a screenshot. Run it from the default branch with the
build's `applicationArchiveUrl`. The corrected iOS build
`a2cbe614-c232-48e2-9d6c-19021f467ea0` passed that workflow in
[run 46631565659](https://github.com/LaKsHaY5280/vt/actions/runs/46631565659).
Its screenshot shows `Welcome to VT` and an empty email field. This proves a
native launch and the corrected sign-in screen only. A connected
iOS journey needs simulator UI automation and secure access to test OTPs;
location, push, camera and background behavior need physical devices. Private
repository macOS jobs consume the GitHub Actions allowance.

If GitHub Actions becomes affordable, repeatable connected iOS checks could
extend this workflow with a simulator UI
flow that enters a dedicated synthetic driver's email, requests its OTP,
retrieves that OTP from a test mailbox through a GitHub Actions secret, verifies
sign-in, and asserts dashboard and trip states. Keep mailbox credentials out of
the app, build profile, screenshots, and logs. Seed or reset the synthetic
account before each run so failures are attributable to the app revision. Save
screenshots and simulator logs on failure. The current workflow is the working
Mac and install path; it does not yet implement that authenticated flow.

The local Android emulator needs no EAS account for an Expo Go smoke. EAS or a
local native build is needed to validate the app's own native binary. iOS
Simulator checks need a Mac or a remote simulator service; physical iOS
behavior still needs a device.
