# VT Drivers App — Version-by-Version Implementation Plan

> Historical record — current status: [VT status](../../status.md). Results, owners, paths and configuration below describe the recorded revision/date. Recheck current source and the release guide before executing old commands.

## 1. Project rules

### Technology and approach

- **Mobile framework:** React Native with Expo.
- **Platforms:** Android and iOS.
- **Backend:** Node.js + Express with Supabase PostgreSQL, integrated in Version 6.x.
- **Development approach:** Build a functional local application first, then connect the backend.
- **Developer:** One mobile/frontend developer, working alongside a separate backend developer.
- **Screens:** Cover all 24 screens (D01–D24), prioritizing P0 functionality and simplifying P1 screens where necessary.

### Rules that apply to every version

1. Implement only the current version. Do not start future-version functionality early.
2. Keep screens separate from business logic, data storage, and repository implementations.
3. Use seeded demo data and pre-created demo driver accounts.
4. Keep the app runnable at the end of every version.
5. Test the current version before moving forward.
6. Do not invent business rules that are still awaiting confirmation.
7. Do not connect live APIs before Version 6.x.
8. Keep demo-only functionality clearly labelled as a demo.
9. Never represent a local action as a confirmed backend operation.
10. Keep a short changelog for every version.

---

# Version 0.x — Project Foundation

## Version 0.1 — Create the Expo application

**Goal:** Establish a clean, runnable React Native project.

**Implement:**

- Create the Expo project.
- Configure TypeScript.
- Establish the initial folder structure.
- Configure application name and VT branding.
- Set up Android and iOS development.
- Add basic linting and formatting.
- Create the initial app entry point.

**Suggested structure:**

```
vt-drivers/
├── app/
├── src/
│   ├── components/
│   ├── screens/
│   ├── navigation/
│   ├── services/
│   ├── repositories/
│   ├── storage/
│   ├── models/
│   ├── constants/
│   ├── hooks/
│   └── utils/
├── assets/
├── tests/
└── package.json
```

**Acceptance criteria:**

- App launches successfully.
- TypeScript checks pass.
- Android and iOS development builds can be started.
- No backend credentials or API dependencies are required.

**Do not implement yet:** Authentication, trip logic, or backend connectivity.

## Version 0.2 — Design system and shared components

**Goal:** Establish reusable UI components before implementing individual screens.

**Implement:**

- VT color, typography, spacing, and sizing tokens.
- Buttons, text inputs, labels, cards, badges, dividers, and loading indicators.
- Empty states, error states, and confirmation dialogs.
- Consistent safe-area and keyboard handling.
- Reusable screen layout and header components.
- Basic accessibility labels and touch-target sizing.

**Acceptance criteria:**

- Components render consistently across Android and iOS.
- Screen layouts do not depend on duplicated styling.
- Loading, empty, and error states can be reused.

**Do not implement yet:** Screen-specific workflows.

## Version 0.3 — Navigation and application shell

**Goal:** Establish navigation and the overall authenticated/unauthenticated app structure.

**Implement:**

- Navigation library and route definitions.
- Unauthenticated and authenticated navigation groups.
- Placeholder routes for D01–D24.
- Reusable page headers and navigation actions.
- A consistent handling pattern for unavailable screens.
- A not-found or invalid-route fallback.

**Acceptance criteria:**

- Every planned screen has a registered route.
- Routes can be opened without backend services.
- Navigation does not rely on hard-coded screen-to-screen shortcuts.

**Do not implement yet:** Full screen functionality.

## Version 0.4 — Local data models and repository contracts

**Goal:** Define the app's data structures before building business workflows.

**Implement:**

- TypeScript models for driver, KYC status, vehicle, assignment, shipment, trip, milestone, evidence, incident, notification, E-Way Bill, and sync operation.
- Repository interfaces for authentication, drivers, assignments, trips, evidence, incidents, notifications, and E-Way Bills.
- Typed service interfaces for application use cases.
- Explicit distinctions between local, pending, confirmed, failed, and unknown states where applicable.
- Error types and result handling.

**Acceptance criteria:**

- Screens can depend on interfaces rather than direct storage access.
- Types compile without requiring a live API.
- Unknown business rules are represented as unresolved configuration or states, not invented values.

## Version 0.5 — Local persistence and demo environment

**Goal:** Make the local app capable of saving and restoring demo state.

**Implement:**

- Local persistence for supported demo data.
- Seeded driver accounts and realistic sample shipments/trips.
- A documented fixed demo OTP for seeded accounts only.
- A development-only reset-demo-data action.
- A repeatable initial dataset.
- A clear separation between demo and production configuration.

