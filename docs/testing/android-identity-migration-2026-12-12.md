# Android identity compatibility verification - 12 December 2026

**12 December superseding cleanup:** [project identifier cleanup](../operations/project-identifier-cleanup-2026-12-12.md) removes retired-name compatibility and normalizes historical source under exact checksum lineage. Local private Storage now uses the verified canonical bucket. Earlier compatibility descriptions below are dated history; they do not establish current aliases, deployed resource names or a completed hosted/native cutover.

[Rohan's independent Review card](https://trello.com/c/SaMRfdZb) owns installed-build/device acceptance.

Contract and rollback: [Android migration runbook](../operations/android-identity-migration.md).
Implementation: https://trello.com/c/lOWp3sAI. Owner: Lakshay; independent QA: Rohan.

## Automated evidence

Driver Jest:55 suites /346 tests passed. The read-only evidence collector has two passing Node tests. Driver typecheck passes; lint has zero errors and the existing198 warnings. Driver web export passes (62 static routes); this is bundle verification, not a native APK acceptance test. Documentation links pass across295 Markdown files.

The storage tests exercise unchanged queued payloads/keys, current-value priority,
failed migration persistence, a namespace-read/logout race, a newer partition write
and independent alias deletion. Secure credential tests exercise legacy secure
copy/write/delete failures, unreadable secure state with a stale plaintext copy,
logout races, missing native SecureStore, restart and old/new namespace cleanup.
An outbox upgrade test reopens the unchanged SQLite file/records, restores the
original Driver partition and hides those rows from another Driver without
rewriting or replaying them. Existing server-authorized replay/rejection tests
remain in the same suite.

Pickup-screen tests exercise VT, VT and Prayaan QR prefixes and retain the
Seller-code handover gate for all of them; scanner matching does not call a pickup
mutation or navigation action. Config checks pin EAS owner/project/slug alongside
the current Android identity. The metadata collector tests reject malformed or
unauthorized reads, preserve exact versions, distinguish emulator evidence and
assert a read-only command list. These are controlled Jest/Node tests, not proof
of Android keystore persistence or a real installed APK upgrade.

## Current evidence boundary

`adb devices -l` on this machine returned no attached devices. No old or candidate
APK was installed, downgraded, cleared or removed. Source configuration has version
1.0.0 and no explicit Android versionCode; actual old/new versionName/versionCode,
certificate and artifact hashes are **unverified**, not copied from source or
invented. EAS owner/project is retained; new-package FCM and physical delivery are
not verified. Hosting remains on the separate 13 December gate.

## Rohan acceptance matrix

| Case                       | Required evidence                                                                                                                | Current result                                                |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Old installed build        | Package/versionCode/versionName, artifact and signing hashes, Android version                                                    | Pending physical device/artifact                              |
| Candidate installed build  | Same metadata; distinguish same-package update from separate package                                                             | Pending                                                       |
| Same-sandbox upgrade       | Original secure session, Driver partition, unchanged pending operation IDs/keys and SQLite file survive restart                  | Local controlled tests pass; Android proof pending            |
| Old-package reconciliation | Each pending/uncertain mutation and evidence upload matched to server state using original keys                                  | Pending controlled journey                                    |
| Cross-package install      | Old app retained; fresh new-app auth; no claimed private-data transfer or duplicate replay                                       | Pending                                                       |
| QR and OS deep links       | All three QR prefixes in new app; exact old/new link ownership with both packages installed; no handover authorization by QR     | Local QR checks pass; native link/old-build proof pending     |
| Permissions and push       | Package-specific FCM/token, actual received notification and correct tap route; location/camera consent                          | Pending                                                       |
| Account switch/expiry      | Wrong Driver sees/replays no old queue/cache; fresh session governs authorization                                                | Local replay/isolation regressions pass; device proof pending |
| Rollback                   | No token/file export, uninstallation or forced resubmission; candidate work reconciled before returning to the old valid session | Plan delivered; exercise pending                              |

Record exact merged commit, API environment, old/new binary metadata, sanitized
steps/results and unresolved operation IDs privately. Run the read-only collector
from the runbook on the selected device; it never marks acceptance complete.
Stop cutover for any unconfirmed old queue item, missing signing/version evidence,
unresolved account isolation or failed new-package push/link behavior. Rohan's
Review card owns this independent evidence; implementation completion does not
close this matrix or retire compatibility support.
