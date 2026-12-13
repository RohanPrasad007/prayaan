# Admin dashboard access and hosting audit — 6 December 2026

> Historical record — current status: [VT status](../status.md). Results, owners, paths and configuration below describe the recorded revision/date. Recheck current source and the release guide before executing old commands.

## Scope and result

Reviewed the admin web app, same-origin API proxy, platform API routes, database
RLS/functions, account provisioning, generated contract, local browser journeys,
and the Vercel release configuration. Access was previously expandable by any
platform owner to any verified VT account. [PR #300](https://github.com/LaKsHaY5280/vt/pull/300)
replaced that rule with the fixed four-person roster. [PR #301](https://github.com/LaKsHaY5280/vt/pull/301)
synced the resulting tree to the `staging` deployment branch.

## Authorization boundary

| Member                  | Verified email                       | Fixed role    |
| ----------------------- | ------------------------------------ | ------------- |
| Lakshay Goyal           | `lakshaygoyal5280@gmail.com`         | `SUPER_ADMIN` |
| Rohan Prasad            | `007rohanprasad@gmail.com`           | `ADMIN`       |
| Umra Niyaz              | `niyazumra3@gmail.com`               | `ADMIN`       |
| Shivendra Singh Kushwah | `shivendrasinghkushwah00n@gmail.com` | `ADMIN`       |

Migration `20261206011100_platform_fixed_roster.sql` was applied to the guarded
`vt-staging` database (`aqziacloliklfqxvtzjj`) in `tester` under
`akshaytester5280@gmail.com`. A read-back found exactly those four active
entries and zero legacy staff grants. The platform role function requires a
verified Better Auth account with one of those exact emails. Business ownership,
an old `platform_staff` grant, an unverified account, or a client-side role value
does not grant access. The API cannot add a fifth email or change the fixed
roles. Only the super admin can read audit/staff routes and pause or restore an
admin; the super admin cannot be deactivated through the API.

The web proxy forwards only the three needed Better Auth routes and the platform
API. It rejects OTP requests for non-roster email addresses and sets private
responses to `no-store`. The API and RLS remain the authority; the proxy and
hidden navigation are additional barriers.

## Verification evidence

- Guarded remote-safe API database suite: 10 files, 16 tests passed. It covers
  outsider denial even with a legacy grant, the two roles, two business records,
  case assignment and notes, idempotency replay, admin deactivation and
  restoration, and the immutable super-admin role.
- Admin Playwright: 4 browser journeys passed, including a non-roster OTP denial
  and mobile admin navigation.
- API/admin TypeScript checks, admin lint and production build, generated
  OpenAPI contract, environment coverage, and documentation links passed.
- The four roster accounts did not yet exist as verified VT accounts at the
  database read-back. A route-mocked browser pass is not a live OTP acceptance.

## Follow-up verification on 6 December

A second read of guarded `vt-staging` found four active roster entries and zero
verified VT accounts for those emails. The 10-file database suite passed all 16
tests again. The browser suite now passes seven journeys, including an Admin
adding a note and assignment, direct-URL denial for Super Admin pages, and the
Super Admin staff pause form. These browser actions use intercepted API
responses; the database suite independently verifies the corresponding API
role and mutation behavior. The admin web typecheck and lint pass.

The UI now labels audit access as Super Admin and blocks Admin users from
rendering the audit and staff pages even when they enter those URLs directly.
The API and database remain the authorization boundary.

## Hosting state and remaining release checks

`vt-admin-web` was created in the Akshay Vercel team
`akuma-lakshays-projects`, linked to `LaKsHaY5280/vt` on `main`, and configured
with root `apps/admin-web`, Next.js, Node 26, root `npm ci`, and
`npm run build:admin`. Its verified domains include
`vt-admin-web.vercel.app` and
`vt-admin-web-akuma-lakshays-projects.vercel.app`. Server-only
`VT_API_BASE_URL` points to the stable API staging-branch alias. The API Preview
`WEB_ORIGINS` keeps the Vendor origin and adds the admin production and staging
preview origins. Vercel's own login gate is off for this project so all four
members can use VT's OTP sign-in; platform data remains guarded by the API.

The team reached Vercel's free daily deployment limit
(`api-deployments-free-per-day`, more than 100). Both the matching API Preview
build and the admin project's first build were rejected. The first admin build
must be a Production deployment; later builds may be Preview. No admin URL is
live yet, and the current API alias serves an older revision.

After the limit resets, deploy the merged `staging` branch to `vt-api` Preview
and verify that its stable alias serves the new `/platform` contract. Then
deploy `vt-admin-web` from the matching `main` tree to Production. Confirm its
domain, API proxy, OTP sign-in for Lakshay, super-admin-only audit/staff routes,
admin access for the other three, outsider denial, case triage and audit entries.
Record deployment IDs and tested commit SHAs before calling the dashboard live.

## Open design limits

The dashboard records privileged API access and changes in `platform_audit`;
Better Auth owns the sign-in sessions, so the admin audit page does not yet show
a separate login event. Audit and internal-note retention periods are not set.
The overview has no durable HTTP error counter. Customer-visible case
resolution, document approval, payments, and bulk export remain outside this
dashboard's authorized scope.
