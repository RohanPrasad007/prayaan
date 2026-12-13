# VT Driver App — Changelog

> Historical record — current status: [VT status](../../status.md). Results, owners, paths and configuration below describe the recorded revision/date. Recheck current source and the release guide before executing old commands.

> Historical/dated record. Use [current status](../../status.md)
> and the current workflow for present behavior; old observations are not fresh acceptance.

Historical implementation log for the imported driver app. Version labels,
paths, mock accounts, and test claims below describe earlier checkpoints,
not the current Android release. Start with the [development reference](development-reference.md)
and [current VT status](../../status.md).

## Current correction — 4 December 2026

The earlier local e-way repository never downloaded a file or verified an
official document. It fabricated a cache URI and opened a sample PDF. The
current screen states that VT has no official e-way bill integration; the
repository, sample certificate, and fake offline action were removed. The
historical entries below record the earlier implementation, not current
behavior.

## [1.2.0] - Version 1.2 Driver Sign-In and Simulated OTP (D02)

### Added

- Implemented complete, interactive driver authentication flow on `app/(auth)/sign-in.tsx` (D02):
  - 10-digit Indian mobile number validation (`/^[6-9]\d{9}$/`) with live inline format feedback.
  - One-tap quick selector cards for rapid testing:
    - Rajesh Kumar (`9876543210` • KYC Approved)
    - Suresh Patel (`9876543211` • KYC Pending)
    - Unknown Driver (`9999999999` • Rejection Test)
  - Strict rejection of unregistered mobile numbers (`ERR_DRIVER_NOT_FOUND`) with clear in-cab guidance to contact fleet operations.
  - Simulated OTP challenge dispatch clearly labeled with `SIMULATED LOCAL CHALLENGE (NO SMS SENT)` and display of masked recipient mobile.
  - Active 30-second live resend countdown timer with dynamic button state management (`RESEND IN 29s` $\rightarrow$ `RESEND READY`).
  - One-tap "⚡ AUTO-FILL 123456" helper button alongside 6-digit `OTPInput`.
  - Multi-attempt validation tracking: decrements remaining attempts on incorrect code entry, displays attempts remaining, highlights cells with Crimson error state, and locks out if attempts reach zero.
  - Clean "← CHANGE NUMBER" return action allowing phone re-entry without reloading the app.
  - Immediate KYC-gated session routing via `useAuthStore.resolveSession()` upon successful verification:
    - Rajesh Kumar $\rightarrow$ `/(app)/(tabs)` (Dashboard D04)
    - Suresh Patel $\rightarrow$ `/(app)/kyc` (KYC Status D24)
- Enhanced `MockLocalAuthRepository` with in-memory challenge state tracking:
  - Tracks challenge ID, expiration (5 minutes), and attempts remaining (3 max).
  - Returns structured `ERR_INVALID_OTP` with remaining attempt count.
  - Enforces `ERR_CHALLENGE_EXPIRED` and `ERR_ATTEMPTS_EXCEEDED` boundaries.
- Verified TypeScript compilation passing cleanly (`npx tsc --noEmit` exited with 0 errors).

## [1.1.0] - Version 1.1 App Initialization and Session Resolution (D01)

### Added

- Created reactive central authentication store `src/stores/useAuthStore.ts` bridging `IAuthRepository` and `IDriverRepository` with Zustand:
  - `resolveSession()`: Deterministic multi-stage state machine validating session existence, expiration, driver profile existence, account duty/suspension status, and KYC gating.
  - `signOut()`: Safely terminates the driver session in persistent storage and resets in-memory credentials.
  - `clearCorruptSession()`: Automatically purges invalid or orphaned local session tokens.
