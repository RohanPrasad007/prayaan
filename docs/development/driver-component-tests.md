# Driver component tests

The [13 December remediation](../operations/review-remediation-2026-12-13.md)
records414 passing tests, explicit-locale coverage and lint cleanup. Narrow
require-import style exceptions cover synchronous native-module recovery
adapters and Jest setup/factories; other import, unused-variable and Hooks rules
remain active.

The Android driver app uses Expo SDK 58's `jest-expo` preset with Jest 30 and
React Native Testing Library 14. Run
`npm run test:components --workspace=@vt/driver` for the component suite. The driver `npm test`
command delegates to that same component suite.
The root deterministic suite uses that command; GitHub Actions is
recorded disabled in the 4 December audit; recheck remote state before relying on it. Use the current runner output instead of the old case count.

The native cases include scoped auth/enrollment, cold restoration, account-switch
generation checks, secure cleanup and outbox ownership; see the
[11 December identity record](../testing/driver-identity-2026-12-11.md).
The initial cases exercise an offline retry action, its disabled state,
the six accessible OTP digit labels, paste sanitization, and an inline OTP
error. They run without a device or live API.

`react-native-css-interop` is declared directly because NativeWind uses it at
runtime and the React Native Jest preset resolves it from the workspace root.
The Jest module mapping points at the driver's installed copy when npm keeps
it nested under that workspace. Android development-build journeys will be
covered by Maestro separately; these component tests do not substitute for a
device run.

Prettier formats driver files without the Tailwind 4 class-sorting plugin.
NativeWind currently uses Tailwind 3, whose config cannot be loaded by that
plugin; staged driver files should still format normally on commit.
