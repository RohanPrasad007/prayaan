# VT Fleet Owner Website

> Historical record — current status: [VT status](../../status.md). Results, owners, paths and configuration below describe the recorded revision/date. Recheck current source and the release guide before executing old commands.

## Complete Implementation Plan — Local-First, API-Last

**Product:** VT Fleet Owner Website

**Scope:** Fleet-owner website and its complete local/demo functionality

**Starting point:** New project

**Primary implementation owner:** Frontend Developer

**Backend/API owner:** Separate Backend Developer

**Initial operating mode:** Fully functional local/demo application

**Final integration stage:** Backend API integration after local functionality is complete

**Payment mode:** Simulated subscription payment; no real money moves

**Subscription price:** ₹899 per driver per month, managed by the fleet owner

---

# 1. Project objective

Build a complete, responsive VT Fleet Owner Website that works locally before connecting it to backend APIs.

The frontend developer must first deliver a working application that supports the essential fleet-owner workflows, including simulated authentication, request management, freight estimates, vehicle and driver management, document status, eligibility checks, assignments, trip progress, reassignment, pooling, notifications and driver subscriptions.

The website must not be a collection of static screens. Its actions must work, its business state must change correctly, and its data must persist according to the selected local storage approach.

Only after the local implementation has been completed and tested should the frontend developer begin connecting it to the backend APIs.

The backend developer can work independently on backend services and other platform responsibilities. Frontend implementation through Version 5.x must not be blocked by waiting for the real APIs.

## Core development principle

**Build locally → complete local workflows → test the local application → integrate APIs → validate end-to-end behavior.**

The API integration stage should replace local data operations with backend operations rather than require the website to be rebuilt.

---

# 2. Scope of work

## Included in the fleet-owner website

1. Simulated phone-number and OTP sign-in
2. Fleet-owner workspace and session handling
3. Dashboard and summary cards
4. Transport request list and detail
5. Freight estimate and breakdown
6. Accept/reject transport request
7. Vehicle management
8. Vehicle availability
9. Driver list and details
10. Vehicle-driver associations
11. RC/document upload interface and verification states
12. Vehicle and driver eligibility checks
13. Assignment creation and conflict prevention
14. Assignment list and detail
15. Driver acknowledgement deadline and timeout visibility
16. Trip milestones and status
17. Exception handling and reassignment
18. Notifications
19. Required pooling demonstration using two trucks and three consignments
20. Multi-leg allocation and invalid-fit rejection
21. Driver subscription display at ₹899 per driver per month
22. Simulated subscription payment and subscription history
23. Responsive desktop, tablet and mobile web layouts
24. Local data persistence and repeatable demo data
25. API integration after local completion

## Out of scope for the local demo

- Vendor website implementation
- Driver mobile app implementation
- Platform admin console
- Live GPS or telematics
- Production SMS/OTP provider
- Production payment gateway
- Real UPI, card or bank payment
- Production recurring billing or AutoPay
- Production KYC or official RC verification integration
- Real-world settlement, payouts or refunds
- Backend functionality being reimplemented as production services inside the frontend

The local application may simulate the user-facing behavior needed for demonstration, but it must label simulated operations honestly.

---

# 3. Development stages and version numbering

The plan is divided into seven stages.

| Version range | Stage                                              | Completion outcome                                 |
| ------------- | -------------------------------------------------- | -------------------------------------------------- |
| 0.1–0.9       | Foundations                                        | Project structure and local architecture ready     |
| 1.1–1.9       | Authentication and dashboard                       | Owner can sign in and use the dashboard            |
| 2.1–2.9       | Requests and freight estimates                     | Request workflow works locally                     |
| 3.1–3.9       | Vehicles, drivers and documents                    | Fleet data can be managed locally                  |
| 4.1–4.9       | Eligibility, assignments and trips                 | Core operational workflow works locally            |
| 5.1–5.9       | Pooling, notifications, subscriptions and local QA | Essential demo is complete and repeatable          |
| 6.1–6.9       | Backend API integration                            | Local services are replaced by real API operations |

The version numbers are task identifiers. They do not imply that every task must be a separate public software release.

## Definition of a completed task

A task is complete only when:

- Its deliverable exists.
- Its acceptance criteria pass.
- The feature works in the local application.
- Loading, empty, failure and success states are handled where relevant.
- No unfinished action is presented as if it succeeded.
- Any unresolved business decision is documented.
- The task has been checked against its dependencies.

---

# 4. Team ownership and working agreement

## Frontend Developer

The frontend developer owns:

- Project setup and interface
- Page routing and navigation
- Reusable UI components
- Local data models and demo data
- Local persistence
- Local service and business-logic layer
- Local workflow validation
- Mock authentication
- Form validation
- Local document workflow
- Local eligibility and assignment behavior
- Frontend tests and responsive QA
- API integration in Version 6.x
- Local run and demo instructions

The local implementation is not intended to replace the production backend. It exists so the frontend can be built, exercised and demonstrated independently.

## Backend Developer

The backend developer independently owns:

- Backend architecture
- Database schema and migrations
- Authentication/session APIs
- Owner-scoped authorization
- Request, vehicle, driver and assignment APIs
- Freight estimation logic and backend rate data
- Backend eligibility and conflict validation
- Private document storage and access control
- Subscription records and simulated transaction endpoints
- Notifications and audit history
- Backend tests and API contracts
- Backend environment and deployment configuration

## Shared responsibilities

Both developers should agree on:

- Data fields and naming
- Canonical status values
- API request and response structures
- Error and conflict response format
- Demo owner and seeded records
- Eligibility reason codes
- Assignment lifecycle
- Subscription representation
- Local-to-backend mapping
- End-to-end acceptance criteria

The backend developer does not need to deliver APIs before the frontend developer starts. The frontend should use its own local services until Version 6.x.

---

# 5. Local-first architecture

## 5.1 Required architecture

The frontend should be divided into four clear layers:

1. **UI layer:** Pages, forms, tables, cards, dialogs and status labels.
2. **Service layer:** Operations such as accepting a request, saving a vehicle or creating an assignment.
3. **Repository/data-access layer:** Reads and writes the current data source.
4. **Data model layer:** Consistent records for requests, vehicles, drivers, assignments, documents, notifications and subscriptions.

During Versions 0.x–5.x, the repository layer uses local data and local persistence.

During Version 6.x, the repository layer is connected to backend APIs.

Screens should not directly manipulate browser storage or depend on API-specific response structures.

## 5.2 Local data persistence

Choose the simplest persistence mechanism that satisfies the demo:

- Use browser storage for small, structured demo records where appropriate.
- Use IndexedDB or another suitable local mechanism if structured records and document blobs need to persist together.
- Keep demo seed data separate from user changes.
- Provide a predictable reset mechanism.

The exact local persistence technology is an implementation choice, but it must be selected during Version 0.x and documented.

**Acceptance requirement:** Refreshing the application must not unexpectedly erase saved requests, vehicles, assignments or subscription state during normal use.

A deliberate reset may restore the seeded demo dataset.

## 5.3 Local service modules

Create separate modules for:

- `authService`
- `dashboardService`
- `requestService`
- `freightEstimateService`
- `vehicleService`
- `driverService`
- `documentService`
- `eligibilityService`
- `assignmentService`
- `tripService`
- `poolingService`
- `notificationService`
- `subscriptionService`

Names may change to match the chosen codebase conventions, but responsibilities must remain separated.

## 5.4 Local mode versus API mode

During Versions 0.x–5.x:

- Local mode is the default.
- Features use local services.
- Local actions update the local data source.
- No real backend API is required.
- Local data and mock behavior are clearly documented.

During Version 6.x:

