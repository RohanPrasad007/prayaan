# Party e-way packet file verification — 13 December 2026

[Implementation card](https://trello.com/c/xHj5GPY3). [Architecture and exact compatibility/security rules](../architecture/party-eway-packet-files.md).

Local validation: 645 API unit tests / 98 files, 582 Fleet tests / 86 files, 413 Driver tests / 61 suites, one real HTTP/PostgreSQL/runtime-RLS journey with local storage, and four production-built PDF/PNG desktop/mobile download journeys. API/Fleet/Driver typechecks, Fleet lint, API/Fleet builds, Android export, contracts, localization and docs links pass. Driver lint has 200 existing warnings and zero errors.

## Controlled evidence

- API unit checks cover exact file paths and consignment/bill binding, unavailable statuses, external/query/traversal rejection, PDF/PNG/JPEG type/signature/completeness, bounded storage and omitted app credentials. The full API unit suite passes 645 tests across 98 files; typecheck/build are checked before merge.
- HTTP/PostgreSQL/runtime-RLS test uses guarded loopback *_test rows and a local HTTP storage adapter, including multipart upload, existing link-mode read, file-mode PNG read with correct headers/bytes, outsider rejection and cancellation. No shared Supabase objects or operational database rows are used. Synthetic evidence is not an authentic government-issued bill.
- Fleet suite passes 582 tests across 86 files; checks cover fresh manifest preparation, real PNG extension/MIME, preserved party notice, URL policy and existing PDF flows, supersession, account switching and failures.
- Driver suite passes 413 tests across 61 suites; checks cover actual file MIME/extension, PDF compatibility, account-change and interrupted downloads, offline reuse and expiry. Jest mocks native filesystem/share-sheet boundaries; they do not establish physical Android behavior.
- Production-built Playwright checks exercise PDF and PNG downloads on desktop and narrow mobile, inspect suggested filenames, notices and serious/critical accessibility results. Browser HTTP/files are controlled fixtures.
- API/Fleet/Driver typechecks, Fleet/Driver lint, API/Fleet builds, Android export, OpenAPI/generated contracts, docs links/localization and secret scans are required before merge. API has no lint script. Counts and the merged PR are recorded on the implementation/QA cards.

## Independent Rohan QA

[Rohan’s assigned QA card](https://trello.com/c/75Nu6u1v) stays in Review and incomplete until acceptance evidence passes.

1. Use owning Fleet and assigned Driver accounts plus an unrelated account. Open the current trip packet; verify only authorized cargo/files and preserve the party-supplied/non-government-verification notice.
2. Supply controlled PDF, PNG and JPEG bills with valid metadata. Prepare/download/open on Fleet desktop/narrow mobile; save/open/share in the current Android build. Verify each format, extension, viewer/share MIME and complete bytes. Existing generated PDFs must still work.
3. Reject expired, cancelled, rejected, pending-upload, superseded and mismatched-ID entries. Test a status/authorization change during a delayed download; no stale file may be returned. Link mode for authorized historical review remains distinct from live file mode.
4. Break storage or provide unsupported/mismatched/truncated/oversized data. Surface the error without saving/opening a partial file. App credentials must be sent only to VT, never signed storage.
5. Download a valid Driver copy, go offline and reopen within its lease/validity. Undownloaded and expired copies must fail. Reconnect after revision/access changes and confirm purge. Switch Driver account during download and after caching; no old-account document may open.
6. Verify Fleet object URLs revoke on refresh/revision/expiry/account change; links last at most five minutes or earlier document expiry. Exported files outside VT cannot be remotely deleted and must not be described as still controlled by VT.
7. Attach exact commit/build, accounts/trip/bill IDs, desktop/mobile/Android evidence and defects. Hosted Storage, actual file viewers and genuine-bill validation remain separate from controlled implementation tests.

No migration/environment/dependency change. Canonical shared target remains vt-staging / tester / akshaytester5280@gmail.com (`aqziacloliklfqxvtzjj`). The existing Vercel account deployment gate remains a hosted acceptance constraint.
