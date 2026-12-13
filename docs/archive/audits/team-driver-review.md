# Driver app review, 2026-11-01

> Historical record — current status: [VT status](../../status.md). Results, owners, paths and configuration below describe the recorded revision/date. Recheck current source and the release guide before executing old commands.

The supplied `BACKEND_DEVELOPER_REQUIREMENTS.md` is a team review, not the
schema or production compliance authority. This records the implemented
contract and the approved simulation boundary.

| Review request                       | Implemented result                                                                                                                                                                                                                                                                                                                                            |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Driver self KYC                      | Private signed upload intents, object integrity completion, own document list, `SUBMITTED` status and consent timestamp, fleet notification, and fleet review URLs for submitted synthetic images. The fleet owner can advance the driver to `DEMO` with the existing review route. These states do not verify identity or licence authenticity.              |
| On-site delivery OTP                 | Buyer-issued six-digit code after driver delivery submission; hashed storage, five-minute expiry, five attempts, rate-limited reissue, assigned-driver evidence and unloading checks, single-use verification, and trip event. Once a code is issued, buyer sign-off requires its verification. Final trip and assignment closure remains the buyer's action. |
| E-way bill access and vehicle update | Buyer/seller-created demo transport records, driver trip and consignment reads, and fleet/assigned-driver vehicle updates with an audit row. The response always has `official:false`, a `DEMO-EWB-*` reference, and null official number, QR, and document URL. No GSTN/NIC call is made.                                                                    |

The driver dashboard also accepts a valid native session cookie stored under
Better Auth's plain cookie name when the HTTPS API expects its secure-prefixed
name. A fresh driver sign-in binds on the first driver request; the explicit
`POST /driver/session` remains available. A superseded older session is denied.

Enable `VERIFICATION_MODE=simulated` and `EWAY_BILL_MODE=simulated` for the
integration deployment. Apply migrations through `20261101003700` before
deploying this API. The [driver workflow guide](../../domain/driver-demo-workflows.md) has
request examples and UI sequencing; the [endpoint reference](../../api/endpoint-reference.md)
has permissions and response rules.

Official e-way bill issuance remains unavailable. A real transport operation
must obtain and carry any required official document outside VT until
GSTN/NIC onboarding, credentials, and integration are complete. See the
[official API onboarding guide](https://docs.ewaybillgst.gov.in/apidocs/on-boarding-process.html).
