# VT

VT is a logistics and B2B commerce monorepo containing the vendor web app,
fleet-owner web app, internal admin dashboard, driver app, API, database migrations, workers, and shared
operational tooling.

Start with the [complete project documentation](docs/README.md). It contains
setup, architecture, application, API, database, testing, security, deployment,
and operations guidance. Maintained documentation lives only under `docs/`.

Quick start: install Node 26 and npm 11, run `npm ci`, copy the required
`.env.example` files, and start a workspace with one of `npm run dev:api`,
`npm run dev:vendor`, `npm run dev:fleet`, `npm run dev:admin`, or
`npm run dev:driver`.

## Copyright

Copyright © 2026 Lakshay Goyal, Rohan Prasad, Shivendra Singh Kushwah, and
Umra Niyaz. All rights reserved for the original VT project code and
documentation. VT continues the team's earlier project under its current
name; the name change does not create a separate project or reset its history.
Third-party components retain their own copyright and license notices.

| Rights group member     | Public contact                     |
| ----------------------- | ---------------------------------- |
| Lakshay Goyal           | lakshaygoyal5280@gmail.com         |
| Rohan Prasad            | 007rohanprasad@gmail.com           |
| Shivendra Singh Kushwah | shivendrasinghkushwah00n@gmail.com |
| Umra Niyaz              | niyazumra3@gmail.com               |

VT is **not open source**. No license to copy, modify, redistribute, host, or
commercially use original VT material is granted by publishing this repository.
Applicable law, GitHub's public-repository terms, and any separate written
permission or hackathon terms still apply. Contact the four rights holders for
permission beyond those terms.

A new VT member may join only after **all four current members—Lakshay Goyal,
Rohan Prasad, Shivendra Singh Kushwah, and Umra Niyaz—agree in writing**.
Ownership and economic shares are determined by each member's documented
contribution and impact, then recorded in a signed agreement; this notice
does not assign fixed or equal percentages. Repository access, a commit, or a
role assignment does not by itself confer copyright ownership. See the
[rights and publication policy](docs/legal/project-rights-and-publication.md)
for the approval record, contribution rules, and pre-publication checks.

Current behavior: [pooled-freight workflow](docs/domain/pooled-freight.md).
For a complete demo, follow the [account-to-delivery guide](docs/testing/pooling-account-to-delivery.md)
and check [dated implementation status](docs/status.md) before claiming readiness.
