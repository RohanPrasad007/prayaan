# Driver login, activation and KYC — card 419

Branch: `rohan/419-driver-entry-kyc`, based independently on origin/main `833cbb55`.

## Changes

Login has an Email → Email code sequence. The optional first-activation path explains its separate 32-character Fleet code. Email OTP uses one numeric input that accepts full-code paste and autofill instead of six maxLength=1 cells. Request/verification busy guards freeze credentials, prevent duplicate requests and ignore late screen results. No activation/authentication API or policy changes; pickup/delivery PIN inputs are untouched.

KYC uses one Driver-scoped workspace and document checklist. Required asset counts require confirmed server asset IDs; optional back remains separate. Latest review decisions/reasons sit beside each document. Missing rejection reasons are unavailable rather than fabricated blurry-image explanations. Selected but unconfirmed images remain distinct from saved records. Upload/submission failures require status refresh before explicit retry; pending pickers cannot upload into a switched Driver. Rejected required images must be replaced before resubmission. Server approval remains mandatory; no demo skip or self-approval is introduced.

English/Hindi copy and existing Kannada catalogue parity are retained. Human names, addresses and reviewer-entered reasons remain as entered. Readable desktop width and existing green components are reused.

## Supporting preview boot fixes

The existing custom +html template predates the installed Expo SDK 58 document contract and emitted zero script nodes. It now renders all values from useServerDocumentContext (head/body nodes and attributes). Matching SDK 58 documentation was read before using it. NativeWind also threw a colour-mode startup error when its late web stylesheet exposed media mode; the config uses supported class mode. The declared light appearance remains, with no new theme control or framework upgrade.

References: https://docs.expo.dev/router/migrate/sdk-57-to-58/ and https://docs.expo.dev/router/web/static-rendering/ .

## Verification

- PASS: 70 native component/model/service suites, 478 tests. Includes existing session/review coalescing, no demo approval and closed-upload reconciliation coverage.
- PASS: new entry/KYC behaviour coverage for activation versus OTP, full-code paste, cooldown, language changes without requests, duplicate request guard, late verification retirement, required/optional assets, missing rejection reason, submitted/unknown states, permission denial, failed-upload retry after refresh, switched-Driver picker isolation, server readback after reopen, unconfirmed submission and rejected required-image replacement.
- PASS: Driver typecheck and Expo lint, no warnings; git diff --check.
- PASS: production web export of 64 HTML route documents. Sign-in/KYC outputs include eight script nodes and eight stylesheet links each; baseline omitted scripts/styles. Export is not an Android device test.
- PASS: actual interactive Expo web preview at 390px and 1280px using local synthetic network responses. Email → OTP → rejected KYC → submitted readback; Hindi guidance, preserved names/reviewer text, disabled rejected resubmission, no horizontal overflow, 640px desktop content bound and no colour-mode error after supporting fix.
- Browser intercepted three local synthetic POSTs (request code, verify fixture code, bind fixture session); no real email, authentication, KYC upload, submission or approval was performed. Remaining writes were blocked. Prior private-preview storage/fetch restored; owned server/tab closed after QA.
- NOT RUN: physical Android/iOS keyboard/autofill, camera/gallery permission/upload, native rendering screenshots, real account sign-in/KYC, actual Admin approval or real screen-reader/fluent-language acceptance. Device tool reported Agent device access disabled. Native component tests and web screenshots do not certify these.

## Evidence

before-web-missing-assets.png shows the actual pre-fix unhydrated/unstyled web render, not a native baseline. Other screenshots show responsive web preview, with synthetic demonstration code 000000 only. Native before/after screenshots remain NOT RUN. No 10/10 usability certification is claimed.

## Manual device acceptance

1. Returning Driver: request code for registered email; paste the complete six digits, verify once. Change email and retry invalid/expired codes; check cooldown and no duplicate requests.
2. New Driver: open Fleet activation, paste 32 hex characters, then use the separate email OTP. Partial activation stays blocked. Switching language preserves draft without requesting another code.
3. KYC: deny camera/gallery permissions, retry, select image and interrupt connectivity. Unsaved preview must not become uploaded; refresh status before explicit retry. Do not submit a replacement just because an outcome is uncertain.
4. Restore/reopen same account: show server assets and decisions without inventing local previews. Switch Driver while a picker/upload is pending: no previous image or review reason crosses accounts.
5. Reject one required image. Show its actual reason beside it, replace it, then resubmit only the confirmed latest asset set. Submitted remains pending until independent Admin approval.
6. Verify English/Hindi and Kannada text, large text, small screen/keyboard, touch targets and assistive technology on the actual supported build.
