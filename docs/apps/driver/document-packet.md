# Driver document packet

Open **Trip document packet** from the active trip or its history record. The
screen reads the selected trip's authorized manifest, including per-consignment
availability, issuer/source/version, missing records and simulation/draft notices.
Only an available current PDF has a Save / Open action. Operational documents are
not automatically government-issued: a draft invoice or simulated e-way record
must not be presented as an official transport document.

Saving retrieves the authenticated API PDF, validates its type/signature and
size, then writes to the app's private cache. Open uses the native PDF share/open
chooser. A matching Driver development APK must include the SDK-compatible
`expo-file-system` and `expo-sharing` modules installed by this change. Rebuild
an older APK before native acceptance; Metro alone cannot add native modules.
The modules load only when documents are used, so an older build does not crash
at startup. The web export can display the manifest; local-file opening/offline
storage is a native Android/iOS feature.

Cached manifest authorization lasts at most 24 hours; individual expiry may be
shorter. A network failure can show that clearly labelled offline snapshot and
open PDFs already saved under the same driver/trip/revision. It cannot invent a
missing download. A permission rejection clears the trip's local packet instead
of falling back to offline data. A changed manifest revision invalidates cached
PDFs, including superseded versions. Offline status cannot detect a reassignment
until reconnection, so it is not a claim of current online authorization.

Sign-out/credential invalidation removes the cache index and private files;
changing drivers clears the prior scope. Downloads check scope after network
and file operations and immediately before opening. External copies deliberately
exported to another app cannot be deleted by VT.

## Review verification

Use an authorized synthetic assigned Driver and exact API/app revisions. Open a
partial packet and confirm that missing LR, draft/simulation and pending e-POD
states are truthful. Save an available e-POD, open it in a PDF viewer, disconnect,
restart, and reopen the saved copy. A PDF not yet saved must require reconnection.

Test expired documents, revoked assignment, revision replacement, interrupted
PDF response, absent PDF viewer/sharing support, sign-out and an account change
while downloading. Confirm the former account's documents cannot be reopened.
Check no signed URL, credential or document bytes appear in logs. Record APK,
device and screenshots on [the Driver card](https://trello.com/c/ixp5D8yN).
Automated tests cover transport/permission distinctions, lease/revision expiry,
account isolation, interrupted downloads and authenticated PDF validation; they
do not replace native viewer and connected-journey acceptance.
