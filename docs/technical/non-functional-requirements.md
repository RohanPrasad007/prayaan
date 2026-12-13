# Non-functional requirements

## Security and privacy

- NFR-SEC-01: Unauthenticated or unrelated actors cannot read or mutate protected data.
- NFR-SEC-02: Privileged credentials never ship to clients or logs.
- NFR-SEC-03: Sensitive media is private and access is short-lived and authorized.
- NFR-SEC-04: OTP, cookie, and auth abuse paths are rate-limited and observable.
- NFR-SEC-05: Data collection, telemetry, retention, and external sharing use the
  minimum necessary data and an approved purpose.

## Reliability and consistency

- NFR-REL-01: Important mutations are atomic and idempotent where retry is expected.
- NFR-REL-02: Worker overlap or retry cannot silently duplicate business effects.
- NFR-REL-03: Offline driver actions are persisted, replayable, and conflict-visible.
- NFR-REL-04: Migration and release procedures preserve forward compatibility and recovery.
- NFR-REL-05: Canonical server state is refreshable after every mutation or signal.

## Performance and scale

- NFR-PERF-01: API latency/error baselines are measured per route class before SLA claims.
- NFR-PERF-02: Growing operational lists require reviewed indexes and bounded pagination. Current complete reference-category/commodity lists are a deliberate finite-taxonomy exception; they must not become an unbounded operational-history endpoint.
- NFR-PERF-03: Database pools and worker batches are bounded per instance.
- NFR-PERF-04: Media processing enforces type, byte, pixel, and time/memory limits.
- NFR-PERF-05: Client bundles avoid server-only dependencies and unnecessary route payloads.

## Accessibility and usability

- NFR-A11Y-01: Web targets WCAG 2.2 AA.
- NFR-A11Y-02: Native critical flows work with screen readers and large touch targets.
- NFR-UX-01: Simulation, pending sync, conflict, and destructive impact are explicit.
- NFR-UX-02: Error recovery gives a safe next action without losing user-entered data.

## Maintainability

- NFR-MNT-01: One root install and documented workspace commands reproduce the
  required verification; PRs record local results while Actions is disabled.
- NFR-MNT-02: Boundaries remain typed and contracts deterministic.
- NFR-MNT-03: Behavior changes update tests and authoritative docs together.
- NFR-MNT-04: Material cross-system decisions are recorded as ADRs.
- NFR-MNT-05: Archived evidence cannot masquerade as current operational truth.

## Observability

- NFR-OBS-01: Requests/jobs carry safe correlation identifiers.
- NFR-OBS-02: Health, readiness, worker heartbeat, backlog, failures, and saturation are visible.
- NFR-OBS-03: Logs and alerts distinguish optional provider degradation from core outage.

These requirements become measurable SLOs only after the team captures preview
and production baselines and assigns an owner/error budget.
