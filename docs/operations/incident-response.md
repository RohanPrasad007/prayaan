# Incident response

## Severity guide

| Severity | Example | Response |
| --- | --- | --- |
| SEV-1 | Cross-tenant exposure, compromised secret, irreversible corruption, broad outage | Immediate incident lead, containment, leadership/security notification |
| SEV-2 | Major workflow unavailable, auth outage, worker backlog threatening SLAs | Immediate owner response and mitigation |
| SEV-3 | Degraded optional integration or limited user impact | Prioritized investigation during support window |
| SEV-4 | Cosmetic/nonurgent defect with workaround | Normal backlog |

## First response

1. Confirm environment, impact, start time, release revision, and reporter.
2. Assign incident lead, communications owner, and technical owner.
3. Preserve request/job IDs and safe logs; do not paste secrets or personal data.
4. Contain: revoke leaked credentials, disable a provider/feature flag, stop one
   duplicate scheduler, or promote the previous healthy artifact as appropriate.
5. Protect data integrity before restoring optional functionality.
6. Communicate verified facts, impact, mitigation, and next update time.

## Diagnostic order

- Provider/project status and recent release/configuration changes
- `/health`, `/ready`, and application error rate
- Authentication/SMTP/rate-limit failures
- Database connectivity, pool saturation, locks, and migration ledger
- Worker heartbeat, outbox backlog, job leases/attempts
- Storage/realtime/provider-specific failures
- Client release, cookie/origin, offline queue, and contract mismatch

## Recovery

Verify affected user journeys, data reconciliation, backlog drain, and alert
recovery. A green health endpoint alone is insufficient. For ambiguous
idempotent claims or external effects, reconcile records before retrying.

## Post-incident

Within the agreed review window, record timeline, impact, root/contributing
causes, detection gaps, what worked, corrective actions with owners/dates, and
whether PRD/TRD/ADR/runbooks/tests must change. Focus on system improvement, not blame.
