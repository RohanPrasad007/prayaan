# Vehicle compliance documents and Admin review

Fleet uploads evidence; only an independent VT Admin records document and final entity decisions. VT checks actual private object type/size but does not query VAHAN, insurers, testing stations or another issuer. [Admin entity verification](../architecture/admin-entity-verification.md) defines the authority, retry and migration contract. No manual review certifies statutory compliance.

## Setup

Use the existing private `FLEET_DOCUMENT_BUCKET` and server-only Supabase configuration on canonical VT. `npm run create-fleet-documents-bucket --workspace=@vt/api` provisions the private bucket if required. `npm run migrate --workspace=@vt/api` applies tracked migrations, including 172/173. No demo flag can grant approval authority. Clients receive short-lived signed URLs, never the service-role credential.

## Fleet portal sequence

1. Create a vehicle with `POST /api/v1/vehicles`.
2. For each of `REGISTRATION_CERTIFICATE`, `FITNESS_CERTIFICATE`, `INSURANCE_POLICY`, and `POLLUTION_UNDER_CONTROL`, request `POST /api/v1/vehicles/:vehicleId/document-upload-intents`:

   ```json
   {
     "documentType": "FITNESS_CERTIFICATE",
     "fileName": "fitness.pdf",
     "mimeType": "application/pdf",
     "sizeBytes": 450000,
     "documentNumber": "FC123456",
     "validUntil": "2027-11-01"
   }
   ```

   `NATIONAL_PERMIT` is optional. `validUntil` is required except for RC. The response has `documentId`, `signedUploadUrl`, `token`, `storagePath`, `bucket`, and `UPLOAD_PENDING` status. Upload the exact declared bytes with `PUT signedUploadUrl` and matching `Content-Type`.

3. Call `POST /api/v1/documents/:documentId/complete` without a body. The backend checks that Storage has the object and that its MIME type and size match the intent. The status becomes `PENDING_REVIEW`.
4. An independent Admin inspects each required document in **Document Review**, records actual checks/reason and current passing expiry, then explicitly approves the Vehicle in **Verifications**. Fleet cannot approve documents or entities; retired compatibility routes return 410.
5. Fleet lists metadata with `GET /api/v1/documents?businessId=<fleet>&vehicleId=<truck>` and obtains five-minute private reads from `GET /api/v1/documents/:documentId/download`. The page shows Pending Admin Verification while awaiting the decision.

The latest required RC/fitness/insurance/PUC must have current manual reviews and the Vehicle must be explicitly `VERIFIED` for manual readiness. Replacement evidence, negative reviews and critical identity changes invalidate approval. Legacy DEMO records require review; no data is bulk relabeled. National permit is optional for this general review flow, not an assertion that it is unnecessary for a particular journey.
