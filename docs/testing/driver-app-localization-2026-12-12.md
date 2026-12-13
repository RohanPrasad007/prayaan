# Driver full-app localization verification — 12 December 2026

Implementation [card](https://trello.com/c/SLj2hXI9); independent [Rohan QA](https://trello.com/c/mnygfja0) stays Review/incomplete. [Architecture](../architecture/driver-app-localization.md) defines ownership of copy, data and machine codes. [Route/component inventory](driver-localization-coverage.md) covers all reachable source surfaces.

## Local checks

- Driver native suite: 368 tests across 57 suites passed, including actual Hindi dashboard, pre-login draft preservation, pickup request identity, pooled-stop revision/IDs and notification routing/read-one cases. New copy tests cover complete key/parameter parity, interpolation order, original business text, immediate reversible selection, system font selection, empty validation fields, anchored metadata matching, unknown Hindi errors, stable notification kinds and embedded-map script escaping.
- Driver TypeScript check passed. Parameterized `driverCopy` calls require their parameters; existing semantic messages share the same typed catalog.
- Source guard and its four Node tests passed: 57 route/component sources, three fixed metadata registries, API-worker notification-template parity and machine-comparison protection.
- Driver lint has zero errors; 198 style/unused/require warnings remain in the existing codebase. This task does not claim a warning-free Driver workspace.
- Metro web export passed and produced the complete static route export. Native tests and a web export are not proof of an installed Android build or TalkBack behavior.
- No schema migration, env change, new dependency, connected customer/database write or hosted deployment is required/performed for this presentation change.

The regression run found and fixed anchored-template matching, optional empty-error handling, translated condition constants and English plural/fallback text inside interpolations. Complete language-sensitive machine comparisons use original codes; source checks and controlled Hindi pickup/pool/notification routes guard that boundary. Dates and numbers retain explicit measurement units; existing account/outbox, OTP, KYC, freight/readiness, review and handover logic stays authoritative.

## Commands

```powershell
npm run driver:localization:check
npm run test:driver:localization
npm run test --workspace=@vt/driver
npm run typecheck --workspace=@vt/driver
npm run lint --workspace=@vt/driver
npm run export:web --workspace=@vt/driver
```

## Evidence limits

`adb devices -l` reported no attached Android device or emulator during this task. No signed-in installed-app journey, actual camera/GPS/permission request, screenshot layout, maximum-font or TalkBack result is claimed. Rohan's card includes those checks plus offline/reconnect and driver-switch cases. OS/provider screens, external Maps, supplied document contents and original business messages can retain their source language intentionally.

Hosting remains the separate 13 December release gate. Local testing and implementation Done must not be represented as completion of the independent QA card.