- API mode is introduced.
- Services use backend endpoints.
- Backend responses become authoritative.
- API errors and conflicts are surfaced.
- Local demo behavior remains available for development when practical.

Do not scatter mode checks throughout page components. Keep the mode selection and data-source switch in the service/repository layer.

---

# 6. Version 0 — Project foundations

## 0.1 — Initialize the frontend project

**Owner:** Frontend

**Dependencies:** None

**Deliverables:**

- Project initialized
- Package configuration
- Development and build commands

**Acceptance criteria:**

- Application starts locally.
- Build completes.
- No unrelated starter-page content remains.

## 0.2 — Establish the folder structure

**Owner:** Frontend

**Dependencies:** 0.1

**Deliverables:**

- Pages
- Components
- Layouts
- Services
- Repositories
- Models/types
- Local data
- Tests
- Assets

**Acceptance criteria:**

- Pages are separated from data operations.
- Local data access is centralized.
- Folder responsibilities are documented.

## 0.3 — Create the application entry point

**Owner:** Frontend

**Dependencies:** 0.1

**Deliverables:**

- Root application
- Main layout
- Initial page rendering

**Acceptance criteria:**

- Application renders without errors.
- Root structure supports additional pages.

## 0.4 — Configure local environment settings

**Owner:** Frontend

**Dependencies:** 0.1

**Deliverables:**

- Example environment configuration
- Local application configuration
- Development instructions

**Acceptance criteria:**

- Local mode works without backend configuration.
- No credentials are committed.
- Missing configuration produces a useful message.

## 0.5 — Establish VT branding

**Owner:** Frontend

**Dependencies:** 0.3

**Deliverables:**

- VT branding
- Typography
- Initial colors
- Page background and surface styles

**Acceptance criteria:**

- Screens consistently use VT branding.
- Old HOH references are not presented as the current product brand.
- Assets and styling are easy to update.

## 0.6 — Build the responsive application shell

**Owner:** Frontend

**Dependencies:** 0.3, 0.5

**Deliverables:**

- Navigation
- Page header
- Main content area
- Responsive navigation

**Acceptance criteria:**

- Navigation works on desktop and mobile.
- Content does not overlap the navigation.
- Long pages remain usable.

## 0.7 — Configure application routes

**Owner:** Frontend

**Dependencies:** 0.6

**Deliverables:**

- Authentication routes
- Dashboard route
- Requests routes
- Fleet routes
- Assignments routes
- Pooling route
- Notifications route
- Subscription routes

**Acceptance criteria:**

- Every planned page has a route.
- Unknown routes show a not-found page.
- Protected pages can be identified.

## 0.8 — Build shared UI components

**Owner:** Frontend

**Dependencies:** 0.5

**Deliverables:**

- Buttons
- Text fields
- Select fields
- Cards
- Status badges
- Tables/lists
- Dialogs
- Loading indicators
- Form error display

**Acceptance criteria:**

- Components support disabled and loading states.
- Shared styling is consistent.
- Components are reusable across pages.

## 0.9 — Implement common page states

**Owner:** Frontend

**Dependencies:** 0.8

**Deliverables:**

- Loading state
- Empty state
- Error state
- Confirmation state
- Access-denied state
- Retry state

**Acceptance criteria:**

- States are visually consistent.
- Failed operations do not appear successful.
- Empty data is not confused with an error.

---

# 7. Version 0.10 — Local data architecture

## 0.10 — Define core data models

**Owner:** Frontend

**Dependencies:** 0.2

**Deliverables:**

- Owner
- Transport request
- Freight estimate
- Vehicle
- Driver
- Document
- Assignment
- Trip milestone
- Exception
- Notification
- Subscription
- Simulated transaction

**Acceptance criteria:**

- Models use consistent identifiers and field names.
- Relationships between records are defined.
- Unknown or optional data can be represented safely.

## 0.11 — Define status values

**Owner:** Frontend

**Dependencies:** 0.10

**Deliverables:**

- Local status definitions for each record type

**Acceptance criteria:**

- Statuses are centralized rather than scattered as arbitrary strings.
- UI labels are separated from stored status values.
- Unknown values do not break rendering.

**Note:** Local statuses must later be mapped to the backend's agreed canonical values.

## 0.12 — Implement local repository

**Owner:** Frontend

**Dependencies:** 0.10

**Deliverables:**

- Local read/write functions
- Identifier generation
- Record update and deletion operations where required

**Acceptance criteria:**

- UI components do not write directly to browser storage.
- Data operations return consistent results.
- Invalid operations can be reported.

## 0.13 — Add local persistence

**Owner:** Frontend

**Dependencies:** 0.12

**Deliverables:**

- Persistent local storage
- Data loading during application startup

**Acceptance criteria:**

- Saved data survives a page refresh.
- Corrupt or unavailable local data produces a recoverable state.
- Reset behavior is documented.

## 0.14 — Create seeded demo data

**Owner:** Frontend

**Dependencies:** 0.10–0.13

**Deliverables:**

- Demo owner
- Requests
- Vehicles
- Drivers
- Documents and verification states
- Assignments
- Notifications
- Subscription examples

**Acceptance criteria:**

- Records reference valid related identifiers.
- The initial demo state is consistent.
- Seed data can be restored.

## 0.15 — Implement demo reset

**Owner:** Frontend

**Dependencies:** 0.14

**Deliverables:**

- Reset action or development reset procedure

**Acceptance criteria:**

- Reset restores a known initial state.
- Reset behavior is explicit.
- Reset cannot occur accidentally through ordinary navigation.

## 0.16 — Build local service interface

**Owner:** Frontend

**Dependencies:** 0.12

**Deliverables:**

- Service methods for the core entities

**Acceptance criteria:**

- Pages call services instead of accessing storage directly.
- Service responsibilities are documented.
- Service inputs and outputs are predictable.

## 0.17 — Add local operation feedback

**Owner:** Frontend

**Dependencies:** 0.16

**Deliverables:**

- Consistent local operation result handling
- Success/error messages

**Acceptance criteria:**

- Successful operations update the UI.
- Failed operations show a useful message.
- Service failure does not silently mutate unrelated data.

## 0.18 — Establish frontend test setup

**Owner:** Frontend

**Dependencies:** 0.1

**Deliverables:**

- Test command
- Component test
- Service test

**Acceptance criteria:**

- Tests run locally.
- At least one component and one service test pass.
- Failures are visible and actionable.

---

# 8. Version 1 — Authentication and dashboard

## 1.1 — Build application initialization

**Owner:** Frontend

**Dependencies:** 0.6, 0.13

**Deliverable:** Initial session-loading screen.

**Acceptance criteria:**

- Existing local session is resolved.
- Loading is visible.
- Invalid local session does not authenticate the owner.

## 1.2 — Build phone sign-in

**Owner:** Frontend

**Dependencies:** 1.1

**Deliverable:** Phone number form.

**Acceptance criteria:**

- Required input is validated.
- Invalid input shows an error.
- Sign-in is clearly identified as demo authentication.

## 1.3 — Implement local OTP request

**Owner:** Frontend

**Dependencies:** 1.2

**Deliverable:** Local OTP request operation.

**Acceptance criteria:**

- Local service moves the flow to OTP verification.
- No SMS is sent.
- Demo OTP behavior is documented.

## 1.4 — Build OTP verification screen

**Owner:** Frontend

**Dependencies:** 1.3

**Deliverable:** OTP input, verify action and back action.

**Acceptance criteria:**

- Empty/invalid input is handled.
- User can correct the phone number.
- The screen does not claim real SMS delivery.

## 1.5 — Implement local OTP verification

**Owner:** Frontend

**Dependencies:** 1.4

