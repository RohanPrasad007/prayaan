# Android Driver identity migration and rollback

**12 December superseding cleanup:** [project identifier cleanup](project-identifier-cleanup-2026-12-12.md) removes retired-name compatibility and normalizes historical source under exact checksum lineage. Local private Storage now uses the verified canonical bucket. Earlier compatibility descriptions below are dated history; they do not establish current aliases, deployed resource names or a completed hosted/native cutover.

[Rohan's independent Review card](https://trello.com/c/SaMRfdZb) owns installed-build/device acceptance.

Implementation: [Android compatibility card](https://trello.com/c/lOWp3sAI).
Implementation owner: Lakshay. Independent installed-build/device testing: Rohan.
This contract covers Android only. Local tests do not authorize retiring the old
package or establish a completed real-device upgrade.

## Current identities

| Boundary               | Existing/legacy                                                  | Current source configuration                                | Required treatment                                                                             |
| ---------------------- | ---------------------------------------------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Android application ID | Retired installed package (record privately from the actual APK) | `com.prayaan.drivers`                                       | Different applications and private sandboxes; not an in-place update.                          |
| Native URL scheme      | `vt` on older builds                                             | `prayaan`                                                   | Rebuild required. Test both packages installed; do not add competing scheme ownership blindly. |
| Display name           | Older binary dependent                                           | `EXPO_PUBLIC_APP_NAME`, fallback VT Driver                  | Current local configuration uses Prayaan Driver; display text is not package identity.         |
| EAS owner / slug       | Linked project                                                   | `lakshay5280` / `vt-driver`                                 | Retain linkage; do not create another project to rename display text.                          |
| EAS project ID         | Existing project                                                 | `8c33a3ea-db96-4233-b618-6110e81cd7c3`                      | Keep the same project; this alone does not transfer Android FCM credentials.                   |
| Current source version | Installed artifact unknown                                       | `app.json` version `1.0.0`; no explicit Android versionCode | Record actual installed/build versions; do not infer a successful upgrade from source version. |
| Encrypted keys         | `vt.auth_cookie`, `vt.auth_token`                                | `prayaan.auth_cookie`, `prayaan.auth_token`                 | Copy within the same accessible sandbox only. Do not export secrets.                           |
| AsyncStorage aliases   | `@vt:*`, `vt_*`                                                  | `@prayaan:*`, `prayaan_*`                                   | Current key wins; preserve payload and Driver ownership.                                       |
| SQLite outbox          | `vt_driver_outbox.db`                                            | Unchanged                                                   | Preserve original operation IDs, payloads, idempotency keys, provenance and Driver partitions. |
| Consignment QR         | `vt:consignment:`, `vt:consignment:`                             | API emits `prayaan:consignment:`                            | Current Driver accepts all three; QR identifies cargo and never authorizes handover.           |

The new app cannot read the old package's SecureStore, AsyncStorage, SQLite or
private files. A server-confirmed shipment can be fetched again after sign-in;
unsent old-package work cannot be reconstructed by changing a prefix. Do not
copy credentials or outbox files across packages or reissue uncertain actions
with new keys. Expo Go is not evidence of standalone package migration.

## Same-sandbox compatibility

The compatible storage adapter serializes each current key's migration, writes
and removal. A delayed legacy read finishes before a later logout/delete, so it
cannot restore the deleted Driver hint. A newer write wins over an earlier
migration. Deleting a namespace attempts both keys even if one operation fails;
an I/O failure is not proof that every stored copy was removed.

Secure credential reads, writes and deletion share a queue. A successful secure
copy remains usable if legacy cleanup fails. If copying an old encrypted value
fails, the original encrypted value remains usable and is retried next launch;
it is not replaced by stale plaintext. If the secure store cannot be read, old
plaintext must not overwrite that unknown secure state. Logout attempts every
secure alias independently and still clears plaintext/Driver hints. The server's
session validity and enrolled Driver context remain authoritative; a storage key
or copied cache never grants access or authorizes replay.

This supports new code in an accessible existing sandbox. It is not a guarantee
that an arbitrary older binary can read newly written names. Roll back through a
compatible forward build, not an untested APK downgrade.

## Controlled cutover sequence

1. Rohan records the actual old APK/build, application ID, versionName,
   versionCode, signing-certificate SHA-256, artifact SHA-256 and device/Android
   version. Record the candidate separately. Do not invent missing old evidence.
   For a same-package update the candidate needs matching signing lineage and a
   valid higher versionCode. A changed package is a separate install regardless
   of matching signing or version names.
2. In the old application and original authorized Driver session, inspect pending,
   syncing, failed and uncertain work, including incident photos and offline
   quantities/arrivals/GPS. Reconcile each operation against server readback with
   its original idempotency key. A local empty list alone is not settlement proof.
   Stop if any mutation/photo outcome remains unresolved; retain the old app/data.
3. Confirm the old session's server-owned trip state and evidence IDs. Finish or
   explicitly resolve unsent work before a new Driver login can replace that
   session. Never sign in to the new app first merely to see if it works.
4. Install the candidate alongside the old package without uninstalling/clearing
   the old package. New-package sign-in is fresh; obtain current enrolled Driver
   context from the API, and refetch authorized trip/cache data. Do not seed old
   credentials, cached identity or queue rows into the new sandbox.
5. Test old and new QR payloads in the candidate. Test explicit `prayaan://`
   navigation and the legacy app's original scheme while both are installed.
   Scanner compatibility does not prove older binaries understand newly emitted
   Prayaan QR codes or native links. Retain known-working old documents/entry
   points until their exact old-build behavior is recorded; do not infer forward
   compatibility from the new scanner's tests. All route actions reauthorize.
6. Verify location/camera permissions, a fresh package-specific push token and
   authorized device registration. Confirm FCM configuration is for
   `com.prayaan.drivers`; old-package credentials do not prove new-package push.
   Test notification delivery/tap routing on the actual Android build. Never
   reuse/copy an old package's push token or delete an untested old registration.
7. Exercise account switching, offline queue/restart/reconnect and expiry on the
   candidate. Retain the old package until QA is accepted and all original work
   is reconciled. Physical evidence and hosted acceptance remain separate gates.

## Failure and rollback

If the candidate fails before fresh sign-in, keep using the intact old install
and original valid session; stop distributing the candidate. After fresh sign-in,
the old token may be invalid under latest-Driver-session rules. Reauthenticate
explicitly in the intended app after reconciling candidate pending work; do not
restore an old token or assume both Driver sessions can replay. Server-committed
facts are not rolled back with an APK. Resolve unknown outcomes from authoritative
readback and preserve original keys. Use a compatible forward build for a
same-package defect; do not uninstall, clear data, downgrade or force-resubmit as
a recovery shortcut. Stop if either package still contains unresolved work.

No OTA identity change, package rename, build submission, signing change, FCM
registration or API compatibility retirement is performed by this implementation.
There are no new environment variables or database migrations.

## Read-only installed metadata

From the repository root, with an authorized named device:

```powershell
adb devices -l
node scripts/driver-android-identity-evidence.mjs --serial DEVICE_SERIAL
```

The collector reads only connection state, emulator indication and the current
package's installed version metadata. It never installs, uninstalls, clears data,
reads private storage, extracts keys or changes a device. It requires an explicit
serial and rejects unknown/malformed output. It labels emulator evidence and
always reports `acceptance: NOT_VERIFIED`: metadata is not functional acceptance.
Store its JSON locally with the QA evidence; do not attach full `dumpsys`, tokens,
credentials, personal trip data or device identifiers to public PRs.

See [the verification matrix](../testing/android-identity-migration-2026-12-12.md).
Platform references: [Expo58 SecureStore](https://docs.expo.dev/versions/v58.0.0/sdk/securestore/)
and [Expo58 application configuration](https://docs.expo.dev/versions/v58.0.0/config/app/).
