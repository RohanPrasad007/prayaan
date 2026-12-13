# Fleet freight display verification — 11 December 2026

Implementation: [Fleet quote/estimate detail](https://trello.com/c/ivPmCIBw).
The [architecture](../architecture/fleet-freight-display.md) records why the
current `/quotes` tariff page supersedes the original PLACED/CONFIRMED bid form.

Focused mapper/summary/detail tests cover exact integer paise, amounts beyond
safe JavaScript integers, fractional/negative/unsafe-number rejection,
stale/unavailable suppression of old nested/formatted totals, conflicting nested
amounts, all four statuses, truthful reference/accepted copy and `/quotes` link.
The actual detail route is mounted with its business-scoped Query read, not
just the summary in isolation. Existing `/quotes` tests continue to require the
approved tariff/job-list flow with no mandatory bid.

No API/schema/env/dependency change. Local tests use controlled API responses;
they are not live bank settlement, hosted or independently signed-in acceptance.
The API's earlier exact-amount/runtime-RLS evidence remains in the
[transport projection record](transport-request-freight-2026-12-11.md).

## Rohan independent QA

Final local verification: 412 Fleet tests across 65 files passed; Fleet
typecheck/lint (zero errors/warnings), production Next build and 249-document
link checks passed. An old missing-price em-dash assertion was updated to the
explicit unavailable state before the final green suite. Secret/diff checks
accompany the commit. No shared database writes were needed.

Use matching API/Fleet main and a controlled Fleet-owned or eligible pool job.
Compare the actual API string paise/status/source with detail and list display.
Check accepted versus reference copy, nonzero paise and large exact amounts with
controlled fixtures; no rounding or disagreement with the displayed total.
Retained stale/unavailable data must not advertise an old price or zero; refresh
and current Buyer approval recover a usable amount. Check valid breakdowns,
mobile width, keyboard link to VT freight pricing and back to jobs. Accepting a
price must not be described as paid. Preserve selected-business/account isolation
and current dispatch gates. Record revisions, target, actor/business, sanitized
amount/status responses and expected/actual screenshots. Hosted checks remain
deferred to 13 December 2026.