**Deliverable:** Local verification logic.

**Acceptance criteria:**

- A configured demo account can sign in.
- Incorrect OTP does not authenticate.
- Successful verification creates local session state.
- Demo rules are clearly documented.

## 1.6 — Implement local session handling

**Owner:** Frontend

**Dependencies:** 1.5

**Deliverable:** Authenticated, unauthenticated and expired-session states.

**Acceptance criteria:**

- Protected routes require a local session.
- Sign-out clears the active local session.
- Refreshing does not unexpectedly lose a valid demo session.

## 1.7 — Implement owner workspace resolution

**Owner:** Frontend

**Dependencies:** 1.6

**Deliverable:** Current demo owner/workspace context.

**Acceptance criteria:**

- Current owner comes from the local session.
- All local queries use the current owner context.
- Owner-specific data is not mixed between demo accounts.

## 1.8 — Build profile and sign-out

**Owner:** Frontend

**Dependencies:** 1.7

**Deliverable:** Profile/workspace display and sign-out.

**Acceptance criteria:**

- Owner information is displayed correctly.
- Sign-out returns to authentication.
- Protected pages cannot be accessed after sign-out.

## 1.9 — Authentication acceptance test

**Owner:** Frontend

**Dependencies:** 1.1–1.8

**Deliverable:** Tested local sign-in workflow.

**Acceptance criteria:**

- Demo owner can sign in.
- Incorrect OTP fails.
- Sign-out works.
- Owner context remains consistent after refresh.

---

# 9. Version 1.10 — Dashboard

## 1.10 — Build dashboard layout

**Owner:** Frontend

**Dependencies:** 0.6, 1.7

**Deliverable:** Dashboard sections and summary cards.

**Acceptance criteria:**

- Dashboard opens after sign-in.
- Cards fit desktop and mobile layouts.
- Sections are clearly labeled.

## 1.11 — Calculate incoming request summary

**Owner:** Frontend

**Dependencies:** 1.10, 0.14

**Deliverable:** Local request count.

**Acceptance criteria:**

- Count is derived from local request records.
- Count changes after request actions.
- Count does not rely on hard-coded display values.

## 1.12 — Calculate assignment summary

**Owner:** Frontend

**Dependencies:** 1.10, 0.14

**Deliverable:** Active assignment summary.

**Acceptance criteria:**

- Count is derived from local assignment records.
- Completed and inactive records are treated according to the local status definitions.
- Summary matches the assignment list.

## 1.13 — Calculate fleet availability summary

**Owner:** Frontend

**Dependencies:** 1.10, 0.14

**Deliverable:** Available vehicle summary.

**Acceptance criteria:**

- Availability follows local vehicle and assignment state.
- A vehicle with a conflicting active assignment is not falsely shown as free.
- Summary matches the fleet list.

## 1.14 — Add verification attention summary

**Owner:** Frontend

**Dependencies:** 1.10, 0.14

**Deliverable:** Documents requiring attention.

**Acceptance criteria:**

- Pending and rejected document states are represented.
- Uploaded does not mean verified.
- Summary matches vehicle/document records.

## 1.15 — Add acknowledgement attention summary

**Owner:** Frontend

**Dependencies:** 1.10, 0.14

**Deliverable:** Acknowledgement attention cue.

**Acceptance criteria:**

- Uses stored assignment timestamp and acknowledgement state.
- Overdue assignments are visible.
- Alerting does not automatically cancel an assignment.

## 1.16 — Add subscription summary

**Owner:** Frontend

**Dependencies:** 1.10, 0.14

**Deliverable:** Subscription status cue.

**Acceptance criteria:**

- Uses local subscription records.
- Price is ₹899 per driver per month.
- No subscription is shown as active unless local simulated payment has succeeded.

## 1.17 — Implement dashboard empty and error states

**Owner:** Frontend

**Dependencies:** 1.11–1.16

**Deliverable:** Dashboard fallback states.

**Acceptance criteria:**

- Empty lists are represented clearly.
- Local data errors are not shown as successful empty data.
- Recovery or reset instructions are available where appropriate.

## 1.18 — Dashboard acceptance test

**Owner:** Frontend

**Dependencies:** 1.17

**Deliverable:** Verified local dashboard.

**Acceptance criteria:**

- Dashboard totals reconcile with local records.
- Actions on other pages update the dashboard.
- Refresh preserves the intended data.

---

# 10. Version 2 — Transport requests and freight estimates

## 2.1 — Build request list

**Owner:** Frontend

**Dependencies:** 0.8, 1.7

**Deliverable:** Transport request list.

**Acceptance criteria:**

- Shows route, cargo summary, schedule, estimate and status where available.
- Layout works on narrow screens.
- Empty state is available.

## 2.2 — Load requests from local service

**Owner:** Frontend

**Dependencies:** 2.1, 0.16

**Deliverable:** Local request list integration.

**Acceptance criteria:**

- Request list is generated from local records.
- Newly created or updated records appear.
- No real API is required.

## 2.3 — Add request search and filters

**Owner:** Frontend

**Dependencies:** 2.2

**Deliverable:** Search and status filters.

**Acceptance criteria:**

- Search and filters operate on local records.
- Clearing filters restores the complete list.
- Unknown status values do not break the page.

## 2.4 — Build request detail page

**Owner:** Frontend

**Dependencies:** 2.1

**Deliverable:** Request detail layout.

**Acceptance criteria:**

- Displays route/stops, cargo, schedule, constraints and status where supplied.
- Missing data is not replaced with invented values.
- The request identifier is consistent with the list.

## 2.5 — Load request detail locally

**Owner:** Frontend

**Dependencies:** 2.4, 0.16

**Deliverable:** Local request detail service.

**Acceptance criteria:**

- Selected request is loaded from local data.
- Missing request shows a not-found state.
- Request detail matches the list record.

## 2.6 — Build freight estimate breakdown

**Owner:** Frontend

**Dependencies:** 2.4, 0.10

**Deliverable:** Estimate total and breakdown display.

**Acceptance criteria:**

- All displayed amounts come from seeded/local estimate data or approved local calculation logic.
- The estimate is labeled as an estimate.
- Missing rate/toll inputs are not invented.

## 2.7 — Implement local freight estimate behavior

**Owner:** Frontend

**Dependencies:** 2.6

**Deliverable:** Local estimate service.

**Acceptance criteria:**

- Estimate records are associated with the correct request.
- Calculation inputs and assumptions are documented.
- The interface can later accept a backend-provided estimate without redesigning the page.

## 2.8 — Implement local accept request action

**Owner:** Frontend

**Dependencies:** 2.5

**Deliverable:** Accept request operation.

**Acceptance criteria:**

- Confirmation is shown where appropriate.
- Local request status changes after successful service operation.
- Dashboard and request list reflect the change.
- Invalid transitions are rejected.

## 2.9 — Implement local reject request action

**Owner:** Frontend

**Dependencies:** 2.5

**Deliverable:** Reject request operation.

**Acceptance criteria:**

- Request is rejected only after confirmation.
- Local state changes consistently.
- Failed validation preserves the previous status.

## 2.10 — Implement request status mapping

**Owner:** Frontend

**Dependencies:** 2.8, 2.9

**Deliverable:** Central status labels and styles.

**Acceptance criteria:**

- Stored values are separate from visible labels.
- Status colors and labels are consistent.
- Unknown status values are handled safely.

## 2.11 — Request acceptance test

**Owner:** Frontend

**Dependencies:** 2.1–2.10

**Deliverable:** Tested request workflow.

**Acceptance criteria:**

- Owner can view request list and details.
- Estimate is visible.
- Accept/reject changes local state.
- Refresh preserves the resulting state.
- Dashboard summary updates.