- Re-architected root screen `app/index.tsx` (D01) into a zero-flash session resolution gate:
  - High-contrast Highway Earth in-cab splash screen with "SW" emblem and telematics status indicator.
  - 600ms minimum dwell policy eliminating screen flashing or transient exposure of unauthenticated routes.
  - Deterministic automatic routing via `router.replace(targetRoute)`:
    - Route to `/(app)/(tabs)` (D04 Dashboard) for authenticated, KYC-approved drivers (Rajesh Kumar).
    - Route to `/(app)/kyc` (D24 KYC Verification Status) for pending KYC drivers (Suresh Patel).
    - Route to `/(auth)/sign-in` (D02 Sign-In) for signed-out or expired sessions.
  - Dedicated in-cab suspension safety card with direct helpline routing (D18) if an account is suspended or blocked.
  - Recoverable error UI (`ErrorState`) with "RETRY SESSION RESOLUTION" and "PROCEED TO SIGN-IN" fallbacks in case of unexpected storage failure.
- Updated `app/(app)/kyc.tsx` (D24) with an interactive driver status summary and a "SIGN OUT / SWITCH DRIVER ↺" action to ensure seamless testing transitions between Rajesh Kumar and Suresh Patel.
- Connected `app/(auth)/sign-in.tsx` to `useAuthStore.resolveSession()` upon OTP verification, honoring KYC gating immediately upon login.
- Connected `app/(app)/(tabs)/profile.tsx` to `useAuthStore.signOut()`.
- Verified all 5 resolution pathways (Approved, Pending KYC, Signed Out, Expired, Corrupted) via isolated headless verification suite.
- Clean TypeScript compilation with 0 errors (`npx tsc --noEmit`).

## [0.5.0] - Version 0.5 Local Persistence and Demo Environment

### Added

- Configured application demo boundaries and latency simulation in `src/constants/config.ts` (`APP_CONFIG`, `DEMO_OTP: '123456'`, 200ms simulated async network latency).
- Authored repeatable baseline seed dataset in `src/storage/seedData.ts`:
  - Seeded vehicles: Tata Prima 5530.S (`MH 12 Q 4482`), Ashok Leyland 2820 (`MH 14 AB 1109`).
  - Seeded drivers: Rajesh Kumar (`9876543210`, Approved KYC, On Trip) and Suresh Patel (`9876543211`, Pending KYC).
  - Seeded realistic shipments: Nashik APMC to Pune Hadapsar (`SHP-2026-001`) and Hadapsar Steel to JNPT Port (`SHP-2026-002`).
  - Seeded active trip: `TRP-2026-00482` with 3 sequential milestones along the NH44 corridor.
  - Seeded official E-Way Bill: `DOC-EBN-001` (EBN `5410 9822 1094`).
  - Seeded FASTag and logistics alerts in notifications queue.
  - Pre-authenticated default session for Rajesh Kumar.
- Built durable persistence manager in `src/storage/storageManager.ts`:
  - Namespaced keys (`@vt:v1:*`) with type-safe retrieval, storage, and removal.
  - Deterministic reset mechanism (`resetToInitialSeed()`) restoring initial seed data.
  - Automatic first-launch initialization check in `initializeStorage()`.
- Implemented concrete mock local repositories in `src/repositories/local/`:
  - `MockLocalAuthRepository`: Enforces OTP verification (`123456`), validates phone numbers against registered fleet drivers, rejects unknown phone numbers (`ERR_DRIVER_NOT_FOUND`), manages local session tokens.
  - `MockLocalDriverRepository`: Driver profile retrieval, KYC status query and consent submission, duty status updates.
  - `MockLocalShipmentRepository`: Driver-scoped shipment retrieval, shipment lookup, assignment acknowledgment.
  - `MockLocalTripRepository`: Active trip queries, milestone logging (strictly tagged with `syncStatus: 'local'`), telematics coordinate updates, trip history.
  - `MockLocalEvidenceRepository`: Weighbridge gross/tare cargo records, photo evidence capture with `local` sync tagging, delivery verification submission.
  - `MockLocalIncidentRepository`: In-transit incident reporting with calculated 48-hour triage deadline, category and evidence linkage.
  - `MockLocalEWayBillRepository`: Active trip EBN metadata resolution, simulated offline PDF document caching.
  - `MockLocalNotificationRepository`: In-cab alerts retrieval and read/unread status updates.
  - `MockLocalSyncRepository`: Durable offline operation queue, status summary, and batch retry.
