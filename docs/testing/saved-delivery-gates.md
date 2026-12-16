# Saved delivery gates

## Problem and scope

The reported delivery dropdown was empty despite previously saved locations. Read-only inspection found confirmed Vadodara delivery locations still stored. The exact business selected in the original screenshot was not identified, so the original empty response is not proven to have a single cause.

Confirmed code gaps addressed:

- Profile's Saved Gates library always opened Pickup, even in the Buyer workspace. It now opens Delivery for Buyers and Pickup for Sellers; both tabs remain available and retain separate drafts.
- Checkout did not pass its buyer business to the destination selector. Catalogue checkout and negotiated checkout now pass that scope explicitly to the saved-gate picker.
- The picker fetched only on mount/scope changes or after its own save. Returning from saving in another tab could leave a stale empty list. It now reloads on window focus and has a Refresh action even when the initial response succeeded but was empty.

Existing same-business, same-purpose, confirmed-location filtering remains. No existing pickup gate is relabelled as delivery, no location is automatically selected or duplicated, and no database records were changed.

## Verification

- Full Vendor suite: 122 files / 923 tests passed.
- Focused location, destination selector, negotiated checkout and checkout suites: 41 tests passed.
- Vendor typecheck and lint passed.
- Tests cover Buyer default, retained separate drafts, explicit buyer scope, selecting an existing confirmed gate without a mutation, refocus refresh, and manual refresh of an empty list.
- Authenticated browser reproduction was unavailable because the shared preview browser was signed out. Live multi-account acceptance remains to be checked.

## Manual acceptance

1. Select the Buyer business and open `/profile?setup=gates`. Delivery / unloading should be selected. Confirm the business name before saving.
2. Existing confirmed delivery locations should appear as cards. A pickup-only location should appear only under Pickup / loading.
3. Save a new Delivery location with its actual entrance pin and confirmation. Leave existing location types unchanged.
4. Open checkout or Trade Chat's negotiated order dialog for that Buyer. Select the saved location; its city, address and confirmed location/version should populate without geocoding or entering coordinates again.
5. Leave the dialog open, save another delivery gate for the same business in another tab, then return. The list should reload. Refresh should also reload a previously empty list without discarding the address draft.
6. Switch businesses. Locations belonging to the previous business must not appear. Switch back and verify its saved locations remain available.
7. Select the Seller workspace and reopen Saved Gates. Pickup / loading should be selected; Delivery remains accessible separately.