---

# 11. Version 3 — Vehicles, drivers and documents

## 3.1 — Build vehicle list

**Owner:** Frontend

**Dependencies:** 0.8, 1.7

**Deliverable:** Fleet list page.

**Acceptance criteria:**

- Shows registration, category, body type, availability and verification state where available.
- Empty state is supported.
- Responsive layout is usable.

## 3.2 — Implement local vehicle listing

**Owner:** Frontend

**Dependencies:** 3.1, 0.16

**Deliverable:** Local vehicle list service.

**Acceptance criteria:**

- Data comes from local records.
- Vehicle changes appear in the list.
- Records are associated with the current demo owner.

## 3.3 — Build vehicle create form

**Owner:** Frontend

**Dependencies:** 3.1

**Deliverable:** Vehicle form.

**Acceptance criteria:**

- Required fields follow the agreed local model.
- Registration and numeric fields are validated.
- Payload, volume, dimensions and body type are kept distinct.

## 3.4 — Implement local vehicle creation

**Owner:** Frontend

**Dependencies:** 3.3, 0.12

**Deliverable:** Vehicle creation service.

**Acceptance criteria:**

- A valid vehicle is saved locally.
- Invalid or duplicate registration is handled.
- New vehicle appears in the list after saving and refreshing.

## 3.5 — Build vehicle edit form

**Owner:** Frontend

**Dependencies:** 3.3

**Deliverable:** Vehicle edit screen.

**Acceptance criteria:**

- Existing values are loaded.
- Fields can be updated.
- Save/cancel behavior is clear.

## 3.6 — Implement local vehicle update

**Owner:** Frontend

**Dependencies:** 3.5

**Deliverable:** Vehicle update service.

**Acceptance criteria:**

- Updated values persist.
- Invalid updates are rejected.
- Assignment conflicts are not silently invalidated.

## 3.7 — Build vehicle detail page

**Owner:** Frontend

**Dependencies:** 3.1

**Deliverable:** Vehicle detail.

**Acceptance criteria:**

- Displays vehicle specifications, availability, documents and verification states.
- Missing values are handled.
- Navigation back to the fleet list works.

## 3.8 — Build document list and upload interface

**Owner:** Frontend

**Dependencies:** 3.7

**Deliverable:** Document list and file selection UI.

**Acceptance criteria:**

- Selected file is shown before upload.
- File constraints are documented.
- Upload status and verification status are separate.

## 3.9 — Implement local document upload state

**Owner:** Frontend

**Dependencies:** 3.8, 0.12

**Deliverable:** Local document record and upload flow.

**Acceptance criteria:**

- Document metadata is saved locally.
- Selected file is handled using the chosen local persistence mechanism.
- The interface distinguishes upload completion from verification.
- Local upload does not claim official RC verification.

## 3.10 — Build document verification display

**Owner:** Frontend

**Dependencies:** 3.9

**Deliverable:** Pending, verified, rejected and manual/demo status display where applicable.

**Acceptance criteria:**

- Verification state comes from the local record.
- Manual/demo verification is labeled.
- Rejection reason is displayed only when supplied.

## 3.11 — Build driver list

**Owner:** Frontend

**Dependencies:** 0.8, 1.7

**Deliverable:** Driver list page.

**Acceptance criteria:**

- Shows associated demo drivers.
- Relevant status and association are visible.
- Unnecessary personal information is not displayed.

## 3.12 — Implement local driver listing and details

**Owner:** Frontend

**Dependencies:** 3.11, 0.16

**Deliverable:** Local driver service and detail page.

**Acceptance criteria:**

- Driver detail matches the selected record.
- Missing driver shows a safe not-found state.
- Driver association is visible.

## 3.13 — Build vehicle availability control

**Owner:** Frontend

**Dependencies:** 3.7

**Deliverable:** Availability control.

**Acceptance criteria:**

- Current availability is displayed.
- Pending update is visible.
- Invalid changes show an error.

## 3.14 — Implement local availability updates

**Owner:** Frontend

**Dependencies:** 3.13

**Deliverable:** Local availability operation.

**Acceptance criteria:**

- Availability persists.
- A vehicle with a conflicting active assignment cannot be marked available incorrectly.
- Fleet summary updates.

## 3.15 — Implement local vehicle-driver association

**Owner:** Frontend

**Dependencies:** 3.12

**Deliverable:** Association display and permitted association operation if required by the demo.

**Acceptance criteria:**

- Associations reference valid records.
- Invalid associations are rejected.
- Vehicle and driver pages remain consistent.

## 3.16 — Fleet management acceptance test

**Owner:** Frontend

**Dependencies:** 3.1–3.15

**Deliverable:** Tested fleet/driver/document workflow.

**Acceptance criteria:**

- Vehicle creation and editing work.
- Driver list/detail work.
- Availability updates persist.
- Document status is visible.
- Refresh preserves local data.
- Verification is not fabricated.

---

# 12. Version 4 — Eligibility, assignments and trips

## 4.1 — Define local eligibility inputs

**Owner:** Frontend

**Dependencies:** 0.10, 2.5, 3.7, 3.12

**Deliverable:** Eligibility input model.

**Acceptance criteria:**

- Inputs include the relevant vehicle specifications, cargo requirements, route/time constraints and availability.
- Units are consistent.
- Missing inputs can be represented.

## 4.2 — Implement local vehicle eligibility service

**Owner:** Frontend

**Dependencies:** 4.1

**Deliverable:** Local eligibility calculation.

**Acceptance criteria:**

- Candidate vehicles are evaluated against documented demo rules.
- Invalid-fit vehicles are rejected.
- Each rejection has a reason.
- Assumptions are explicitly documented for later backend alignment.

## 4.3 — Build vehicle eligibility screen

**Owner:** Frontend

**Dependencies:** 4.2

**Deliverable:** Candidate vehicle selection UI.

**Acceptance criteria:**

- Eligible and ineligible vehicles are distinguishable.
- Rejection reasons are readable.
- Ineligible vehicles cannot be selected for assignment.

## 4.4 — Implement local driver eligibility service

**Owner:** Frontend

**Dependencies:** 4.1, 3.12, 3.15

**Deliverable:** Local driver candidate evaluation.

**Acceptance criteria:**

- Driver association and availability are checked.
- Conflicts are represented.
- Ineligible drivers are not selectable.

## 4.5 — Build driver selection screen

**Owner:** Frontend

**Dependencies:** 4.4

**Deliverable:** Eligible driver selection.

**Acceptance criteria:**

- Eligible options are clearly displayed.
- Empty candidate state is supported.
- Selection updates when vehicle selection changes.

## 4.6 — Implement local conflict detection

**Owner:** Frontend

**Dependencies:** 4.2, 4.4

**Deliverable:** Shared local conflict-checking logic.

**Acceptance criteria:**

- Conflicting active assignments are detected.
- A vehicle or driver cannot be assigned to incompatible overlapping work.
- Conflict logic is centralized and testable.

## 4.7 — Build assignment confirmation

**Owner:** Frontend

**Dependencies:** 4.3, 4.5

**Deliverable:** Assignment review dialog.

**Acceptance criteria:**

- Shows request, vehicle and driver.
- User can cancel.
- Confirmation does not itself create the assignment.

## 4.8 — Implement local assignment creation

**Owner:** Frontend

**Dependencies:** 4.6, 4.7

**Deliverable:** Assignment service.

**Acceptance criteria:**

- Eligibility is rechecked when creating an assignment.
- Assignment is saved locally.
- Conflicts and invalid fit are rejected.
- Duplicate submission is prevented or handled safely.

## 4.9 — Build assignment success state

**Owner:** Frontend

