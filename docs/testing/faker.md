# Faker fixtures and local mock data

VT uses Faker 10.6.0 in the driver, fleet owner, and vendor apps. Each app has a
small `mockFaker(key)` helper that creates a fresh `en_IN` generator from a
stable key. Adding or reordering records therefore does not change the values
of existing records. Use a fixed date range or explicit `refDate` for any new
generated timestamp; Faker's relative dates otherwise depend on the current
clock.

The vendor catalogue test factory at
`apps/vendor-web/src/test/fixtures/catalogue-factory.ts` uses its own fixed
seed and reference instant. MSW uses that factory to make contract-shaped
catalogue responses.

## Runtime mock scenarios

The local mock repositories also use Faker for incidental data. Vendor
profiles generate supplier contacts, email addresses, phones, and street
addresses. Product cards derive seller names from those profiles and generate
descriptions where the scenario has none. Driver shipment manifests generate
contact names and street addresses. Fleet owner profiles generate email and
street addresses. These values are produced on first initialization or reset;
existing local storage is not overwritten automatically.

Keep the scenario fields that exercise business behavior explicit: IDs and
cross-record references, the primary vendor mock login email and phone,
driver test credentials, prices and quantities, statuses, route and document
relationships, and event chronology. Do not use random values to decide a
payment result, KYC decision, assignment eligibility, or other state change.
Supplier-generated email addresses use the reserved `example.test` domain.
Generated contact phones are mock-only and must not be used for SMS delivery.

Web mock repositories run in isolated tests; shipped fleet and vendor builds
reject local/mock mode. The Driver registry also binds live API adapters; exported mock classes do not select a runtime mock mode. Its local Help draft and SQLite outbox support recovery rather than fabricated API success.
No connected API request should fall back to Faker data after an error.

## Verification

Run `npm run deps:check`, the three app typechecks and test suites, and their
builds or web export after changing these factories. When adding a new
scenario, verify that all referenced IDs exist and that its fixed states
still exercise the intended journey.
