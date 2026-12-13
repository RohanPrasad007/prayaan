# ADR 0003: SQL migrations are schema authority

**Status:** Accepted

## Context

The schema contains constraints, partial indexes, roles, grants, policies,
triggers, and functions that cannot safely be inferred from application types.

## Decision

Ordered SQL in `infra/database/migrations` is the sole schema authority.
Applied files are checksum-verified and immutable. ORM/type representations may
support queries but do not generate migrations.

## Consequences

Every schema change needs replay, RLS/grant review, DB integration tests, and a
release compatibility plan. Drift is resolved with forward migrations.
