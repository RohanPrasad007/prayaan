# Email branding verification — 12 December 2026

Implementation [card](https://trello.com/c/XRjP4gfD); independent [Rohan QA](https://trello.com/c/hP70WDdO) remains in Review.

## Implemented behavior

All active SMTP senders were inspected: `email-otp-delivery.ts` serves all four
apps and action confirmations; `milestone-email.ts` sends the five shipment
milestones. Both now use the same resolved product for applicable subject,
plain text, HTML/preheader and structured From display name. Milestones remain
plain text. SMTP mailbox/authentication and Message-ID domain are unchanged.
[The contract](../architecture/app-branding.md#email-product-contract-12-december)
defines precedence, fallback and validation. Recipient membership, queue
idempotency, expiry, purpose and retry code were not changed.

The legacy hosted smoke runner now resolves configured branding, honors inherited
brand fields, and matches exact recipient, purpose and subject. It scans the
latest 20 matching messages and retains the timestamp guard. No OTP values are
logged. This change does not certify the historical runner's other routes;
its broader journey was not run for this task.

## Local evidence

- API unit suite: 411 tests across 75 files; all passed.
- Email HTTP response wrapper: 3 tests passed, covering successful cookie/response and awaited send failure reporting.
- API TypeScript build passed.
- Python branding/handoff suites: 22 tests passed, including brand overrides, accidental mismatch rejection, strict recipient/purpose matching and existing archive/security checks.
- Environment inventory, docs links and handoff schema/role checks passed.
- New **sign-in**, **action confirmation** and **e-POD/status** messages reached the configured Gmail sender's own inbox. Verification matched unique returned Message-IDs, exact recipient, subject/purpose, rendered sender display and product copy. Credentials, addresses, message IDs and codes were withheld from logs.
- Local API `.env` now sets APP_NAME=Prayaan; both optional overrides are blank. No inherited brand variables were present in the verification shell. Fresh sender processes and a fresh worker module loaded that configuration.
- No local API or worker process was running to restart. Automatic approval review rejected starting a background API process. The worker was imported without running/draining shared queues. This is not evidence of a persistent API/worker restart or a hosted deployment.
- Rebuilt `project-VT/output/vt-full-local-env-handoff-2026-12-12-r2.zip`: seven AES-256 files, 91 variables. Verification matched current local configuration and read-only canonical owner/runtime roles. Password is stored separately with current-user DPAPI; no plaintext secrets were added to Git or Trello.

The real mail probe uses synthetic codes and `CONTROLLED-EMAIL-TEST` shipment
references through the actual sender functions. It creates no authentication
challenge, business/customer row or queued job. Receipt proves templates and
SMTP transport to this one mailbox, not authenticated app journeys, external
recipient deliverability or real milestone processing. The prior email-auth
fixture's unrelated offer-acceptance failure was not reused or represented as
successful end-to-end authentication evidence.

## Repeat safely

Install the handoff tooling requirements from `scripts/requirements-env-handoff.txt` if needed. Normal tests never send mail:

```powershell
npm run test:api:unit
npm run email:brand:test
npm run env:handoff:test
npm run email:brand:check
npm run build:api
```

The opt-in probe sends exactly three messages to the configured Gmail self inbox
only; it first verifies IMAP access and refuses a different From mailbox:

```powershell
npm run email:delivery:check
```

It uses actual local/process-inherited settings. Do not use customer jobs or
change sender credentials to test display names. Old inbox messages retain their
old content. A failed provider check prints a generic failure without private
provider output.

## Remaining independent acceptance

Rohan checks fresh Vendor/Fleet/Driver/Admin sign-in, controlled action and
shipment journeys, correct authenticated order links and the actual API/worker
process restart in the QA card. Hosted alignment/rebuilds remain part of the
13 December release gate; no Vercel changes were made here. These boundaries
must remain visible when the implementation card is marked Done.
