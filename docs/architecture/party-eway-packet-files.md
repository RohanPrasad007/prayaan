# Party-supplied e-way files in trip packets

Implementation card: https://trello.com/c/xHj5GPY3. Updated 13 December 2026. [Verification](../testing/party-eway-packet-files-2026-12-13.md).

## Fleet and Driver workflow

A current packet may expose E_WAY_BILL entries with PARTY_SUPPLIED or MANUALLY_REVIEWED status, PARTY_SUPPLIED provenance and official=false. Fleet offers Prepare E WAY BILL file, then Download PDF/PNG/JPG and an open/print link matching the actual validated format. Driver offers SAVE / OPEN E-WAY FILE and uses its existing private native cache and share sheet with the correct extension/MIME/UTI. An uploaded image is not renamed as a PDF. Existing generated packet, invoice and e-POD PDF flows remain supported.

The party-supplied notice remains visible beside the file. Manual review is not government verification; this change does not issue, authenticate or certify an e-way bill. The packet PDF does not silently convert or embed uploaded evidence; individual downloads remain explicit.

## API compatibility and checks

`GET /api/v1/consignments/:consignmentId/eway/:billId/download` retains its existing default/link mode: authorized signedReadUrl metadata for the review/history flow. New `?format=file` returns authenticated PDF, PNG or JPEG bytes for packet clients. It does not redirect the app, forward VT credentials to storage or expose a signed storage URL to those clients.

File mode uses the existing party/assigned Fleet/Driver/platform authorization, then requires the latest non-cancelled record under the current decision, PARTY_SUPPLIED or MANUALLY_REVIEWED status, and current validity. Expired, cancelled, rejected, pending-upload and superseded bills cannot be downloaded through this mode. After the bounded storage fetch, authorization/current record/status/validity are checked again before returning bytes. Link mode remains available for authorized historical review; it is not a transport-readiness assertion.

Storage reads have a 30-second timeout, refuse redirects, require saved MIME and exact recorded size (existing upload maximum 10 MiB), and stop reading when the recorded bound is exceeded even without Content-Length. API and clients share the document-file policy: supported MIME, PDF header/trailer or PNG/JPEG markers, supported file extent and a maximum client document size of 20 MiB. Unsupported HTML/JSON/SVG, type mismatches and incomplete responses fail closed. These checks are signature/completeness checks, not malware scanning or a full semantic image/PDF validation service. Responses are private/no-store, nosniff and attachment-named by validated bill identity and extension.

## Shared client contract and expiry

`@vt/api-contract/document-file-policy` owns exact generated-PDF paths, the strict UUID e-way path with only format=file, source/status/official checks, packet consignment/bill identity binding, validity checks and byte/type validation. Arbitrary external URLs, path traversal and additional queries are refused before sending credentials. The existing manifest path remains compatible; clients explicitly request file mode after validating that entry.

Fleet refreshes packet authorization/revision before preparation, checks the selected business before and after downloading, verifies the resulting bytes and expiry, and revokes its object URL on replacement/unmount/expiry. Prepared links last at most five minutes or the bill's earlier expiry and disappear when the packet revision changes. Files exported outside VT are outside app cache control.

Driver checks account generation around asynchronous work, saves only validated complete bytes under the scoped Driver/trip/document key, stores actual MIME, and rechecks authorization scope and document validity before native sharing. Existing cached PDF metadata remains compatible by defaulting missing MIME to application/pdf. Offline copies require a previously authorized packet, a downloaded local file and a lease of at most 24 hours bounded by the document's earlier validity. Revision changes, denied authorization and account changes purge the existing private copies. Offline access cannot discover a new server-side revocation until reconnecting; the lease is the explicit bound. Expired files are not opened, and interrupted/late-account downloads are not presented as available documents.

## Native APIs and rollout

Driver uses the installed Expo SDK58 File/Directory cache API and expo-sharing with application/pdf, image/png or image/jpeg; no native dependency or configuration change is required. See [versioned FileSystem](https://docs.expo.dev/versions/v58.0.0/sdk/filesystem/) and [Sharing](https://docs.expo.dev/versions/v58.0.0/sdk/sharing/). Browser Driver preview remains manifest-only; native file opening requires the Android development build.

No database migration, environment variable or dependency is introduced. The shared database remains only vt-staging / tester / akshaytester5280@gmail.com (`aqziacloliklfqxvtzjj`). Release the compatible API file mode before paired Fleet/Driver clients. Controlled local storage and database tests are separate from hosted Storage and physical Android acceptance.
