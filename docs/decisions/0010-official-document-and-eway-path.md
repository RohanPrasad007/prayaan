# ADR 0010: official document and e-way bill path

Current delivery assignment: Lakshay implements the API and every client; Rohan tests matching builds. Named app owners below record the original decision assignment and do not require unavailable members to act. See [ownership](../team/ownership-and-review.md).

**Status:** Accepted for the first release (2026-12-07). Party-issued bill records and manual document review are approved; official in-app issuance and automated verification are not available.

## Context

VT needs authentic identity, driver/vehicle documents, and e-way bills in its
workflow. The team has no registered business or integration budget. An
uploaded image, OCR result, user-entered bill number, or generated PDF is not
an official verification or government-issued e-way bill.

## First-release path

### Documents

1. Collect only the document needed for a specific role or trip, with purpose,
   subject consent, issuer, identifier, issue/expiry dates, and access limits.
   A reviewer may mark a document `MANUALLY_REVIEWED`, recording reviewer,
   checks performed, expiry and reason. Do not call that `GOVERNMENT_VERIFIED`.
2. Prefer issuer-issued DigiLocker or mParivahan records where the holder can
   present them. Verify through an official issuer/QR or authorized partner
   route when available. A copied image or screenshot without issuer proof
   remains an unverified submission, even if its fields look plausible.
3. Apply for DigiLocker requester/partner access only after checking organization
   eligibility, consent, API terms, data handling, and costs. If approved,
   implement issuer-backed fetch/verification and record response identifiers,
   time, source, and revocation/expiry checks. No such access exists today.

### E-way bills

1. Determine whether the shipment requires an e-way bill and who is the
   authorized generator. The registered consignor/consignee or an eligible
   transporter must use the official e-way bill portal with the required
   invoice, goods, transporter and vehicle details. An unregistered transporter
   can enroll for a transporter ID where applicable. VT itself must not pose as
   a taxpayer or generate a bill with another party's credentials.
2. In the initial workflow, the authorized party generates the bill on the
   government portal and enters its bill number, validity, and evidence in VT.
   VT records `PARTY_SUPPLIED`; any official lookup/QR check must record its
   actual source and result before `OFFICIALLY_VERIFIED` is shown. An uploaded
   PDF alone cannot earn that state. Make expiry, cancellation and vehicle
   changes visible, and block a required compliance step when no valid
   official evidence exists.
3. True in-app issuance requires approved NIC API access or a GSP integration
   acting for an authorized taxpayer/transporter. Validate onboarding,
   credentials, static IP or GSP requirements, terms and cost first. The API
   response must supply the official e-way bill number and audit evidence;
   VT must not fabricate it. No such integration exists today.

## Operating rules for the first release

- The seller is responsible for providing the e-way bill decision and, when
  required, the official portal-issued bill before pickup. The registered
  buyer or an eligible enrolled transporter may be the actual generator when
  that party is authorized and explicitly assigned on the shipment. Store the
  named generator, role, GSTIN or transporter ID as appropriate, invoice or
  document reference, EWB number/date, validity, vehicle and evidence. VT is
  never the issuer and never uses another party's portal credentials.
- E-way applicability is an explicit per-shipment decision by the responsible
  business, with reason and audit trail; do not infer it solely from a single
  national amount threshold because state rules and exceptions can differ.
  The API must not mark an undecided shipment compliant. If the responsible
  party says a bill is required, block pickup/departure until a current
  party-supplied record is present and reviewed for completeness. Expiry,
  cancellation or vehicle mismatch returns the step to blocked. A supplied
  number or PDF is labelled `PARTY_SUPPLIED`, never official verification.
- The first-release manual review checklist is: driver identity document and
  driving licence; vehicle registration certificate, fitness certificate,
  insurance and pollution-under-control document; and, when a shipment needs
  an e-way bill, the official portal-generated bill plus its underlying
  invoice/bill of supply/delivery challan reference. Avoid collecting extra
  identity documents without an explicit purpose. A platform admin other
  than the submitter records each manual decision, evidence inspected,
  expiry and reason. Suspected forgery becomes a restricted case and stops
  the affected assignment or trip step until another admin resolves it.
- Manual document review is not issuer verification. An official portal lookup
  or issuer-backed DigiLocker check may upgrade provenance only if its source,
  returned identifiers, timestamp and validity are retained. The user can
  provide an issuer-issued record or QR for human checking; screenshots and
  OCR alone do not establish authenticity.

## Release and ownership gates

- Lakshay: model document provenance, review result, access/retention and
  e-way state transitions; enforce required evidence server-side. Rohan:
  verify the driver upload and trip presentation on Android. Umra: verify
  fleet review and expiry handling. Shivendra: verify vendor shipment entry.
- Product: the first-release roles, checklist and conditional pickup/departure
  gates above are approved. Before a real shipment, the parties must confirm
  applicability and the authorized generator; consult a GST professional for
  statutory cases and exceptions. Implement and test provenance, access,
  expiry, cancellation and escalation before treating the record as a gate.
- Do not ship language claiming automated government verification or in-app
  issuance until official access and connected tests prove it.

## Consequences and alternatives

The first phase keeps the record in VT while the authoritative issuance occurs
outside it. The user will leave VT for the government portal. A custom VT PDF
was rejected because it would not be an official e-way bill. OCR can assist
data entry but cannot establish authenticity. This proposal narrows the
unresolved verification and e-way items in [ADR 0008](0008-zero-budget-operational-integrations.md)
once accepted.

## References

- [NIC e-way bill FAQ](https://docs.ewaybillgst.gov.in/html/faq_new.html)
- [NIC API introduction](https://docs.ewaybillgst.gov.in/apidocs/introduction.html)
- [NIC API onboarding](https://docs.ewaybillgst.gov.in/apidocs/on-boarding-process.html)
- [NIC API prerequisites](https://docs.ewaybillgst.gov.in/apidocs/pre-requisites.html)
- [DigiLocker Verify](https://verify.digilocker.gov.in/)
- [DigiLocker ecosystem](https://www.digilocker.gov.in/web/ecosystem)
