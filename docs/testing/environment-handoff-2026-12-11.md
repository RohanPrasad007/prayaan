# Local environment handoff verification — 11 December 2026

Implementation: [Lakshay's verification card](https://trello.com/c/4XJGObUY).
Use the [current team instructions](../team/environment-handoff.md).

## Corrected issues

- The guide mixed hosted and local proxy targets, outdated branding, swapped or
  conflicting web ports and old archive/password instructions. It now has one local
  startup path for API 4000, Vendor 3000, Fleet 3001 and Admin 3003, plus emulator,
  USB and physical-phone alternatives. EAS build-time configuration is separate.
- The generator trusted a project label without validating all database/API targets.
  It now checks actual canonical URLs, owner/runtime roles and pooler ports, required
  credentials, local origins, exact current template keys and API config schema.
- Passwords were printed to the console. Creation now protects them with Windows
  current-user DPAPI; retrieval is an explicit clipboard action with no secret argv
  or output. Same-day builds preserve previous files using revision suffixes.
- No repeatable archive verification existed. The new command authenticates every
  AES-256 member without extraction, rejects unexpected/duplicate/plaintext members,
  checks the variable inventory, detects local drift and can perform read-only
  owner/runtime role checks. Failures report status or key names, never raw inputs.
- The static template scanner relied on the literal declaration name `schema` and
  missed the newly exported `configSchema`. Static TypeScript inspection now handles
  both forms and fails closed on unknown/spread/computed configuration; it never
  imports private API config. Three regressions cover discovery and failure behavior.

## Evidence

- `npm run env:handoff:test`: 18 isolated Python tests and three static-schema tests
  pass, including mixed projects,
  wrong roles/ports, deceptive hosts, missing/extra keys, attempted public secret
  inclusion, wrong browser/Driver origins, SMTP/Turnstile mismatch, duplicate env
  keys, wrong ZIP password, plaintext/duplicate/traversal members, false inventory,
  stale values, same-day preservation, DPAPI round-trip and CLI/clipboard secrecy.
- The new `output/vt-full-local-env-handoff-2026-12-11-r2.zip` is outside Git and
  contains seven AES-256 members and all 91 variables: API 68, Vendor 7, Fleet 8,
  Admin 4 and Driver 4. Its password is separately protected; it is not in docs,
  task comments, command output or committed files.
- SHA-256: `1fe15f1e5ffff872d2301943291d5c458ff89ee43ea563669754a9180dc5c143`.
- `env:handoff:verify -- <archive> --check-current --check-runtime` passes:
  full decrypt/authentication, current settings, actual API schema, owner login
  and restricted `prayaan_api` preflight. Only the approved `vt-staging` / `tester`
  / `akshaytester5280@gmail.com` / `aqziacloliklfqxvtzjj` target is accepted.
- Vendor, Fleet and Admin production builds pass with their env taken directly
  from the encrypted archive and applied in subprocess memory. Existing private
  env files were not replaced for these checks.
- Each built web app was started on its documented local port using archive env.
  All three protected API proxies returned expected JSON 401 from the local API,
  including the Admin platform endpoint. These anonymous checks send no OTP email
  and perform no business writes. The temporary web processes were stopped afterward.
- Driver typecheck and Expo Android export pass using the archived Driver env.
  The generated Android bundle contains the configured emulator API origin.
  Compilation does not establish installed APK or physical-device acceptance.

## Independent recipient acceptance

[Rohan's QA card](https://trello.com/c/zfzLEvUm) stays in Review. Rohan needs the archive through the approved private channel, its password
separately, and the matching Git revision/development APK. The Windows DPAPI file
cannot unlock on a teammate's account; it is not the transportable password.

On his machine: extract with an AES-compatible tool, install root dependencies,
run env/readiness checks, start all documented ports and sign into real entitled
accounts. Confirm Fleet/Vendor scopes, current document state and Admin access
denial for a non-staff account. Test Driver API routing on his physical device,
preserving offline work. Report redacted errors; never include env values, cookies,
OTPs or signed URLs in screenshots.

This verification does not prove SMTP delivery, actual Better Auth sign-in,
native push/location/media, operational worker execution or hosted activation.
Those remain independent QA. No archive/password was distributed automatically;
Vercel remains behind the separate 13 December release gate.