- Exported centralized singleton repository instances in `src/repositories/index.ts`.
- Integrated storage and mock repositories into UI screens:
  - `app/_layout.tsx`: Storage initialized on app mount.
  - `app/index.tsx`: Resolves local authenticated driver session; displays active session badge or signed-out state.
  - `app/(auth)/sign-in.tsx`: Connected to `authRepository` with fast-switch test chips for Rajesh Kumar & Suresh Patel, rejects unregistered numbers, enforces fixed demo OTP `123456`.
  - `app/(app)/(tabs)/profile.tsx`: Displays live driver credentials from `driverRepository`, features developer action "RESTORE INITIAL SEED DATASET ↺" that invokes `StorageManager.resetToInitialSeed()`, and session sign-out via `authRepository.signOut()`.
  - `app/(app)/(tabs)/index.tsx`: Connected to `driverRepository` and `tripRepository` for duty status toggling and active truck/trip details.
- Ensured strict compliance with Project Rules:
  - Rule 1: No screen workflows from future versions (v1.x–v6.x) initiated prematurely.
  - Rule 4: App remains fully runnable with 0 backend services required.
  - Rule 9: Newly recorded milestones, evidence, and incidents are recorded with `syncStatus: 'local'` and never falsely marked as backend confirmed.
- Verified TypeScript compilation passing cleanly (`npx tsc --noEmit` exited with 0 errors).

## [0.4.0] - Version 0.4 Local Data Models and Repository Contracts

### Added

- Created complete TypeScript domain models in `src/models/`:
  - `common.ts`: Standardized `Result<T, AppError>` union, `FieldError`, `AppError` with structured error codes, and `SyncStatus` (`'local' | 'pending' | 'confirmed' | 'failed' | 'unknown'`).
  - `auth.ts`: `OTPChallenge`, `DriverSession`, and `AuthCredentials`.
  - `driver.ts`: `DriverProfile`, `KYCCase`, `VehicleInfo`, `KYCStatus`, and `DriverDutyStatus`.
  - `shipment.ts`: `Shipment`, `CargoItem`, `StopAddress`, `VehicleAssignment`, `AssignmentStatus`, and `ShipmentStatus`.
  - `trip.ts`: `Trip`, `TripMilestone`, `LocationPoint`, `TripStatus`, and `MilestoneType`.
  - `evidence.ts`: `QuantityRecord`, `EvidenceItem`, `DeliveryVerification`, `QuantityStage`, `EvidenceType`, and `VerificationMethod`.
  - `incident.ts`: `IncidentReport`, `IncidentCategory`, and `IncidentStatus`.
  - `document.ts`: `EWayBillDocument`, `DocumentType`, and `DocumentDownloadStatus`.
  - `notification.ts`: `InAppNotification`, `NotificationType`, and `NotificationPriority`.
  - `sos.ts`: `SOSEvent` and `SOSStatus` (explicitly tagged as `isSimulatedDemo: true`).
  - `sync.ts`: `SyncOperation`, `SyncActionType`, and `SyncSummary`.
  - `index.ts`: Barrel export of all domain types.
- Defined abstract repository interfaces enforcing the Dependency Inversion Principle (DIP) in `src/repositories/interfaces/`:
  - `IAuthRepository`: OTP challenges, session verification, driver retrieval, sign-out.
  - `IDriverRepository`: Profile queries, KYC case checks, duty status updates.
  - `IShipmentRepository`: Assigned work queues, shipment details, assignment acknowledgement.
  - `ITripRepository`: Active trip queries, milestone logging, telematics GPS recording, trip history.
  - `IEvidenceRepository`: Weighbridge quantity logs, evidence photo capture, delivery verification.
  - `IIncidentRepository`: In-transit exception reporting, incident queries, status updates.
  - `IEWayBillRepository`: Official E-Way Bill retrieval, offline PDF download caching.
  - `INotificationRepository`: In-cab alerts, read/unread status updates.
  - `ISyncRepository`: Durable offline operation queue, batch retry, queue status summary.
