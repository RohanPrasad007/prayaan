# ADR 0005: fresh VT deployments

**Status:** Accepted

The separate preview/production requirement below is superseded by
[ADR 0007](0007-one-vt-release-target.md). VT currently uses one release target.

## Context

Imported repositories referenced prior projects and hostnames with unknown
configuration, ownership, credentials, and release state.

## Decision

Provision new independently deployable projects under `vt-*` names. Legacy
projects, URLs, roots, and environment values are not migration inputs. Local
defaults use loopback; hosted origins enter through environment configuration.

## Consequences

The fresh `vt-*` projects now exist. Their existence alone does not prove a
connected client journey or launch readiness. Secrets, release records, smoke
tests, and rollback artifacts are required for each deployable unit. The
separate preview/production stack requirement from the original decision is
superseded by [ADR 0007](0007-one-vt-release-target.md); the
[status page](../status.md) records current evidence.
