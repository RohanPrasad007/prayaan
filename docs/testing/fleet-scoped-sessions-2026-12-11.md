# Fleet scoped lifecycle — 11 December 2026

[Implementation](https://trello.com/c/9dKcwqzi), [boundary design](../architecture/fleet-scoped-sessions.md), and [workspace identity acceptance](fleet-workspace-identity-2026-12-11.md).

## Local evidence

- Fleet's full suite passes 443 tests across 70 files, including actual Better Auth scoped URL/header tests, proxy cookie/path/header isolation, delayed JSON/blob/mutation rejection, pending/failed logout cleanup, blocked login/restore during revocation, retired document-upload completion and actual protected UI/focus behavior.
- Fleet typecheck/lint pass. Nine production-build Chromium checks pass: eight identity/anonymous/operating-area cases after the scoped path/header migration plus explicit failed-logout/focus/retry/reload. The identity fixtures assert Fleet scope on every request. The browser runner builds Fleet and Vendor artifacts. Browser replies remain controlled API fixtures, not actual OTP or hosted sign-ins.
- The connected `apps/api/src/app-scoped-session-http.test.ts` passes against **vt-staging / tester / akshaytester5280@gmail.com / aqziacloliklfqxvtzjj** using the existing owner/runtime credentials through the transaction pool. It creates three actual scoped sessions for one controlled person, checks projections/wrong-cookie/binding denial and verifies Fleet logout leaves the others usable. SMTP is stubbed within this test. No real email or bank/e-way action occurs.
- The initial session-pool connection timed out before assertions. A stock pool helper also rejected an already-transaction-pooled runtime URL. An ephemeral local runner validated the canonical target and used port6543 for both connections without modifying stored env values or production configuration. The successful connected result must not erase that initial connectivity limitation.

No schema, dependency or env variable is added. Canonical database credentials remain private. Hosted Vercel verification is deferred to 13 December 2026 because of the existing account deployment block.

## Independent Rohan acceptance

1. Start from matching merged API/Fleet revisions and existing valid origin configuration. Use normal email OTP and separate Vendor/Fleet URLs, with Driver on Android. No portal switcher or localStorage edits are part of the user workflow.
2. Keep Vendor and Driver signed in. Sign in to Fleet; restore/reload a protected deep link. Confirm Fleet auth requests use `/api/auth/fleet`, business/PDF requests send `X-VT-App: fleet`, and proxy requests forward only Fleet cookies. Never record token/cookie values in evidence.
3. Sign out Fleet and verify Vendor and Driver remain usable. Confirm private Fleet profile/header/data/drafts disappear immediately and reload requires Fleet sign-in. Ordinary logout must not call revoke-all-devices.
4. Fail the Fleet logout response deliberately. Confirm no private state returns on focus, no false revocation claim appears, and explicit retry is available. Restore connectivity and retry; record observed server revocation separately.
5. Delay Fleet reads/PDF/mutation/upload responses, then sign out or sign into another account through the normal flow. Old results must not expose data, complete an upload under the new person, report success or trigger automatic replay. Check the original server operation outcome before retrying any potentially committed mutation.
6. Repeat workspace ambiguity, denied access, inactive membership, authorized onboarding and account replacement from the workspace acceptance guide. Context preference is a server-validated hint only; Query/profile/form state must not cross accounts.
7. Record revisions, platforms, exact steps and redacted evidence on the Review QA card. Real browser/native/hosted acceptance remains uncompleted until observed. Original implementation stays In Progress pending Lakshay's explicit Done approval.
