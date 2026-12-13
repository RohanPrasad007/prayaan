# Driver app move runbook

> Historical record — current status: [VT status](../../status.md). Results, owners, paths and configuration below describe the recorded revision/date. Recheck current source and the release guide before executing old commands.

Status: source move in progress; all release and hosting projects will be new.

## Scope

Move the Expo workspace `@vt/driver` from `driver-app/` to
`apps/driver/` without changing its package name, Expo Router routes, native
identifiers, or application behavior. Replace the discarded hosted API default
with `http://localhost:4000`; fresh environments inject the new `vt` API URL.

## Source and release contract

- Previous source root: `driver-app/`
- Current source root: `apps/driver/`
- Runtime: Node 26 and npm 11.17.0
- Framework: Expo SDK 58, Expo Router, React Native, and NativeWind
- Required check: `Driver verify`
- Native project name: `vt-driver` when a fresh EAS project is provisioned
- Optional static web project: `vt-driver-web`

Metro uses `getDefaultConfig(__dirname)` and NativeWind uses the app-relative
`./global.css`, so both configurations move with the workspace. No native
dependency or Expo SDK upgrade belongs in this pull request.

## Verification

From the repository root:

```bash
npm ci
npm ls --workspaces --depth=0
npm run typecheck --workspace=@vt/driver
npm test --workspace=@vt/driver
npm exec --workspace=@vt/driver -- expo-doctor
npm run export:web --workspace=@vt/driver
```

The export must resolve Expo Router routes and app-local fonts/assets from the
new path. Generated `.expo/`, `dist/`, dependencies, and `.env` stay ignored.

## Fresh release and hosting

Native Android/iOS releases are not ordinary web hosting. Provision a fresh
EAS project named `vt-driver` only when the Expo account is selected, then add
its generated project identifier through the normal Expo configuration flow.
Do not reuse an earlier EAS project or credential set.

If the web export is required, provision `vt-driver-web` independently, build
with Node 26 from the repository root, and publish the generated static output.
Configure all public API values from `apps/driver/.env.example`. Smoke sign-in,
permissions, KYC, shipment detail, incident reporting, and offline sync before
promotion.

## Rollback

If a fresh preview or development build fails, leave it unpublished and fix or
revert the move pull request. There is no legacy deployment or EAS project to
restore.