**Acceptance criteria:**

- Restarting the app preserves supported local state.
- Resetting restores the documented initial dataset.
- Unknown phone numbers cannot create accounts.
- No real Aadhaar details or actual identity documents are requested.

**Version 0.x exit gate:** The app launches, navigation is ready, models and repositories are defined, and local persistence works. No API integration has been introduced.

---

# Version 1.x — Authentication, Session, and KYC

## Version 1.1 — App initialization and session resolution (D01)

**Goal:** Determine the correct screen when the app starts.

**Implement:**

- Load local session state.
- Display a loading/splash state while resolving the session.
- Route signed-out users to sign-in.
- Route signed-in users to the appropriate home or KYC experience.
- Handle invalid or incomplete local sessions.

**Acceptance criteria:**

- The app does not briefly expose the wrong screen during startup.
- A restart restores the appropriate local session.
- Errors have a recoverable path.

## Version 1.2 — Driver sign-in and simulated OTP (D02)

**Goal:** Implement a working local login flow.

**Implement:**

- Phone-number entry and validation.
- Simulated OTP request.
- OTP entry, retry feedback, and validation.
- Authentication against pre-created demo accounts.
- Clear error messages for invalid OTP and unknown phone numbers.
- Session creation and sign-out.

**Acceptance criteria:**

- Seeded demo accounts can sign in using the documented test code.
- Unknown numbers cannot register or access the app.
- Invalid OTP does not authenticate a user.
- The interface clearly identifies the OTP flow as simulated.

**Do not implement:** SMS delivery, real OTP providers, or self-registration.

## Version 1.3 — Driver profile and KYC status (D24, D17)

**Goal:** Give the driver a usable profile and simulated KYC workflow.

**Implement:**

- Driver profile summary.
- KYC status screen with simulated states such as pending, submitted, approved, and rejected where supported by the design.
- Demo-only KYC submission/status transitions.
- Clear explanation of what is incomplete.
- Local KYC gating for the demo experience.
- Profile/settings navigation.

**Acceptance criteria:**

- KYC states can be tested using seeded demo data.
- No real Aadhaar number, identity image, or sensitive identity information is collected.
- The UI distinguishes simulated KYC from verified identity checks.
- KYC-pending users may access permitted screens but cannot start or update trips in the local workflow.

**Important:** The eventual backend must remain authoritative for KYC eligibility.

## Version 1.4 — Authentication and KYC tests

**Goal:** Stabilize the initial access flow.

**Test:**

- First launch.
- Valid and invalid demo login.
- Unknown phone number.
- Session restoration.
- Sign-out.
- KYC-pending, approved, and rejected demo states.
- Attempts to start a trip without the required eligibility.

**Acceptance criteria:**

- Authentication and KYC gating behave consistently.
- No route allows a driver to bypass the local eligibility checks through ordinary navigation.
- The app remains usable after errors and sign-out.

**Version 1.x exit gate:** Sign-in, session handling, profile, and simulated KYC are functional using local data.

---

# Version 2.x — Home, Availability, and Shipments

## Version 2.1 — Driver home screen (D03)

**Goal:** Display a meaningful overview of the driver's current work.

**Implement:**

- Driver greeting and profile summary.
- Assigned shipment/trip overview.
- Current work status.
- Shortcuts to shipments, trip history, notifications, and availability.
- Loading, empty, and error states.

**Acceptance criteria:**

- Home content is derived from the local repository.
- No shipment is shown as assigned unless present in the demo data.
- Empty accounts show a useful empty state.

## Version 2.2 — Availability and duty status (D04)

**Goal:** Implement the local availability interface.

**Implement:**

- Availability/duty status display.
- Allowed local status changes based on confirmed product rules.
- Visual feedback after a local change.
- Persistence of supported status.
- Appropriate disabled states when required.

**Acceptance criteria:**

- Availability survives an app restart if configured to persist.
- The app does not imply that a dispatcher or fleet owner has been notified.
- Any unresolved duty-transition rules remain configurable or explicitly pending.

## Version 2.3 — Shipment list (D05)

**Goal:** Display the driver's shipments in a useful list.

**Implement:**

- Shipment cards and summary fields.
- Relevant local filters or tabs supported by the UI specification.
- Shipment status labels sourced from the local data model.
- Empty, loading, and error states.
- Navigation to shipment details.

**Acceptance criteria:**

