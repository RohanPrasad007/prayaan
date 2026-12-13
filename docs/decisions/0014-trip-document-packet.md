# 0014: Private trip document packet and VT delivery proof

Status: Packet and e-POD API implemented; official issuance and client acceptance pending.

## Current source inventory

| Document       | Current source                                                                      | Packet treatment                                                                                                                                                                                             |
| -------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Seller invoice | Immutable, versioned `order_invoice_drafts` with seller-supplied tax data           | `AVAILABLE_DRAFT` for that buyer/seller, never described as an issued tax invoice. Fleet and Driver see `RESTRICTED` and receive no invoice PDF.                                                             |
| E-way bill     | Party-issued `eway_bill_records`, with legacy `demo_eway_bills` simulation fallback | Party evidence exposes its recorded/manual-review/expiry state and authorized private download route. Simulations remain `official:false` with no download URL. Neither is VT government issuance.           |
| LR/Bilty       | No issued carrier document model                                                    | `MISSING`. VT must not invent a carrier document number or issuer.                                                                                                                                           |
| e-POD          | Verified delivery evidence, resolved unload quantities, and buyer sign-off          | Worker-generated after buyer confirmation, with explicit retry via API; immutable `delivery_proof_documents` snapshot, versioned PDF, `official:false`. Before those prerequisites it is pending or missing. |

The trip manifest filters consignments by buyer, seller, fleet membership or assigned Driver. In a pooled trip, each seller sees only their own consignment. A content digest changes when visible document metadata changes. PDFs are served through authenticated API routes with `private, no-store`; no public storage URL is returned. The printable bundle includes a status cover and only documents the actor can read. It does not turn simulations or drafts into legal documents.

The e-POD records the handoff ID/time, verified delivery evidence ID, buyer confirmation time, and actual unloaded package, weight and order-line quantities. Repeated generation from the same snapshot returns the same document. A changed underlying confirmed snapshot creates a new version; old versions remain downloadable for authorized participants. PDF rendering uses the bundled Unicode font. The source evidence remains private in its existing media storage; this API does not publish its storage path.

## Official issuance boundary

The official E-Way Bill [FAQ](https://docs.ewaybillgst.gov.in/html/faq1.html) describes who may generate a bill and the portal enrolment path for a GST-unregistered transporter. The [API prerequisites](https://docs.ewaybillgst.gov.in/apidocs/pre-requisites.html) and [onboarding process](https://docs.ewaybillgst.gov.in/apidocs/on-boarding-process.html) require applicant credentials, testing and production access; the direct API path includes substantial volume and static-IP conditions. VT has no verified issuer account or production API credentials. Therefore this packet cannot issue or validate an official e-way bill. A qualified issuer or authorized provider, verified credentials, document source, actual EWB number, validity and retrieval/revocation lifecycle are required before enabling an official status.

The carrier LR/Bilty needs a separately approved issuer workflow and a versioned carrier-authored record. Record the carrier identity, trip/consignment, actual pickup and destination, vehicle/driver, cargo description and quantities, document number, issuance time, and correction history. Confirm the required format and legal effect with the carrier and applicable adviser before calling it issued.

## Acceptance still required

- Connected Driver, Vendor and Fleet views, offline authorization/expiry behavior, and printing on target devices.
- A real issuer/provider integration for official e-way bills, or a verified manual upload/retrieval path with explicit authenticity checks.
- Carrier LR/Bilty issuance and any final tax invoice workflow. Existing drafts remain drafts.
- Delayed e-POD and revised-document journey in a deployed environment, including role changes and stale/offline downloads.
