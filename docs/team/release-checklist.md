# Release checklist

VT currently has one connected release target. `staging` is a Git and Vercel
Preview mechanism for that target, not a separate production database. Use the
[current status](../status.md) and [deployment guide](../deployment/README.md)
before each release decision.

## Before deployment

- [ ] Scope and acceptance criteria match PRD/TRD or an approved decision.
- [ ] Required tests, migrations, contract, environment templates, and docs are updated.
- [ ] Clean install and affected local checks pass.
- [ ] Security/privacy/accessibility review is complete for the change risk.
- [ ] Migration order, compatibility, observability, and rollback are documented.

## Protected target verification

- [ ] The existing `vt-*` project uses Node 26 and the correct root/build command.
- [ ] Secrets and origins name the single guarded VT target; no legacy or second database URL is used.
- [ ] Migrations were applied from a trusted operator environment.
- [ ] Health, readiness, OpenAPI, auth, and role-specific smoke pass.
- [ ] One affected read/mutation and worker effect pass.
- [ ] Web browser cookie/CORS or native device behavior is verified as applicable.
- [ ] Simulation labels and disabled integrations behave honestly.

## Opening the target to users

- [ ] The exact verified artifact/revision is identified.
- [ ] The release owner reviewed recorded local verification for the exact revision, including affected app, API, database, browser, Android, secret-scan, and docs checks; every skipped check has an explicit risk decision. Recheck Actions/branch protection; disabled workflows were a dated budget finding.
- [ ] Connected vendor, fleet, and Android journeys pass on this revision.
- [ ] Backup/recovery and previous-artifact rollback are ready.
- [ ] Release owner, monitoring window, and incident contacts are assigned.
- [ ] Post-opening smoke and metrics/log checks are scheduled.

## After release

- [ ] Critical journey and worker heartbeat are healthy.
- [ ] Error rate, latency, DB pools, outbox/job backlog, and provider failures are normal.
- [ ] Release record captures revision, migrations, config changes, evidence, and issues.
- [ ] Temporary flags/workarounds have owners and removal dates.

## Two-order pilot acceptance

- [ ] All clients/API use the recorded revision and migrations through `20261210016400` (verify the current migration ledger before each release).
- [ ] Buyer accepts cargo-share/road-distance freight; no Fleet bid is required.
- [ ] One travelling assignment gains one ready pickup from a valid server preview.
- [ ] Uploaded GPS, road geometry, independent weight/volume, compatibility and
      deadlines pass without owner-entered detour inputs.
- [ ] Each seller authorizes pickup; each drop saves quantities and READY cargo/
      signed-proof media before its buyer receipt code is issued/verified.
- [ ] Verification survives reload; both Buyers separately sign off.
- [ ] Race/retry, role isolation, offline pending evidence and correction bounds
      are tested. Fleet review UI gaps are recorded, not bypassed.
- [ ] Inbox/native/hosted/push checks are observed or marked unverified; follow
      the [full journey](../testing/pooling-account-to-delivery.md).
