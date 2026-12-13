export const DOCUMENT_MAX_BYTES = 20 * 1024 * 1024;
const uuid = '[a-fA-F0-9]{8}(?:-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}';
const party = new RegExp(
  `^/api/v1/consignments/(${uuid})/eway/(${uuid})/download(?:\\?format=file)?$`,
);
export function isPacketPdfPath(path) {
  return /^\/api\/v1\/(?:trips|orders)\/[a-zA-Z0-9/-]+\/pdf$/.test(path);
}
export function isPartyEwayFilePath(path) {
  return party.test(path) && path.endsWith('?format=file');
}
export function packetDocumentPath(doc, consignmentId) {
  if (
    !doc.documentId ||
    !doc.downloadUrl ||
    (doc.expiresAt &&
      (!Number.isFinite(Date.parse(doc.expiresAt)) ||
        Date.parse(doc.expiresAt) <= Date.now()))
  )
    throw Error('Document unavailable or expired. Refresh the packet.');
  if (
    doc.kind === 'E_WAY_BILL' &&
    doc.source === 'PARTY_SUPPLIED' &&
    doc.official === false &&
    ['PARTY_SUPPLIED', 'MANUALLY_REVIEWED'].includes(doc.status)
  ) {
    const match = party.exec(doc.downloadUrl);
    if (
      !match ||
      match[2] !== doc.documentId ||
      (consignmentId && match[1] !== consignmentId)
    )
      throw Error('E-way document identity does not match its packet.');
    return doc.downloadUrl.split('?')[0] + '?format=file';
  }
  if (
    !['AVAILABLE', 'AVAILABLE_DRAFT'].includes(doc.status) ||
    !isPacketPdfPath(doc.downloadUrl)
  )
    throw Error('Document unavailable or untrusted. Refresh the packet.');
  return doc.downloadUrl;
}
export function validateDocumentFile(bytes, contentType, allowImages = false) {
  const mimeType = (contentType || '').split(';')[0].trim().toLowerCase();
  if (bytes.length < 5 || bytes.length > DOCUMENT_MAX_BYTES)
    throw Error('Invalid or oversized document response.');
  const starts = (signature) => signature.every((b, i) => bytes[i] === b);
  if (mimeType === 'application/pdf') {
    if (!starts([37, 80, 68, 70, 45])) throw Error('Invalid PDF response.');
    if (
      !String.fromCharCode(
        ...bytes.subarray(Math.max(0, bytes.length - 1024)),
      ).includes('%%EOF')
    )
      throw Error('PDF download was incomplete. Retry.');
    return { mimeType, extension: 'pdf' };
  }
  if (
    allowImages &&
    mimeType === 'image/png' &&
    starts([137, 80, 78, 71, 13, 10, 26, 10]) &&
    [0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130].every(
      (b, i) => bytes[bytes.length - 12 + i] === b,
    )
  )
    return { mimeType, extension: 'png' };
  if (
    allowImages &&
    mimeType === 'image/jpeg' &&
    starts([255, 216, 255]) &&
    bytes[bytes.length - 2] === 255 &&
    bytes[bytes.length - 1] === 217
  )
    return { mimeType, extension: 'jpg' };
  throw Error('Unsupported, mismatched or incomplete document response.');
}