**Dependencies:** 4.8

**Deliverable:** Assignment confirmation screen.

**Acceptance criteria:**

- Shows the created assignment.
- Assignment appears in the assignment list.
- Refresh preserves the assignment.

## 4.10 — Build assignments list

**Owner:** Frontend

**Dependencies:** 4.8

**Deliverable:** Assignments list page.

**Acceptance criteria:**

- Displays the locally saved assignments.
- Status filters work.
- Dashboard count matches the list.

## 4.11 — Build assignment detail page

**Owner:** Frontend

**Dependencies:** 4.10

**Deliverable:** Assignment details and timeline.

**Acceptance criteria:**

- Shows request, vehicle, driver, status and milestones.
- Related record links work.
- Missing related data is handled safely.

## 4.12 — Implement acknowledgement deadline logic

**Owner:** Frontend

**Dependencies:** 4.8, 4.11

**Deliverable:** Local acknowledgement deadline and overdue calculation.

**Acceptance criteria:**

- One-hour deadline is calculated from the stored assignment timestamp, consistent with the source specification.
- Acknowledgement state is distinguished from the deadline.
- Overdue state is visible.
- The frontend does not silently cancel an assignment.

## 4.13 — Build trip milestone display

**Owner:** Frontend

**Dependencies:** 4.11

**Deliverable:** Trip status and milestone timeline.

**Acceptance criteria:**

- Milestones use stored local records.
- Missing milestones are not fabricated.
- No live GPS claim is made.

## 4.14 — Implement local milestone updates

**Owner:** Frontend

**Dependencies:** 4.13

**Deliverable:** Local milestone operation for the demo.

**Acceptance criteria:**

- Allowed demo updates persist.
- Status transitions follow the documented local rules.
- Timeline and detail page stay consistent.

## 4.15 — Build exception display

**Owner:** Frontend

**Dependencies:** 4.11

**Deliverable:** Exception reason and status.

**Acceptance criteria:**

- Exception is visible on the relevant assignment.
- The next action is clear where applicable.
- Exception status remains consistent across pages.

## 4.16 — Build reassignment options

**Owner:** Frontend

**Dependencies:** 4.2, 4.4, 4.15

**Deliverable:** Replacement vehicle/driver selection.

**Acceptance criteria:**

- Candidate replacements pass local eligibility checks.
- Existing assignment remains visible.
- Conflicts are rejected.

## 4.17 — Implement local reassignment

**Owner:** Frontend

**Dependencies:** 4.16

**Deliverable:** Reassignment operation and history.

**Acceptance criteria:**

- Reassignment is saved locally.
- Previous assignment details are preserved in history.
- Replacement fit and conflicts are rechecked.
- Failed reassignment leaves the existing assignment unchanged.

## 4.18 — Assignment workflow acceptance test

**Owner:** Frontend

**Dependencies:** 4.1–4.17

**Deliverable:** Tested local request-to-assignment workflow.

**Acceptance criteria:**

- A suitable vehicle and driver can be assigned.
- Invalid fit is rejected.
- Conflicting assignment is rejected.
- Assignment state survives refresh.
- Acknowledgement deadline is visible.
- Reassignment history is preserved.

---

# 13. Version 5 — Pooling, notifications and subscriptions

## 5.1 — Create the seeded pooling scenario

**Owner:** Frontend

**Dependencies:** 0.14, 4.1

**Deliverable:**

- Two trucks
- Three consignments
- Multi-leg allocation records
- At least one invalid-fit case

**Acceptance criteria:**

- Every record has a consistent identifier.
- Legs and allocations reference valid records.
- Scenario can be restored using demo reset.

## 5.2 — Build pooling overview

**Owner:** Frontend

**Dependencies:** 5.1

**Deliverable:** Pooling overview page.

**Acceptance criteria:**

- Displays two trucks and three consignments.
- Demo data is clearly identified.
- The page does not imply production optimization.

## 5.3 — Build multi-leg allocation display

**Owner:** Frontend

**Dependencies:** 5.2

**Deliverable:** Leg-by-leg allocation view.

**Acceptance criteria:**

- Allocations are displayed in a clear order.
- Each leg shows its relevant truck/consignment relationship.
- Missing allocation is not filled in automatically without a documented rule.

## 5.4 — Implement local pooling eligibility checks

**Owner:** Frontend

**Dependencies:** 5.1, 4.2

**Deliverable:** Local pooling fit-check operation.

**Acceptance criteria:**

- At least one invalid fit is rejected.
- Rejection includes a clear reason.
- Rules are documented as local demo rules pending backend alignment.

## 5.5 — Build pooling rejection explanation

**Owner:** Frontend

**Dependencies:** 5.4

**Deliverable:** Eligible/rejected allocation display.

**Acceptance criteria:**

- Eligible and rejected cases are distinguishable.
- Rejection reason is visible.
- The UI does not imply that an invalid allocation succeeded.

## 5.6 — Build pooling cost display

**Owner:** Frontend

**Dependencies:** 5.1

**Deliverable:** Cost/estimate breakdown where data is available.

**Acceptance criteria:**

- Amounts come from seeded data or documented local calculations.
- Calculation assumptions are visible where necessary.
- Missing inputs are not invented.

## 5.7 — Implement pooling reset and replay

**Owner:** Frontend

**Dependencies:** 5.1–5.6

**Deliverable:** Repeatable pooling scenario.

**Acceptance criteria:**

- Demo reset restores the scenario.
- The scenario can be replayed without manually repairing records.
- Reset behavior is documented.

## 5.8 — Pooling acceptance test

**Owner:** Frontend

**Dependencies:** 5.1–5.7

**Deliverable:** Tested pooling demonstration.

**Acceptance criteria:**

- Two trucks are displayed.
- Three consignments are displayed.
- Multi-leg allocation is visible.
- At least one invalid-fit case is rejected.
- Scenario can be reset and replayed.

## 5.9 — Build notification centre

**Owner:** Frontend

**Dependencies:** 0.8, 1.7

**Deliverable:** Notification list.

**Acceptance criteria:**

- Displays local notifications.
- Shows read/unread status.
- Empty state is supported.

## 5.10 — Implement local notification generation

**Owner:** Frontend

**Dependencies:** 5.9, 4.8, 4.12, 4.15

**Deliverable:** Local notification service.

**Acceptance criteria:**

- Relevant local demo events can generate notifications.
- Notifications reference the correct records.
- Duplicate notifications are handled consistently.

## 5.11 — Implement notification navigation and read state

**Owner:** Frontend

**Dependencies:** 5.10

**Deliverable:** Related-record navigation and read/unread actions.

**Acceptance criteria:**

- Notification opens the relevant local record.
- Read state persists.
- Missing related records show a safe error state.

## 5.12 — Notification acceptance test

**Owner:** Frontend

**Dependencies:** 5.9–5.11

**Deliverable:** Tested local notification workflow.

**Acceptance criteria:**

- Relevant demo events produce notifications.
- Notifications open the right record.
- Read state survives refresh.

---

# 14. Version 5.20 — Driver subscription and simulated payment

## 5.20 — Define local subscription model

**Owner:** Frontend

**Dependencies:** 0.10

**Deliverable:** Local subscription and transaction records.

**Acceptance criteria:**

- Subscription is associated with a driver.
- Price is represented as ₹899 per driver per month.
- Transaction records are separate from freight/order records.

## 5.21 — Build subscription overview

**Owner:** Frontend

**Dependencies:** 5.20

**Deliverable:** Subscription page and plan display.

**Acceptance criteria:**

- Shows ₹899 per driver per month.
- Identifies the driver associated with the subscription.
- Clearly labels the flow as a demo.