- The list reflects repository data.
- Filters do not silently alter shipment records.
- Status labels are consistent across home, list, and details.

## Version 2.4 — Shipment details and assignment visibility (D06)

**Goal:** Provide the driver with the details of an existing assignment.

**Implement:**

- Shipment and assignment information available to the driver.
- Pickup and delivery information present in seeded data.
- Related vehicle/trip details where available.
- Clear distinction between assigned, in-progress, and completed work.
- Navigation to the appropriate trip workflow.

**Acceptance criteria:**

- Details match the selected shipment.
- Drivers cannot assign themselves shipments.
- Drivers cannot officially replace an assigned vehicle.
- Unconfirmed assignment-acknowledgement or decline actions are not added.

## Version 2.5 — Home and shipment validation

**Test:**

- No assignments.
- One assignment.
- Multiple assignments.
- Shipment selection and details.
- Availability persistence.
- KYC restrictions.
- Navigation back to home.

**Version 2.x exit gate:** Drivers can understand their assigned work and availability entirely from local data.

---

# Version 3.x — Trip, Navigation, Pickup, and Location

## Version 3.1 — Trip details and state-machine foundation

**Goal:** Create a controlled local trip workflow.

**Implement:**

- A defined local trip state model.
- A transition function that validates permitted transitions.
- Trip status display and history of local events.
- Guards for KYC eligibility and assignment ownership.
- Clear pending/failed states for actions that will eventually require server confirmation.

**Acceptance criteria:**

- Screens cannot arbitrarily set any trip status.
- Illegal transitions are rejected.
- The transition rules are isolated so they can later be aligned with the backend's canonical state machine.

**Important:** Do not invent the final production trip statuses or transitions. Confirm them with the backend/product owner before integration.

## Version 3.2 — Active trip and map interface (D07)

**Goal:** Display an active trip and provide practical navigation.

**Implement:**

- Active trip summary.
- Map presentation using an appropriate Expo-compatible map solution.
- Device location permission flow.
- Current device location when permission is granted.
- Location freshness indicator.
- Option to open an external navigation app where supported.
- Permission-denied and unavailable-location states.

**Acceptance criteria:**

- The app explains when location is unavailable.
- The app never fabricates a live location or GPS update.
- External navigation opens only when a valid destination is available.
- Background tracking and GPS cadence remain pending until agreed with the backend/product owner.

## Version 3.3 — Pickup arrival and milestone (D08)

**Goal:** Build the local pickup-arrival workflow.

**Implement:**

- Pickup location and trip context.
- Arrival action where allowed by the local transition rules.
- Timestamped local milestone.
- Confirmation and failure feedback.
- Protection against duplicate taps.

**Acceptance criteria:**

- An arrival action cannot bypass the trip state machine.
- The UI identifies the event as locally recorded until acknowledged by a server in the future.
- No unsafe interaction is required while driving.

## Version 3.4 — Pickup/loading checklist (D09)

**Goal:** Record the driver's pickup checks.

**Implement:**

- Checklist items supported by the provided UI requirements.
- Local checklist state.
- Validation of required items defined by the product specification.
- Incomplete-checklist warnings.
- Clear save and continuation states.

**Acceptance criteria:**

- Checklist progress persists locally where expected.
- The app does not invent mandatory operational checks.
- Incomplete required items block progression only where the approved rules specify.

## Version 3.5 — Quantity and photo evidence (D10)

**Goal:** Record pickup quantity and supporting evidence.

**Implement:**

- Quantity entry using the approved data fields and units available in the specification.
- Photo capture or selection using device permissions.
- Local evidence preview and association with the correct shipment/trip.
- Missing-evidence validation.
- Clear messaging for unsaved or locally stored evidence.

**Acceptance criteria:**

- Evidence is associated with the correct local trip.
- The app does not invent quantity tolerances, units, file limits, or retention rules.
- The driver is prompted to stop safely before completing detailed forms or taking evidence photos.

## Version 3.6 — Trip and pickup validation

**Test:**

- Valid and invalid trip transitions.
- Permission denied for location and camera.
- Missing pickup checklist items.
- Missing quantity/evidence.
- Duplicate arrival actions.
- App restart during a pickup workflow.

**Version 3.x exit gate:** The local trip and pickup workflow is usable, with state transitions and evidence handled through dedicated services/repositories.

---

# Version 4.x — Delivery, Incidents, E-Way Bills, and SOS

## Version 4.1 — Delivery checklist and evidence review (D11)

**Goal:** Prepare a delivery for verification.

