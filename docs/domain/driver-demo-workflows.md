# Driver document intake and remaining simulated workflows

Driver/Vehicle verification is Admin-only. The old filename is retained for existing links; it does not authorize demo KYC. Use [the Admin entity workflow](../architecture/admin-entity-verification.md) and [manual review handoff](../api/manual-document-review-handoff.md). Government/issuer authenticity is not claimed.

## Driver submission

1. Activate and sign in to the enrolled Driver context.
2. Request private `POST /api/v1/driver/kyc-upload-intents` for Aadhaar front and driving licence; Aadhaar back is optional. Upload the declared image bytes, then complete each intent. `READY` confirms storage, not identity.
3. Submit the real asset IDs and consent with `POST /api/v1/driver/submit-kyc`. `SUBMITTED` means **Pending Admin Verification**.
4. An independent Admin reviews each required document and separately approves the Driver entity. Refresh the server status. There is no timed approval, skip button, or self-approval endpoint; legacy demo endpoints return 410.
5. `GET /driver/kyc-documents` restores uploaded records. Authorized Fleet members may read the existing private KYC view; they cannot approve it. Use synthetic evidence for controlled testing and keep real identity data private.

The following delivery/e-way sections describe their own separate contracts. No simulated e-way record is an official transport document.

## On-site delivery code

1. The driver submits unloading events, resolves any variance, uploads delivery
   evidence, and calls `POST /api/v1/driver/trips/:tripId/deliver` with
   `{evidenceId}`. The trip becomes `DELIVERY_PENDING_CONFIRMATION`.
2. The buyer calls `POST /api/v1/trips/:tripId/delivery-code`. The buyer portal
   receives a six-digit code and shares it at the receiving dock. The code is
   random, hashed in the database, valid for five minutes, limited to five
   attempts, and can be reissued after one minute. Do not log or persist it in
   the frontend.
3. The assigned driver calls `POST /api/v1/driver/trips/:tripId/verify-delivery-otp`
   with `{otp:"123456",evidenceId:"<delivery-evidence-id>"}`. The API checks
   the assignment, evidence, unloading records, expiry, and attempt limit.
   Successful verification records a trip event and consumes the code.
4. The trip remains `DELIVERY_PENDING_CONFIRMATION`; the buyer still calls
   `POST /api/v1/trips/:tripId/confirm-delivery` with their email action
   confirmation. That final action marks the trip and assignment complete.
   Existing buyer confirmation remains available while clients transition.

One code covers one trip with one buyer. Mixed-buyer trips return
`MULTI_BUYER_CONFIRMATION` because they need consignment-level handoff.

## Demo e-way bill view and Part-B update

1. A buyer or seller creates a test record with
   `POST /api/v1/consignments/:consignmentId/eway-bill/demo`, using
   `{tripId?,originPincode,destinationPincode,hsnCode?,vehicleNumber?}`.
   Use an `Idempotency-Key` header. The API returns a `DEMO-EWB-*` reference,
   48-hour illustrative validity, `official:false`, and `simulated:true`.
2. The driver or participating business reads
   `GET /api/v1/consignments/:consignmentId/eway-bill`. The driver can list
   records for an assigned trip with `GET /api/v1/driver/trips/:tripId/eway-bills`.
3. The assigned driver or fleet operator updates the vehicle with
   `POST /api/v1/trips/:tripId/eway-bill/update-vehicle` and an
   `Idempotency-Key`:

   ```json
   {
     "demoReference": "DEMO-EWB-...",
     "vehicleNumber": "MH15GH4289",
     "reasonCode": "BREAKDOWN",
     "reasonRemark": "Replacement vehicle assigned by fleet"
   }
   ```

   The replacement must be in that fleet's vehicle roster. Each change is
   recorded in `app.demo_eway_vehicle_events`.

The response deliberately has `ewayBillNumber:null`, `qrCodeUrl:null`, and
`documentDownloadUrl:null`. Official e-way bill API access requires
[GSTN/NIC onboarding, credentials, testing, and IP whitelisting](https://docs.ewaybillgst.gov.in/apidocs/on-boarding-process.html).
Until that integration exists, users must obtain and carry any required real
e-way bill outside VT. The [CBIC e-way bill rules](https://cbic-gst.gov.in/pdf/cgst-rules-30122017.pdf)
govern when one is required; the app must not infer compliance from a demo
record.

## Current pooled receipt ordering

The single-buyer routes above remain legacy/ordinary contracts. The
[current pilot](pooled-freight.md) uses consignment-specific receipt routes:
Driver saves quantities plus READY cargo/signed proof, Buyer issues that order's
receipt code, Driver verifies it, and Buyer performs separate final account
receipt completion on successful PIN verification. The API rejects missing/reviewing quantities or unready photos before
issue or consumption; verified handovers cannot be reissued. There is no second
quantity/photo form after successful buyer receipt verification.