## 5.22 — Build driver selection for subscription

**Owner:** Frontend

**Dependencies:** 5.21, 3.12

**Deliverable:** Driver selector.

**Acceptance criteria:**

- Owner can select an appropriate driver.
- Selection is visible before confirmation.
- Existing subscription status is shown where available.

## 5.23 — Build checkout review

**Owner:** Frontend

**Dependencies:** 5.22

**Deliverable:** Subscription review page/dialog.

**Acceptance criteria:**

- Displays selected driver, plan and amount.
- No real payment method is requested.
- No real payment gateway is invoked.

## 5.24 — Implement local subscription attempt

**Owner:** Frontend

**Dependencies:** 5.23, 0.12

**Deliverable:** Local pending transaction.

**Acceptance criteria:**

- A pending transaction is created.
- Transaction reference is unique.
- Duplicate attempts are handled safely.

## 5.25 — Build simulated payment screen

**Owner:** Frontend

**Dependencies:** 5.24

**Deliverable:** Simulated payment result interface.

**Acceptance criteria:**

- Explicitly states that payment is simulated.
- No real money moves.
- Success, failure and cancellation can be demonstrated.

## 5.26 — Implement local simulated payment result

**Owner:** Frontend

**Dependencies:** 5.25

**Deliverable:** Local transaction resolution.

**Acceptance criteria:**

- Successful simulated payment activates the local subscription.
- Failed/cancelled payment leaves the subscription inactive.
- Repeating a result does not create inconsistent duplicate activation.

## 5.27 — Build subscription status and history

**Owner:** Frontend

**Dependencies:** 5.26

**Deliverable:** Subscription list/detail/history.

**Acceptance criteria:**

- Displays available local transaction and subscription records.
- Dates are shown only where stored.
- Subscription records remain separate from freight/order payments.

## 5.28 — Build subscription edge states

**Owner:** Frontend

**Dependencies:** 5.20–5.27

**Deliverable:** Pending, active, failed, cancelled, expired and unknown states where relevant.

**Acceptance criteria:**

- Status labels are consistent.
- Unknown states are safe.
- Unapproved access restrictions are not added.

## 5.29 — Subscription acceptance test

**Owner:** Frontend

**Dependencies:** 5.20–5.28

**Deliverable:** Tested local subscription flow.

**Acceptance criteria:**

- Owner can select a driver.
- ₹899 per driver per month is displayed.
- Simulated success activates the local subscription.
- Failure/cancel does not activate it.
- History persists after refresh.
- No real money moves.

---

# 15. Version 5.30 — Complete local QA

## 5.30 — Test the complete local journey

**Owner:** Frontend

**Dependencies:** 1.9, 2.11, 3.16, 4.18, 5.8, 5.12, 5.29

**Deliverable:** End-to-end local test.

**Acceptance criteria:**

- Demo owner signs in.
- Dashboard loads.
- Owner views a request.
- Estimate is shown.
- Request is accepted or rejected.
- Vehicle and driver are managed.
- Eligibility is checked.
- Assignment is created.
- Assignment appears in the list and detail.
- Notifications appear as expected.
- Subscription flow works.
- Refresh preserves intended state.

## 5.31 — Test invalid operations

**Owner:** Frontend

**Dependencies:** 5.30

**Deliverable:** Negative-case test results.

**Acceptance criteria:**

- Invalid vehicle fit is rejected.
- Assignment conflict is rejected.
- Invalid form data is rejected.
- Failed simulated payment does not activate subscription.
- Invalid state transitions do not corrupt local records.

## 5.32 — Test document states

**Owner:** Frontend

**Dependencies:** 3.9, 3.10

**Deliverable:** Document test.

**Acceptance criteria:**

- Upload state is distinct from verification.
- Failed upload is visible.
- Manual/demo verification is labeled.
- Document metadata remains associated with the correct vehicle.

## 5.33 — Test local persistence

**Owner:** Frontend

**Dependencies:** 5.30

**Deliverable:** Persistence test report.

**Acceptance criteria:**

- Requests, vehicles, assignments and subscriptions persist as intended.
- Refresh does not reset ordinary changes.
- Reset restores a known demo state.
- Corrupt/unavailable local storage is handled safely.

## 5.34 — Responsive QA

**Owner:** Frontend

**Dependencies:** All implemented pages

**Deliverable:** Desktop, tablet and mobile checklist.

**Acceptance criteria:**

- Navigation is usable.
- Forms and dialogs fit the screen.
- Tables/lists remain readable.
- Primary actions remain accessible.
- No critical layout overflow occurs.

## 5.35 — Local regression test

**Owner:** Frontend

**Dependencies:** 5.30–5.34

**Deliverable:** Regression checklist.

**Acceptance criteria:**

- Previously completed workflows still work.
- Shared components render consistently.
- No critical broken route remains.
- Major console/runtime errors are resolved.

## 5.36 — Document demo limitations

**Owner:** Frontend

**Dependencies:** 5.35

**Deliverable:** Local demo limitations document.

**Acceptance criteria:**

- Simulated authentication is disclosed.
- Local data behavior is disclosed.
- Simulated payment is disclosed.
- Manual/demo verification is disclosed.
- Live GPS and production integrations are not implied.

## 5.37 — Prepare local run instructions

**Owner:** Frontend

**Dependencies:** 5.36

**Deliverable:** Local setup and demo guide.

**Acceptance criteria:**

- Another developer can start the application.
- Demo account instructions are provided.
- Reset/replay instructions are included.
- No backend API is required to run the completed local demo.

## 5.38 — Local demo sign-off

**Owner:** Frontend

**Dependencies:** 5.30–5.37

**Deliverable:** Local demo release candidate.

**Acceptance criteria:**

- All essential local workflows pass.
- Required pooling scenario passes.
- Subscription simulation passes.
- Critical errors are resolved.
- Known simplifications are documented.

**Gate:** Version 6.x should start only after the local demo has been reviewed and accepted as functionally complete.

---

# 16. Version 6 — Backend API integration

This stage begins after the local website is working and tested.

The objective is to connect the existing interface to the backend without redesigning or rewriting the application.

## 6.1 — Review backend API contracts

**Owner:** Frontend + Backend

**Dependencies:** Local demo sign-off

**Deliverable:** Agreed API contract reference.

**Acceptance criteria:**

- Endpoints and methods are documented.
- Request and response schemas are agreed.
- Canonical statuses are documented.
- Authentication, error and conflict behavior is defined.
- Unresolved business decisions are identified.

## 6.2 — Map local models to backend models

**Owner:** Frontend + Backend

**Dependencies:** 6.1

**Deliverable:** Field mapping for each entity.

**Acceptance criteria:**

- Owner, request, estimate, vehicle, driver, document, assignment, trip, notification and subscription fields are mapped.
- Differences are documented.
- Data is not silently discarded.

## 6.3 — Implement API repository layer

**Owner:** Frontend

**Dependencies:** 6.1, 6.2

**Deliverable:** Backend-backed repository implementation.

**Acceptance criteria:**

- Existing service interfaces are retained where practical.
- Pages do not directly invoke ad hoc API requests.
- Backend responses are mapped consistently.

## 6.4 — Add API mode configuration

**Owner:** Frontend

**Dependencies:** 6.3

**Deliverable:** Configurable local/API data source.

**Acceptance criteria:**

- API mode can be selected through configuration.
- Local mode remains available for development where practical.
- The selected mode is documented.
- Data-source logic is not duplicated across pages.

## 6.5 — Integrate authentication APIs

**Owner:** Frontend

**Backend dependency:** Authentication/session APIs

**Dependencies:** 6.3, 6.4

**Deliverable:** API-backed sign-in and session.