**Implement:**

- Delivery checklist.
- Review of quantity and photo evidence.
- Missing-information warnings.
- A clear ready-for-verification state.
- Local validation of required evidence fields.

**Acceptance criteria:**

- A driver cannot mark a delivery officially complete simply by tapping a button.
- The UI distinguishes locally prepared delivery data from verified delivery completion.
- Approved evidence requirements are configurable until product rules are finalized.

## Version 4.2 — Receiver delivery OTP and delivery summary (D12, D13)

**Goal:** Implement the delivery verification interface without pretending a local OTP is authoritative.

**Implement:**

- Receiver OTP entry interface.
- Local demo verification flow clearly labelled as simulated.
- Invalid-code and retry feedback for the demo.
- Delivery summary showing the recorded checklist, quantities, and evidence.
- Explicit local completion/pending-verification state.

**Acceptance criteria:**

- The demo never claims to have verified an OTP with the production backend.
- The app does not treat a local tap as proof of delivery.
- Production completion requires backend verification of the approved OTP and evidence.
- OTP ownership, expiry, retry limits, and fallback rules remain pending until agreed.

## Version 4.3 — Incident and dispute reporting (D14, D15)

**Goal:** Allow the driver to record an issue and see its local status.

**Implement:**

- Incident/dispute form using supported categories and fields.
- Optional supporting evidence where allowed.
- Local incident reference for demo purposes.
- Local incident status screen.
- Clear pending/submitted-demo states.

**Acceptance criteria:**

- The app does not claim that operations has received or reviewed an incident.
- Unknown categories, escalation rules, and service-level commitments are not invented.
- Incident records remain linked to the appropriate trip.

## Version 4.4 — Trip E-Way Bill (D23)

**Goal:** Display the E-Way Bill associated with a shipment/trip.

**Implement:**

- Read-only E-Way Bill details from seeded data.
- PDF preview/opening if a real sample document is supplied and supported.
- Download and local availability states.
- Clear unavailable or expired-data messaging where the seeded data supports it.

**Acceptance criteria:**

- No E-Way Bill number, vehicle number, expiry, or official status is fabricated.
- Only a successfully downloaded document is presented as available offline.
- Drivers cannot edit official E-Way Bill data.
- Vehicle-change reporting must not claim that an official E-Way Bill update occurred.

## Version 4.5 — SOS demo flow (D19)

**Goal:** Implement a safe, clearly labelled demonstration of the SOS interface.

**Implement:**

- SOS entry point and confirmation step.
- A demo-only confirmation result.
- Clear wording that the demonstration does not contact emergency services or dispatch.
- A safe cancellation path.

**Acceptance criteria:**

- No false claim that help is on the way.
- No claim that anyone was alerted.
- No simulated emergency acknowledgement presented as real.
- Production recipient, monitoring, location-sharing, and escalation requirements remain unresolved until an actual staffed workflow is approved.

## Version 4.6 — Delivery and safety validation

**Test:**

- Missing evidence.
- Invalid demo OTP.
- Repeated delivery submission.
- Incident creation and status.
- E-Way Bill unavailable/offline.
- SOS cancellation and demo labelling.
- Attempts to bypass trip-state restrictions.

**Version 4.x exit gate:** Delivery, incidents, E-Way Bill viewing, and SOS demonstration work locally without representing unverified actions as official operations.

---

# Version 5.x — Remaining Screens, Offline Behaviour, and Local QA

## Version 5.1 — Notifications and trip history (D16, D20)

**Goal:** Complete the driver's basic information and history screens.

**Implement:**

- Local notification list and read/unread state.
- Trip history using seeded/completed trips.
- Trip-history details supported by the design.
- Empty and error states.
- Consistent date/time formatting.

**Acceptance criteria:**

- Notifications are clearly identified as demo/local data.
- Trip history is derived from repository data.
- No real push delivery or notification acknowledgement is claimed.

## Version 5.2 — Help and support (D18)

**Goal:** Provide a useful help interface without inventing support commitments.

**Implement:**

- Help topics and guidance supported by supplied product materials.
- Support contact placeholders only where actual contacts have not been provided.
- A local report/help flow if included in the UI requirements.
- Clear unavailable-contact states.

**Acceptance criteria:**

- No fabricated telephone numbers, support addresses, SLAs, or escalation promises.
- Any external contact action uses a verified destination supplied by the project owner.

## Version 5.3 — Errors, permissions, and recovery (D22)

**Goal:** Make the app recover gracefully from common failures.

