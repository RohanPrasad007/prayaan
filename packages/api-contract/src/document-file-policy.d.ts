export const DOCUMENT_MAX_BYTES: number;
export interface DownloadablePacketDocument {
  kind: string;
  source: string;
  official: boolean;
  status: string;
  documentId: string | null;
  downloadUrl: string | null;
  expiresAt: string | null;
}
export type DocumentMime = 'application/pdf' | 'image/png' | 'image/jpeg';
export function isPacketPdfPath(path: string): boolean;
export function isPartyEwayFilePath(path: string): boolean;
export function packetDocumentPath(
  doc: DownloadablePacketDocument,
  consignmentId?: string,
): string;
export function validateDocumentFile(
  bytes: Uint8Array,
  contentType: string | null,
  allowImages?: boolean,
): { mimeType: DocumentMime; extension: 'pdf' | 'png' | 'jpg' };