**Acceptance criteria:**

- UI follows backend authentication responses.
- Invalid OTP does not authenticate.
- Session expiration is handled.
- Local mock authentication is not used accidentally in API mode.

## 6.6 — Integrate dashboard and workspace APIs

**Owner:** Frontend

**Backend dependency:** Workspace/dashboard APIs

**Dependencies:** 6.5

**Deliverable:** API-backed workspace and dashboard.

**Acceptance criteria:**

- Dashboard uses backend-confirmed records.
- Counts reconcile with backend lists.
- API errors are displayed.
- Owner scope is enforced by the backend.

## 6.7 — Integrate request and estimate APIs

**Owner:** Frontend

**Backend dependency:** Request and freight estimate APIs

**Dependencies:** 6.6

**Deliverable:** API-backed request list/detail/estimate/accept/reject.

**Acceptance criteria:**

- Request data comes from backend.
- Estimate comes from the backend contract.
- Accept/reject changes only after backend confirmation.
- Conflict and validation errors are displayed.

## 6.8 — Integrate vehicle and document APIs

**Owner:** Frontend

**Backend dependency:** Vehicle/document APIs

**Dependencies:** 6.7

**Deliverable:** API-backed vehicle CRUD, availability and document workflow.

**Acceptance criteria:**

- Vehicle changes persist in backend.
- Upload follows backend storage constraints.
- Verification state is backend-controlled.
- Private document access is handled according to the backend contract.

## 6.9 — Integrate driver and eligibility APIs

**Owner:** Frontend

**Backend dependency:** Driver and eligibility APIs

**Dependencies:** 6.8

**Deliverable:** API-backed driver data and candidate selection.

**Acceptance criteria:**

- Candidate eligibility comes from backend.
- Local eligibility is not treated as authoritative in API mode.
- Backend rejection reasons are displayed.
- Stale candidate selections are handled.

## 6.10 — Integrate assignment and trip APIs

**Owner:** Frontend

**Backend dependency:** Assignment, milestone and reassignment APIs

**Dependencies:** 6.9

**Deliverable:** API-backed assignment and trip workflows.

**Acceptance criteria:**

- Backend confirms assignments.
- Conflicts are surfaced.
- Milestones and deadlines use backend data.
- Reassignment history is preserved.
- UI does not fabricate successful assignment state.

## 6.11 — Integrate pooling APIs

**Owner:** Frontend

**Backend dependency:** Pooling/allocation APIs, if provided

**Dependencies:** 6.10

**Deliverable:** Backend-backed pooling scenario.

**Acceptance criteria:**

- Two trucks and three consignments remain demonstrable.
- Multi-leg allocations match backend records.
- Invalid-fit rejection comes from the backend in API mode.
- Local demo mode remains available where practical.

## 6.12 — Integrate notification APIs

**Owner:** Frontend

**Backend dependency:** Notification APIs

**Dependencies:** 6.10

**Deliverable:** API-backed notification list and read state.

**Acceptance criteria:**

- Notifications come from backend.
- Read state follows backend responses.
- Related records open correctly.
- Errors are handled safely.

## 6.13 — Integrate subscription APIs

**Owner:** Frontend

**Backend dependency:** Subscription and mock transaction APIs

**Dependencies:** 6.1, 6.4

**Deliverable:** API-backed subscription overview, transaction and history.

**Acceptance criteria:**

- ₹899 per driver per month is displayed.
- Subscription state comes from backend.
- Mock payment remains clearly labeled.
- Subscription activates only after backend-confirmed success.
- No real money moves.
- Pending entitlement rules are not implemented without approval.

## 6.14 — Reconcile local and backend status values

**Owner:** Frontend + Backend

**Dependencies:** 6.5–6.13

**Deliverable:** Final status mapping.

**Acceptance criteria:**

- Local labels map to canonical backend values.
- Unknown backend status is handled safely.
- Unsupported local transitions are not exposed as valid API operations.

## 6.15 — API error and conflict handling

**Owner:** Frontend

**Backend dependency:** Agreed error contract

**Dependencies:** 6.5–6.14

**Deliverable:** Consistent API error handling.

**Acceptance criteria:**

- Network failure is visible.
- Validation errors are mapped to fields where possible.
- Authorization errors are handled.
- Assignment conflicts do not create false success.
- Retry does not accidentally duplicate critical actions.

## 6.16 — API integration regression test

**Owner:** Frontend + Backend

**Dependencies:** 6.5–6.15

**Deliverable:** End-to-end integration test report.

**Acceptance criteria:**

- Authentication works against backend.
- Request workflow works against backend.
- Vehicle and driver workflows work against backend.
- Assignment and trip workflow works against backend.
- Pooling demo is verified against the agreed backend contract.
- Subscription simulation works against backend.
- Notifications are backend-backed.
- Owner-scoped access is verified.

## 6.17 — Final local/API mode verification

**Owner:** Frontend

**Dependencies:** 6.16

**Deliverable:** Verified application configuration.

**Acceptance criteria:**

- API mode uses backend services.
- Local mode uses local services when retained.
- No accidental mixing of local and backend state occurs.
- Setup instructions identify how to select each mode.

## 6.18 — API integration handoff

**Owner:** Frontend + Backend

**Dependencies:** 6.17

**Deliverable:** Final integration notes.

**Acceptance criteria:**

- API dependencies are documented.
- Known limitations are listed.
- Backend configuration instructions are included.
- Remaining issues have an explicit owner and status.

---

# 17. UI/UX screen inventory

The following screen inventory maps the supplied fleet-owner UI/UX specification to the version plan. Existing source screen IDs should be retained where they exist; any additional subscription screens are extensions for the confirmed subscription requirement.

| Screen                                             | Priority                                            | Local implementation | API integration |
| -------------------------------------------------- | --------------------------------------------------- | -------------------- | --------------- |
| F01 App initialization/session resolution          | P0                                                  | 1.1                  | 6.5             |
| F02 Phone sign-in                                  | P0                                                  | 1.2–1.3              | 6.5             |
| F03 OTP verification                               | P0                                                  | 1.4–1.5              | 6.5             |
| F04 Dashboard                                      | P0                                                  | 1.10–1.18            | 6.6             |
| F05 Transport requests list                        | P0                                                  | 2.1–2.3              | 6.7             |
| F06 Transport request details                      | P0                                                  | 2.4–2.7              | 6.7             |
| F07 Vehicle eligibility/selection                  | P0                                                  | 4.1–4.3              | 6.9             |
| F08 Driver selection/assignment confirmation       | P0                                                  | 4.4–4.9              | 6.9–6.10        |
| F09 Assignments/trips list                         | P0                                                  | 4.10                 | 6.10            |
| F10 Assignment/trip detail                         | P0                                                  | 4.11–4.14            | 6.10            |
| F11 Reassignment flow                              | Supporting priority; include in demo where feasible | 4.15–4.18            | 6.10            |
| F12 Vehicles list                                  | P0                                                  | 3.1–3.2              | 6.8             |
| F13 Add/edit vehicle                               | P0                                                  | 3.3–3.6              | 6.8             |
| F14 Vehicle detail/documents                       | P0                                                  | 3.7–3.10             | 6.8             |
| F15 Document upload/review feedback                | P0                                                  | 3.8–3.10             | 6.8             |
| F16 Drivers list                                   | P0                                                  | 3.11–3.12            | 6.9             |
| F17 Driver detail/vehicle association              | Supporting                                          | 3.12, 3.15           | 6.9             |
| F18 Vehicle availability                           | P0                                                  | 3.13–3.14            | 6.8             |
| F19 Pooling/leg allocation                         | P0 for required demo                                | 5.1–5.8              | 6.11            |
| F20 Notifications centre                           | P0                                                  | 5.9–5.12             | 6.12            |
| F21 Profile/workspace/sign-out                     | Supporting                                          | 1.7–1.8              | 6.5–6.6         |
| F22 Confirmation/loading/empty/error/access denied | P0                                                  | 0.9 and throughout   | 6.15            |
| Subscription overview/driver selection             | Required                                            | 5.20–5.23            | 6.13            |
| Simulated subscription payment                     | Required                                            | 5.24–5.26            | 6.13            |
| Subscription status/history                        | Required                                            | 5.27–5.29            | 6.13            |