**Implement:**

- Consistent network-independent error UI.
- Location, camera, notification, and storage/download permission handling where applicable.
- Retry, cancel, and back navigation.
- Empty, unavailable, and failed states for major workflows.
- Prevention of duplicate submissions.

**Acceptance criteria:**

- Permission denial does not crash the app.
- Failed local actions provide a recovery path.
- The user can return to a stable screen after an error.

## Version 5.4 — Offline queue and sync interface (D21)

**Goal:** Establish safe local handling for actions that may eventually sync to a server.

**Implement:**

- Local queue data model.
- Pending, syncing, succeeded, and failed indicators.
- Retry controls for actions approved as retryable.
- Idempotency identifiers for queued operations where appropriate.
- Conflict handling and a sync-status screen.
- Clear distinction between locally saved and server-confirmed records.

**Acceptance criteria:**

- Pending actions are never shown as server-confirmed.
- Unsafe trip transitions and OTP verification are not blindly queued or replayed.
- Stale location updates and conflicting trip events are not blindly replayed.
- Retry behaviour does not create duplicate incidents or evidence records.

**Important:** Final offline policy, sign-out data deletion, queue retention, and retry limits must be agreed before production sync is implemented.

## Version 5.5 — Full local workflow and persistence QA

**Goal:** Validate the complete app before introducing the backend.

**Test:**

- App startup and session restoration.
- Sign-in and KYC gating.
- Home, availability, and shipment browsing.
- Pickup checklist, quantity, and evidence.
- Delivery preparation and simulated OTP.
- Incident reporting.
- E-Way Bill viewing.
- SOS demo flow.
- Notifications and trip history.
- Permissions, local persistence, offline queue, and error recovery.
- Android and iOS layouts and navigation.

**Acceptance criteria:**

- All 24 screens (D01–D24) are implemented to the agreed level.
- P0 workflows pass their test cases.
- P1 screens are functional or intentionally simplified, with limitations documented.
- No screen depends directly on raw database access or unstructured network calls.
- Demo reset reliably restores the baseline state.

## Version 5.6 — Demo release and integration-readiness review

**Goal:** Freeze a stable local build and prepare the backend integration agreement.

**Implement:**

- Document demo credentials and the fixed test OTP securely within the development handover.
- Document seeded accounts and test scenarios.
- Record known limitations.
- Create a screen-to-API mapping draft.
- Identify all unresolved backend contracts.
- Agree request/response types, authentication/session behaviour, error codes, pagination, upload handling, and canonical trip states with the backend developer.

**Acceptance criteria:**

- The app can be demonstrated without a backend.
- The frontend and backend developers agree on the initial API contract.
- Open business decisions are recorded rather than silently assumed.

**Version 5.x exit gate:** The local app is complete enough for testing and demonstration. The application remains runnable without live APIs.

---

# Version 6.x — Backend and API Integration

**Rule for this phase:** Replace local repository implementations with backend implementations behind the same service/repository interfaces. Screens should not need to know whether data comes from local storage or the API.

## Version 6.1 — API client and environment configuration

**Goal:** Establish a safe, reusable API layer.

**Implement:**

- Development/staging environment configuration.
- Shared API client.
- Authentication token/session handling agreed with the backend developer.
- Request timeouts and typed error handling.
- Logging that avoids exposing OTPs, credentials, or sensitive personal data.
- A repository implementation selector for local versus backend mode.

**Acceptance criteria:**

- Screens do not call raw `fetch` or API endpoints directly.
- Backend mode can be enabled without rewriting screen components.
- Missing configuration fails clearly and safely.

## Version 6.2 — Authentication, driver profile, and KYC APIs

**Goal:** Replace local authentication and driver eligibility with backend-authoritative data.

**Implement:**

- Integrate the agreed login/OTP endpoints.
- Integrate session refresh and sign-out behaviour if supported.
- Fetch the authenticated driver profile.
- Fetch KYC status and permitted actions.
- Handle expired sessions, unauthorized responses, and backend errors.

**Acceptance criteria:**

- Unknown accounts cannot self-register through the app.
- Backend KYC state governs access to protected trip operations.
- Local demo authentication is disabled in production configuration.
- Real OTP and KYC handling follows approved backend contracts.

## Version 6.3 — Availability, assignments, shipments, and history APIs

**Goal:** Replace local operational data with backend records.

**Implement:**

- Fetch home summary.
- Fetch/update availability only where an approved endpoint and transition exist.
- Fetch assignments and shipment lists.
- Fetch shipment details.
- Fetch trip history and notifications where endpoints are available.
- Handle empty responses, pagination, and stale data.

