# Driver duty and standing vehicle

`app.drivers.status` is the account state (`PENDING_ACTIVATION`, `ACTIVE`,
`SUSPENDED`, `DEACTIVATED`). It never indicates shift availability.

`app.drivers.duty_status` is the operational state: `off_duty` by default,
`on_duty`, `break`, or `on_trip`. The database updates
`duty_status_updated_at` whenever that state changes. Existing drivers were
initialized to `off_duty`, except drivers on acknowledged trips already in
progress at migration time, who were initialized to `on_trip`.

`assigned_vehicle_id` is a nullable, fleet-owner-managed **standing** truck.
The database requires it to belong to the same fleet as the driver and prevents
one truck from being the standing assignment of two drivers. Existing drivers
have no standing truck until their fleet owner chooses one. Per-trip
`driver_assignments.vehicle_id` remains the authoritative vehicle for a trip;
it may temporarily differ from the standing truck.

## API

All routes use `/api/v1` and a Better Auth session cookie.

| Route                                       | Actor            | Request / result                                                                                                                                                                       |
| ------------------------------------------- | ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PATCH /drivers/:driverId/standing-vehicle` | Fleet owner      | `{ "vehicleId": "uuid" }` assigns an owned truck; `{ "vehicleId": null }` clears it. A duplicate standing allocation returns `409`.                                                    |
| `PUT /driver/duty-status`                   | Activated driver | `{ "dutyStatus": "on_duty" }`, `"off_duty"`, or `"break"`. `on_trip` is controlled by trip execution. Going on duty requires explicit Admin-approved KYC; legacy DEMO is not eligible. |
| `GET /driver/dashboard`                     | Activated driver | Returns account and duty states, standing vehicle, active assignment, and `displayVehicle`. The active trip vehicle takes precedence over the standing truck.                          |
| `GET /drivers?businessId=...`               | Fleet member     | Includes duty state, its update time, and standing vehicle ID in each driver row.                                                                                                      |

A driver must be `on_duty` to receive and acknowledge a normal trip assignment
and to start the trip. Trip start sets `on_trip`. After delivery submission,
the driver returns to `on_duty`. During an in-progress reassignment, a replaced
driver returns to `on_duty`; the replacement enters `on_trip` on acknowledgement.
An acknowledged trip blocks a manual switch to `off_duty` or `break` while it
is still pending or in progress.

The dashboard exposes truck identity and verification metadata. No live
telematics provider or vehicle telemetry stream is connected yet. The standing
vehicle link lets a future telematics adapter resolve the correct truck before
a trip is assigned; telemetry must have its own freshness and access controls.
