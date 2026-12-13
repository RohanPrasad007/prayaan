# Android driver UI test

See [native naming compatibility](../architecture/app-branding.md) for the required new build and old-package outbox reconciliation.

The first Maestro flow is `tests/e2e/android/sign-in.yaml`. It launches the
installed `com.prayaan.drivers` Android app, checks the VT sign-in screen,
enters an invalid email, and verifies the inline validation message and
disabled verification-code request button. It does
not request a real OTP, authenticate, or test a trip.

## Run locally

1. Install Java 17 or newer and the [Maestro CLI](https://docs.maestro.dev/maestro-cli/how-to-install-maestro-cli). Run `maestro --version` to confirm it is on `PATH`.
2. Start an Android emulator or connect a device. Confirm it appears in `adb devices`.
3. Install a driver **development** APK built from the revision under test. The `vt-test` APK is standalone and can be used for a release smoke, but this flow was verified with the development profile.
4. From `apps/driver`, start Metro with `npx expo start --dev-client --localhost`. For a local emulator, run `adb reverse tcp:8081 tcp:8081`. Open the project in the development launcher.
5. Once the sign-in screen is visible, run `npm run test:e2e:android` from the repository root.

The flow waits up to two minutes for the welcome screen because the first Metro
bundle on a cold emulator can exceed Maestro's default seven-second assertion
wait. A timeout after bundling finishes is a test failure, not a reason to
extend the wait further without inspecting the captured screen and device log.

On 2 December 2026, Maestro CLI 2.13.0 passed this flow on the local
`Medium_Phone` Android emulator. The installed development APK was EAS build
`faeda398-3e24-4421-ae68-08ad07960e9e` from commit
`9a708a5b912dbd2a3fffb61e49a9c43b20c5e9bf`; Metro served the current
local JavaScript with the connected API URL from ignored `.env.local`. The
driver's runtime mock switch was removed after this test.
The APK predates the current source revision, so this is evidence for native
launch and this UI validation path, not a release pass for the current binary.
Do not copy local environment values or OTPs into the flow or logs.

On 4 December 2026, the same flow passed against Metro JavaScript from commit
`55487fe059a793b66b675526f51b150840234faa` on `Medium_Phone` with the
older development APK above. The first attempt timed out during cold bundling;
the bounded wait fixed that test timing issue. The root
`npm run test:e2e:android` command also passed with Java and Maestro on `PATH`.
Local Windows Gradle builds failed in React Native's generated CMake/Ninja
object paths even from `D:\v`, so native build verification used EAS.

The fresh EAS development build `04115ebb-a526-4242-8a5a-0a772e7a4e41`
finished from the same source commit on 4 December. Its APK installed on
`Medium_Phone`, and `npm run test:e2e:android` passed against it with Metro
serving that commit's JavaScript. This verifies native launch and sign-in
validation for the current binary. It does not cover a real OTP, signed-in
trip, camera, GPS, or offline recovery.

After adding SDK-compatible `expo-system-ui` and removing unused
`expo-web-browser`, EAS development build
`bb19a9b2-13fb-48a2-b11a-04d5a286cc21` finished from commit `a4a774f`
on 4 December. Its APK installed on `Medium_Phone`, and the same root Maestro
flow passed against the matching Metro JavaScript. The later `eas.json`
change only makes the existing local app-version source explicit; it does not
change the native dependency set. Authenticated and device-hardware journeys
remain open.

Next add a controlled test identity and test-only OTP retrieval, then cover
sign-in, an assigned trip, evidence submission, and offline recovery on a
development build from the same commit as the JavaScript. A physical Android
device is still needed for camera, GPS, and background behavior.

## Older APK missing secure storage

A development APK built before the SecureStore change in PR #263 cannot run
connected sign-in with current JavaScript. If sign-in asks for a newer Driver
build, install a fresh development APK built with the current branch’s native
dependencies. For a local Android SDK setup, build and install it from
`apps/driver` with `npx expo run:android`. Then launch Metro with
`npm run start:dev-client --workspace=@vt/driver` from the repository
root when a bundler is needed. Restarting Metro cannot add native modules
to an installed app.
