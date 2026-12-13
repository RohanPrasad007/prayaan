# Security

**Admin remediation — 11 December:** [the remediation report](../operations/admin-remediation-2026-12-11.md) supersedes the earlier warning. Migration 177 preserves and disables the five extra grants and enforces the four-email/role invariant. The website now has session-safe recovery, exact uncertain retries, a Review Desk, linked records and bounded operations. Four active roster entries does not imply four enrolled verified identities: normal staff OTP and hosted acceptance remain independent.

Current 11 December [infrastructure bridge](../operations/prayaan-infra-cutover.md): canonical ledger/runtime/worker names use Prayaan; legacy role/view/locks/Vault entries remain for rolling compatibility. Storage copy is verified, but writer cutover and old-resource retirement await the coordinated 13 December hosted release.

## Trust boundaries

- Browsers and mobile devices are untrusted clients.
- The Express API is the public authorization boundary.
- `prayaan_api` is the restricted request-path PostgreSQL role; owner access is
  reserved for trusted system work.
- Service-role storage keys, SMTP credentials, provider tokens, auth secrets,
  database URLs, and activation peppers are server-only.

## Authentication and sessions

Better Auth owns email OTP identity and signed sessions. Production requires
SMTP delivery and must not use console OTP. Browser requests use credentialed
cookies and exact configured origins. Native clients retain the signed cookie
in their session adapter; they do not replace it with a Supabase JWT.

## Authorization

API routes verify business membership/capability or driver binding before
domain work. PostgreSQL RLS then enforces actor and participant boundaries with
transaction-local identity. Sensitive media is private and accessed by short-
lived signed URLs after authorization.

## Required practices

- Validate external input and reject unknown state transitions.
- Use idempotency keys and transactional writes for retried mutations.
- Keep secrets out of Git, logs, client bundles, screenshots, fixtures, and PRs.
- Use least-privilege provider roles and keep credentials scoped to the single
  VT release target. Use disposable credentials for isolated test fixtures.
- Keep CORS and Better Auth trusted origins synchronized.
- Only independent rostered Admins approve Driver/Vehicle entities after current document reviews. Retired self-approval endpoints return 410; legacy DEMO grants no access. Human review and simulated e-way records are nonofficial.
- Review dependency and CI changes as supply-chain changes.
- Rotate compromised credentials immediately and investigate access logs.

Security-sensitive changes require API and database tests plus explicit review
of authentication, authorization, tenant isolation, logging, and failure mode.

## Receipt and correction trust boundaries

[Current pooled freight](../domain/pooled-freight.md) keeps seller permission,
receiver receipt and buyer account confirmation separate. No UI state, local
photo, exact scale weight or generated code authorizes a missing server step.
Receipt readiness is a boolean-only security-definer projection limited to
participating buyers/Drivers; media RLS remains private. Corrections preserve
original values, require a reason/revision and do not give Drivers Fleet review
rights. Client session restoration must reject late old-account responses and
must not treat network failure as a new KYC submission requirement.