**Acceptance criteria:**

- Assignment ownership and official status come from the backend.
- The driver cannot self-assign shipments.
- Unsupported actions remain unavailable rather than being simulated as successful.

## Version 6.4 — Trip, GPS, pickup, and evidence APIs

**Goal:** Connect the trip lifecycle and pickup workflow.

**Implement:**

- Integrate canonical trip state and permitted transitions.
- Fetch active trip details.
- Submit pickup-arrival/milestone events.
- Integrate approved location-update behaviour.
- Upload pickup quantity and photo evidence.
- Show server acknowledgement and conflict responses.
- Handle retryable and non-retryable errors separately.

**Acceptance criteria:**

- The backend controls canonical trip state.
- Conflicting/stale transitions are handled explicitly.
- The UI distinguishes pending uploads from accepted evidence.
- GPS cadence and background behaviour follow approved product/backend decisions.

## Version 6.5 — Delivery verification, incidents, E-Way Bill, and SOS APIs

**Goal:** Connect the remaining operational workflows only when their contracts are approved.

**Implement:**

- Delivery checklist/evidence submission.
- Receiver OTP verification through the approved backend flow.
- Delivery summary from confirmed server state.
- Incident/dispute submission and status retrieval.
- E-Way Bill metadata and authorized document retrieval/download.
- SOS only if a real, staffed recipient/monitoring/acknowledgement workflow has been implemented and verified.

**Acceptance criteria:**

- Delivery is not marked official until the backend confirms it.
- The app never fabricates official E-Way Bill details or update status.
- Incident submission is only confirmed after backend acknowledgement.
- SOS is not represented as a functioning emergency service without the required real receiving workflow.
- Any unresolved workflow remains clearly unavailable or demo-only.

## Version 6.6 — Offline sync, conflict resolution, and production hardening

**Goal:** Stabilize the integrated application.

**Implement:**

- Approved sync queue and retry policy.
- Idempotent retry handling where supported by the backend.
- Conflict resolution for trip-state changes.
- Cache freshness and offline-data indicators.
- E-Way Bill download/offline access behaviour.
- Secure session and sensitive local-data handling.
- Production configuration checks and removal of demo-only flows from production builds.
- End-to-end Android/iOS regression tests.

**Acceptance criteria:**

- Local pending operations are not presented as server-confirmed.
- Sync conflicts do not silently overwrite canonical backend state.
- Repeated retries do not create duplicate operational records where idempotency is supported.
- Production builds do not expose demo OTP, demo accounts, or fake operational confirmations.
- All approved P0 end-to-end workflows pass.

**Version 6.x exit gate:** The app uses the agreed backend contracts, respects backend-authoritative state, and has passed the agreed end-to-end acceptance tests.

---

# 2. Decisions that must remain open until confirmed

Do not invent answers for these areas during implementation:

- Canonical trip statuses and allowed transitions.
- Assignment acknowledgement or decline permissions.
- Quantity units, tolerances, partial-delivery rules, and editing permissions.
- Receiver OTP ownership, expiry, retry limits, and fallback.
- Required evidence types, image limits, and retention.
- KYC provider, consent, legal notices, rejection, and retry process.
- E-Way Bill expiry behaviour and when a trip must be blocked.
- Vehicle-change reporting and official E-Way Bill update responsibility.
- SOS recipient, monitoring, dispatch, escalation, and location sharing.
- GPS update frequency, background tracking, ETA provider, and location retention.
- Push provider, notification events, and lock-screen privacy.
- Support contacts, channels, escalation, and SLA.
- Offline retry policy, cache limits, queue retention, and sign-out data deletion.
- Profile-edit permissions.
- Trip-history retention and post-trip reporting.
- Analytics consent and data retention.

Record each decision with the person responsible and the version in which it must be resolved.

---

# 3. How to execute the plan

For every version:

1. Read the version scope before making changes.
2. Implement only the listed functionality.
3. Run the app and the relevant tests.
4. Check the acceptance criteria.
5. Fix failures before proceeding.
6. Update the changelog and known limitations.
7. Keep the code runnable and the previous completed version recoverable.

**Recommended working order:** 0.1 → 0.2 → 0.3 → … → 5.6 → 6.1 → … → 6.6.

Do not skip ahead to API integration, and do not treat a version as complete just because its screens look finished. Each version must satisfy its functional acceptance criteria before the next version begins.
