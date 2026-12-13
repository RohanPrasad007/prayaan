# Source-of-truth map

| Question                     | Authority                                                                           |
| ---------------------------- | ----------------------------------------------------------------------------------- |
| Product goals/scope          | `docs/product/PRD.md`                                                               |
| Technical constraints        | `docs/technical/TRD.md`                                                             |
| Architecture decision        | Accepted, non-superseded ADR plus current code                                      |
| Workspace dependency/version | Root `package.json` and `package-lock.json`                                         |
| App command                  | App manifest, exposed through root scripts where available                          |
| HTTP route/payload           | Route source + `docs/api/endpoint-reference.md` + OpenAPI                           |
| Auth/session behavior        | Better Auth config, auth architecture, tests                                        |
| Database schema              | Ordered SQL migrations and replayed database                                        |
| Table purpose                | Database schema catalogue, subordinate to migrations                                |
| Tenant access                | Route guards, grants/RLS migrations, denial tests                                   |
| Client route                 | Framework route tree in the application                                             |
| Environment name             | Checked-in `.env.example`; value lives in local/provider secret store               |
| Deployment                   | Current `vt-*` provider project configuration, release record, and `docs/status.md` |
| Historical decision/evidence | Archive plus dated audits/results/changelogs, never current authority by themselves |

When sources disagree, stop and resolve the conflict in the same change rather
than choosing whichever document supports the desired implementation.

For the current PR #420 pilot use [pooled freight](../domain/pooled-freight.md),
[ADR 0015](../decisions/0015-two-order-platform-priced-pooling.md), and
[status](../status.md). Route source, schema and migrations win over older
handoffs when behavior changed; resolve the documentation in the same change.
A historical provider success is not proof of current credentials, quota or access.