---

# 18. Local business logic requirements

These are the minimum behaviors that must work before API integration starts.

## Requests and estimates

- Request status changes are reflected across all relevant pages.
- Accept/reject operations validate the current state.
- Estimate data is clearly distinguished from a confirmed quote.
- Local estimate assumptions are documented.

## Vehicles and drivers

- Vehicle creation and updates persist.
- Driver and vehicle associations remain consistent.
- Availability reflects local assignment conflicts.
- Invalid records are rejected.

## Eligibility and assignments

- Vehicle suitability is checked before assignment.
- Driver eligibility and availability are checked.
- Conflict detection is centralized.
- Eligibility is rechecked when creating the assignment.
- Invalid fit and conflicting assignments are rejected with reasons.
- Failed assignment attempts do not corrupt local data.

## Trips and reassignment

- Assignment timestamps are stored.
- One-hour acknowledgement deadline is visible.
- Overdue status does not automatically cancel an assignment.
- Trip milestones persist.
- Reassignment preserves previous assignment history.
- Failed reassignment leaves the previous state intact.

## Pooling

- Two trucks and three consignments are present.
- Multi-leg allocation is displayed.
- At least one invalid-fit case is rejected.
- The demo can be reset and replayed.

## Subscriptions

- Price is ₹899 per driver per month.
- The selected driver is visible before simulated checkout.
- Simulated success activates local subscription state.
- Simulated failure/cancellation does not activate it.
- Transaction history is retained.
- Subscription transactions are separate from freight/order payments.

---

# 19. Decisions that remain unresolved

The following decisions must not be silently invented. The local implementation should be structured so these can be changed when the product/backend owner confirms them.

| Decision                                   | Current status               | Handling                                                                                    |
| ------------------------------------------ | ---------------------------- | ------------------------------------------------------------------------------------------- |
| Subscription access restriction            | Unresolved                   | Do not block login, assignment or trip access without approval                              |
| Subscription term start                    | Unresolved                   | Use an explicit local demo rule only if needed and label it; confirm before API integration |
| Expiry date/timezone semantics             | Unresolved                   | Keep dates configurable and align with backend later                                        |
| Renewal behavior                           | Unresolved                   | Do not implement production recurring billing                                               |
| Cancellation/refund/grace period           | Unresolved                   | Do not invent policy                                                                        |
| Subscription renewal simulation            | Unresolved                   | Add only if approved                                                                        |
| OTP length and retry rules                 | Needs agreement              | Keep demo behavior configurable                                                             |
| Canonical request/assignment status values | Backend contract pending     | Map local values during Version 6.x                                                         |
| Vehicle catalogue and specification units  | Needs agreement              | Document local seed assumptions                                                             |
| Document file types and size limits        | Needs agreement              | Make local limits configurable                                                              |
| Document storage security                  | Backend-owned for production | Do not treat local storage as secure production document storage                            |
| Eligibility thresholds and rules           | Needs agreement              | Document demo assumptions and align with backend                                            |
| Freight estimate formulas/rates            | Needs agreement              | Use clearly labeled seeded/demo values until approved                                       |
| Reassignment approval requirements         | Needs agreement              | Avoid adding unapproved approval steps                                                      |
| Pooling allocation and cost formula        | Needs agreement              | Label demo calculations and align with backend                                              |
| Notification delivery outside the portal   | Not in local scope           | Local notifications only unless otherwise agreed                                            |
| Official RC/KYC verification               | Out of demo scope            | Show manual/demo states honestly                                                            |

---

# 20. Final acceptance checklist

## Local application

-

    Application starts without backend APIs.

-

    Local persistence works.

-

    Demo reset restores a known state.

-

    Simulated OTP sign-in works.

-

    Owner workspace is resolved.

-

    Dashboard summaries reflect local records.

-

    Request list and details work.

-

    Freight estimate is displayed.

-

    Accept/reject operations update local state.

-

    Vehicle create/edit/detail works.

-

    Driver list/detail and association work.

-

    Vehicle availability works.

-

    Document upload/status workflow works.

-

    Verification state is distinct from upload state.

-

    Vehicle and driver eligibility checks work.

-

    Invalid fit is rejected with a reason.

-

    Assignment creation works.

-

    Assignment conflicts are detected.

-

    Assignment list and detail work.

-

    One-hour acknowledgement deadline is visible.

-

    Trip milestones work locally.

-

    Exceptions and reassignment work as implemented.

-

    Reassignment history is preserved.

-

    Pooling demo has two trucks and three consignments.

-

    Multi-leg allocation is visible.

-

    Invalid pooling fit is rejected.

-

    Notifications work locally.

-

    ₹899 per driver per month is displayed.

-

    Simulated payment works.

-

    Failed/cancelled payment does not activate subscription.

-

    Subscription history persists.

-

    Responsive QA is complete.

-

    Critical local regression issues are resolved.

-

    Local demo instructions are documented.

## API integration

-

    API contracts are agreed.

-

    Local and backend data models are mapped.

-

    API mode is configurable.

-

    Authentication APIs work.

-

    Dashboard and workspace APIs work.

-

    Request and estimate APIs work.

-

    Vehicle and document APIs work.

-

    Driver and eligibility APIs work.

-

    Assignment and trip APIs work.

-

    Pooling integration is verified against the available backend contract.

-

    Notification APIs work.

-

    Subscription APIs work.

-

    Backend status mapping is verified.

-

    Error and conflict handling is tested.

-

    Owner-scoped access is verified.

-

    Final API integration handoff is documented.

---

# 21. Developer working rules

1. Build and test the local version before beginning API integration.
2. Do not block frontend work on APIs during Versions 0.x–5.x.
3. Keep UI, services, repositories and data models separate.
4. Do not access local storage directly from individual pages.
5. Use seeded data that can be reset and replayed.
6. Make all important local actions genuinely functional.
7. Do not show a successful operation until its local service operation succeeds.
8. Keep local eligibility assumptions documented.
9. Do not hard-code business rules across multiple screens.
10. Do not treat document upload as verification.
11. Do not imply that local demo authentication is production authentication.
12. Do not imply that simulated payment moves real money.
13. Do not claim live GPS or official KYC/RC integration.
14. Do not silently cancel or overwrite assignments.
15. Keep subscription data separate from freight/order payment data.
16. During Version 6.x, use backend responses as the source of truth.
17. Preserve the existing user interface when switching from local services to API-backed services wherever practical.
18. Document unresolved decisions and blocked integration tasks.
19. Keep the demo reproducible.
20. Record any simplified supporting feature so the team knows its limitations.

---

# 22. Final delivery definition

The implementation is complete when the frontend developer has delivered:

**First:** A fully functional local/demo website with the essential fleet-owner workflows, persistent local state, seeded data, pooling demonstration, simulated subscription flow and repeatable QA.

**Then:** An API-integrated version in which the existing interface and service structure communicate with the backend, handle authoritative server responses and errors, and pass end-to-end integration checks.

The local implementation must be independently usable before API integration begins. The final integration stage should connect and verify the existing workflows—not restart the frontend project or rebuild every screen.
