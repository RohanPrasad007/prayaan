# ADR 0002: Better Auth plus API guards and PostgreSQL RLS

Implementation update11 December: canonical restricted runtime is now prayaan_api.
The former role remains compatible until hosted release acceptance. The same
owner/runtime separation and RLS decision remains in force; see the
[infrastructure bridge](../operations/prayaan-infra-cutover.md).

**Status:** Accepted

## Context

VT needs email OTP sessions, business/driver roles, participant isolation, and
defense against route or query mistakes. Supabase hosts data/storage but does not
define VT business identity.

## Decision

Better Auth owns identity/session records. The API resolves membership,
capability, ownership, and driver binding. Ordinary request queries use the
restricted `vt_api` role with transaction-local actor identity and RLS.
Supabase Auth is not introduced.

## Consequences

Auth, application authorization, and RLS must be tested together. The owner
connection is limited to trusted system work. Native clients retain Better Auth
sessions; Supabase tokens do not replace them.
