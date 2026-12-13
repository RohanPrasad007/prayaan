# Driver Hindi/English localization coverage

[Implementation](https://trello.com/c/SLj2hXI9), [architecture](../architecture/driver-app-localization.md) and independent [Rohan QA](https://trello.com/c/mnygfja0). Inventory reviewed 12 December 2026.

The inventory covers **33 route/layout sources** and **24 shared component sources**. All app-owned copy uses the typed catalog or reviewed metadata/status/error presentation. Brand assets and the HTML metadata shell preserve technical/provider text. Business records, IDs, names, addresses, plates, phones and supplied statements remain verbatim. Fixed checklist/help/permission registries and API system-notification templates are checked separately.

Every row is implementation coverage, not a claim that every visual/device state has been exercised. Controlled native render tests cover representative dashboard, sign-in/draft, shipments, pickup, pooled-stop and notification journeys, plus shared input/font/error/template cases. Existing quantity, delivery, KYC, history/incident, outbox and authorization regressions remain in the full Driver suite. Small-screen, large-font, TalkBack, OS permission and real full-device journey evidence is pending in Rohan's QA card.

| Source                                            | Translation/presentation call sites | Acceptance boundary                                                                  |
| ------------------------------------------------- | ----------------------------------: | ------------------------------------------------------------------------------------ |
| `app/(app)/(tabs)/_layout.tsx`                    |                                   0 | Shared/pure layout or env/business-derived content; reviewed; independent QA pending |
| `app/(app)/(tabs)/alerts.tsx`                     |                                  31 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `app/(app)/(tabs)/index.tsx`                      |                                 122 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `app/(app)/(tabs)/profile.tsx`                    |                                  47 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `app/(app)/(tabs)/shipments.tsx`                  |                                  10 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `app/(app)/_layout.tsx`                           |                                   8 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `app/(app)/help.tsx`                              |                                  83 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `app/(app)/history/[id].tsx`                      |                                  50 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `app/(app)/history/index.tsx`                     |                                  26 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `app/(app)/incident/[id].tsx`                     |                                  35 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `app/(app)/incident/report.tsx`                   |                                  41 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `app/(app)/kyc.tsx`                               |                                  95 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `app/(app)/permissions.tsx`                       |                                  36 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `app/(app)/shipments/[id].tsx`                    |                                  55 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `app/(app)/sos.tsx`                               |                                  23 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `app/(app)/sync.tsx`                              |                                  79 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `app/(app)/trip/active.tsx`                       |                                  93 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `app/(app)/trip/checklist.tsx`                    |                                  62 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `app/(app)/trip/delivery-otp.tsx`                 |                                  27 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `app/(app)/trip/documents.tsx`                    |                                  13 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `app/(app)/trip/evidence.tsx`                     |                                 115 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `app/(app)/trip/eway-bill.tsx`                    |                                  17 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `app/(app)/trip/navigation.tsx`                   |                                  15 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `app/(app)/trip/pickup.tsx`                       |                                  60 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `app/(app)/trip/pooled.tsx`                       |                                  59 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `app/(app)/trip/quantity.tsx`                     |                                  87 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `app/(app)/trip/summary.tsx`                      |                                  34 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `app/(auth)/_layout.tsx`                          |                                   0 | Shared/pure layout or env/business-derived content; reviewed; independent QA pending |
| `app/(auth)/sign-in.tsx`                          |                                  32 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `app/+html.tsx`                                   |                                   0 | Shared/pure layout or env/business-derived content; reviewed; independent QA pending |
| `app/+not-found.tsx`                              |                                  10 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `app/_layout.tsx`                                 |                                   0 | Shared/pure layout or env/business-derived content; reviewed; independent QA pending |
| `app/index.tsx`                                   |                                  16 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `src/components/feedback/ConfirmationDialog.tsx`  |                                   4 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `src/components/feedback/EmptyState.tsx`          |                                   0 | Shared/pure layout or env/business-derived content; reviewed; independent QA pending |
| `src/components/feedback/ErrorState.tsx`          |                                   5 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `src/components/feedback/OfflineBanner.tsx`       |                                   6 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `src/components/feedback/RecoveryDialog.tsx`      |                                   8 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `src/components/LanguageSelector.tsx`             |                                   0 | Shared/pure layout or env/business-derived content; reviewed; independent QA pending |
| `src/components/layout/Header.tsx`                |                                   1 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `src/components/layout/ScreenWrapper.tsx`         |                                   0 | Shared/pure layout or env/business-derived content; reviewed; independent QA pending |
| `src/components/trip/LoadItemFields.tsx`          |                                  12 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `src/components/trip/OpenStreetMap.tsx`           |                                  13 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `src/components/trip/ShipmentContactCard.tsx`     |                                   8 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `src/components/trip/TripGuidance.tsx`            |                                   0 | Shared/pure layout or env/business-derived content; reviewed; independent QA pending |
| `src/components/trip/TripIncidentHistory.tsx`     |                                  11 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `src/components/trip/TripLocationContext.tsx`     |                                   8 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `src/components/trip/WeightMeasurementFields.tsx` |                                   6 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `src/components/ui/Badge.tsx`                     |                                   0 | Shared/pure layout or env/business-derived content; reviewed; independent QA pending |
| `src/components/ui/Button.tsx`                    |                                   0 | Shared/pure layout or env/business-derived content; reviewed; independent QA pending |
| `src/components/ui/Card.tsx`                      |                                   0 | Shared/pure layout or env/business-derived content; reviewed; independent QA pending |
| `src/components/ui/Divider.tsx`                   |                                   0 | Shared/pure layout or env/business-derived content; reviewed; independent QA pending |
| `src/components/ui/LoadingIndicator.tsx`          |                                   0 | Shared/pure layout or env/business-derived content; reviewed; independent QA pending |
| `src/components/ui/OTPInput.tsx`                  |                                   4 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `src/components/ui/PrayaanBrand.tsx`              |                                   0 | Shared/pure layout or env/business-derived content; reviewed; independent QA pending |
| `src/components/ui/QuantityCounter.tsx`           |                                   4 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
| `src/components/ui/TextInput.tsx`                 |                                   2 | Catalog/metadata wired; guard checked; independent visual/device QA pending          |
