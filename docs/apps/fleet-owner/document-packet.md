# Fleet trip document packet

Assignment detail includes the authorized trip packet. It shows each consignment's
current document status, issuer, source, version, expiry and provider notice.
Missing LR, restricted commercial drafts, pending e-POD and simulated e-way
records are displayed honestly. A simulated record is not valid for inspection.

**Prepare packet PDF** refreshes trip ownership and the manifest before retrieving
the authenticated bundle. **Prepare … PDF** retrieves one available document.
After type/size/signature/completion validation, **Download PDF** saves it and
**Open PDF to print** opens the PDF viewer, where the operator uses its print
control. No pop-up is opened before the user chooses the link. A blocked viewer
can use the downloaded file instead. This uses the existing credentialed API
client and works with the web app's normal deployment/API proxy configuration.

Prepared blob links expire after five minutes and are revoked on component
cleanup or workspace/account changes. They are never persisted in localStorage
or treated as an offline authorization grant. A changed revision, failed refresh,
expired/restricted source or late response cannot create a valid current link.
The server still enforces participant and private-document permissions.

Review with synthetic Fleet users: a pooled trip with multiple sellers, partial
packet, revised invoice/e-POD, expired simulation, unavailable provider and a
business switch during preparation. Confirm the PDF contains the allowed records
and truthful missing/restricted notices; print from a real browser/PDF viewer.
Record app/API revisions and screenshots on [the Fleet card](https://trello.com/c/6RyPYhf5).
Automated state/download checks and a production build do not constitute that
connected browser acceptance.