- Ensured strict compliance with Project Rules:
  - Rule 6: Unresolved business decisions are preserved as open configuration or pending states rather than invented values.
  - Rule 9: Entities subject to offline synchronization explicitly demarcate `local` or `pending` state from server confirmation.
- Verified TypeScript compilation passing cleanly (`npx tsc --noEmit` exited with 0 errors).

## [0.3.0] - Version 0.3 Navigation and Application Shell

### Added

- Established complete application navigation tree with unauthenticated `(auth)` and authenticated `(app)` groups.
- Created root splash and session router gate in `app/index.tsx` (D01).
- Created unauthenticated driver sign-in shell in `app/(auth)/sign-in.tsx` (D02).
- Configured core in-cab bottom navigation tabs in `app/(app)/(tabs)/`:
  - `index.tsx`: D04 Home Dashboard & Availability with interactive D01–D24 route directory
  - `shipments.tsx`: D05 Assigned Shipments List
  - `alerts.tsx`: D16 Notifications Centre
  - `profile.tsx`: D17 Driver Profile & Settings
  - `specimens.tsx`: Live UI Specimen Gallery (Highway Earth & Ochre)

  This historical specimen gallery was removed from the shipped app on 3 December 2026. The four product tabs remain.

- Registered placeholder routes with operational contracts for all 24 planned screens (D01–D24):
  - `app/(app)/shipments/[id].tsx` (D06 — Shipment Details)
  - `app/(app)/trip/active.tsx` (D07 — Active Trip Map & Tracking)
  - `app/(app)/trip/navigation.tsx` (D08 — Navigation Handoff Sheet)
  - `app/(app)/trip/pickup.tsx` (D09 — Pickup Arrival & Loading Checklist)
  - `app/(app)/trip/quantity.tsx` (D10 — Quantity Entry)
  - `app/(app)/trip/evidence.tsx` (D11 — Photo Capture & Evidence Review)
  - `app/(app)/trip/delivery-otp.tsx` (D12 — Receiver Delivery OTP Verification)
  - `app/(app)/trip/summary.tsx` (D13 — Delivery Summary)
  - `app/(app)/trip/eway-bill.tsx` (D23 — Trip E-Way Bill Document Preview)
  - `app/(app)/incident/report.tsx` (D14 — Report Incident / Dispute)
  - `app/(app)/incident/[id].tsx` (D15 — Incident Details & Status)
  - `app/(app)/history/index.tsx` & `[id].tsx` (D20 — Trip History & Detail)
  - `app/(app)/kyc.tsx` (D24 — First-Time Driver KYC Status)
  - `app/(app)/permissions.tsx` (D03 — Permission Primer & OS Prompts)
  - `app/(app)/help.tsx` (D18 — Help & Contact Support)
  - `app/(app)/sos.tsx` (D19 — SOS Emergency Confirmation - Simulated Demo)
  - `app/(app)/sync.tsx` (D21 — Offline Queue & Sync Status)
  - `app/(app)/dialogs.tsx` (D22 — Generic Dialogs & Error Modals)
- Built reusable `PlaceholderScreen` component in `src/components/layout/PlaceholderScreen.tsx` to standardize shell presentations and eliminate duplicated boilerplate.

  Historical note: the unused placeholder component and unlinked modal example were removed from the shipped app on 3 December 2026.

- Styled `app/+not-found.tsx` with Highway Earth & Ochre palette as the invalid-route fallback with instant dashboard recovery.
- Verified TypeScript compilation passing cleanly (`npx tsc --noEmit` exited with 0 errors).

## [0.2.0] - Version 0.2 Design System and Shared Components

