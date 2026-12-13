# Dependency version policy

The npm workspaces share one `package-lock.json`. Direct dependencies that can
use the same release are pinned through
[`config/dependency-versions.json`](../../config/dependency-versions.json).
The policy names each managed package, its exact version, and the workspaces
that must declare it. Run `npm run deps:check` locally to reject drift while
GitHub Actions is disabled.
Root and API Supabase are both pinned to2.120.0, and the API's @vt/api-contract
declaration is included in its managed rule. Vendor's unused zustand declaration
was removed. See the [remaining advisory inventory](../operations/review-remediation-2026-12-13.md)
before considering SDK or transitive major-version changes.
The root declares `tsx` and `zod` directly because its OpenAPI and migration
scripts import them. Fleet and vendor declare the same exact `jsdom` version
for their Vitest environments. The root does not declare test-only `jsdom` or
`cross-spawn` as unused direct dependencies; the `cross-spawn` override below
still pins any transitive copy.
Driver no longer declares unused Expo vector icons, and fleet relies on the
shared UI package for Lucide icons. Fleet and vendor both declare React Hook
Form and its resolver for their migrated forms; the shared UI package retains
its own form dependencies.

To update a managed version, edit the policy, run `npm run deps:sync`, run
`npm install`, and verify the affected apps. Do not edit a managed version in
one application alone. `npm ci` remains the clean install command for local
verification and for the disabled workflows if they are re-enabled.
The lockfile retains the `libc` selectors for Linux optional packages. Keep
those selectors when updating dependencies from Windows so Linux clean installs
choose the matching binary. A lockfile-only dry run and a comparison against
the previous selectors verify this metadata repair.

Expo's React Native and Tailwind 3 dependencies follow Expo SDK compatibility.
The API and driver use different TypeScript releases from the two Next.js apps.
These are deliberate exceptions, not lockfile accidents. The policy does not
use root `overrides` for general version alignment.

The root pins `cross-spawn` through a narrow security override because a
vulnerable transitive release was present in the lockfile. This is separate
from the direct-dependency alignment policy.

The vendor app now uses the same Next.js 16 release as fleet. Its ESLint flat
config keeps three newer React Compiler rules disabled while the existing
effect and memoization patterns are migrated; the existing image warning
remains visible. The root audit still reports a moderate `minimatch` advisory
through Expo's fingerprint package. A forced audit fix would replace Expo 58
with Expo 52, so that change requires an SDK-compatible upstream release or
a separately tested dependency override.