### Added

- Integrated the complete **"Highway Earth & Ochre"** design system from `theme/DESIGN.md` and `theme/code.html`.
- Updated `tailwind.config.js` and `src/constants/theme.ts` with full palette (Parchment `#FFF8F5`, Burnt Terracotta `#781F00` / `#9A3412`, Warm Brass Amber `#904D00` / `#D97706`, Sage Olive `#15803D`, Crimson Guard `#BA1A1A`, Petroleum Espresso `#1E1B19`).
- Installed and linked Google Fonts (`@expo-google-fonts/space-grotesk`, `@expo-google-fonts/work-sans`, `@expo-google-fonts/jetbrains-mono`) in `app/_layout.tsx`.
- Created atomic UI primitives in `src/components/ui/`:
  - `Button`: $\ge 48$dp touch targets, primary with 3D mechanical lip border, secondary, outline, destructive, and loading states.
  - `Badge`: Metallic monospaced chassis status stamps (Confirmed, Pending, Blocked, Assigned, In-Cab Verified).
  - `TextInput`: 56dp high-vibration input with attached `+91` prefix badge, clear button, and focus styling.
  - `OTPInput`: 6-cell high-contrast numeric verification boxes with auto-advance and backspace handling.
  - `QuantityCounter`: 56dp weighbridge cargo counter with tactile `-` / `+` buttons and metric unit tag.
  - `Card`: Heavy parchment base with 1.5px/2px earth-tinted borders and divider slots.
  - `Divider`: Ochre structural separators.
  - `LoadingIndicator`: Industrial spinner with monospaced status label.
  - `SwipeToConfirm`: Vibration-guard slider to prevent accidental road bumps from triggering critical actions.
- Created layout and feedback wrappers:
  - `ScreenWrapper`: Safe area insets, keyboard avoidance, and parchment canvas background.
  - `Header`: 56dp TopAppBar with back navigation, chassis tag, and alert icons.
  - `EmptyState`: Reusable zero-data container with call-to-action button.
  - `ErrorState`: Crimson guard failure banner with error code and retry button.
  - `OfflineBanner`: Amber 8px left-border strip showing pending queue count and retry action.
  - `ConfirmationDialog`: Safety interlock modal with deliberate two-button confirmation.
- Created interactive component specimen gallery in `app/(tabs)/two.tsx` matching `theme/code.html`.
- Updated `app/(tabs)/index.tsx` and tab bar in `app/(tabs)/_layout.tsx` to use the Highway Earth design tokens.
- TypeScript checks verified passing with 0 errors (`npx tsc --noEmit`).

## [0.1.0] - Version 0.1 Foundation Setup

### Added

- Initialized clean Expo (SDK 58) application with TypeScript and Expo Router.
- Configured application name ("VT Drivers") and package identifiers (`com.vt.drivers` for iOS and Android) in `app.json`.
- Moved project specifications into structured `docs/` directory.
- Configured NativeWind v4 with Tailwind CSS, design tokens, and Metro transformer (`metro.config.js`, `tailwind.config.js`, `global.css`).
- Installed and configured `zustand` for client state management (`src/stores/useAppStore.ts`).
- Installed and configured `@tanstack/react-query` v5 with `QueryProvider` wrapper (`src/providers/QueryProvider.tsx`).
- Created standardized source folder structure:
  - `src/components/`, `src/screens/`, `src/navigation/`, `src/services/`
  - `src/repositories/interfaces/`, `src/repositories/local/`, `src/storage/`
  - `src/models/`, `src/constants/`, `src/hooks/`, `src/stores/`, `src/utils/`
  - `tests/`
- Created VT theme design tokens in `src/constants/theme.ts`.
- Set up initial application entry screen with VT branding and system diagnostics tab.
- Added strict type declarations in `declarations.d.ts` and verified TypeScript check (`npx tsc --noEmit` passes with 0 errors).
- Validated setup with `npx expo-doctor` (20/20 checks passed).
