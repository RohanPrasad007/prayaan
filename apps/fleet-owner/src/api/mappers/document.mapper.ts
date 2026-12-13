import { documentReviewStateSchema } from '@/models/documentReview';
import {
  FleetDocument,
  DocumentKind,
  DocumentEntityKind,
  DocumentVerificationStatus,
} from '@/models';
import { StatusReconciler } from './statusReconciler';

/**
 * Maps evidence_records / media_assets row from DB to FleetDocument
 */
export function mapDocumentFromDb(row: any): FleetDocument {
  const metadata =
    typeof row.metadata_json === 'string'
      ? JSON.parse(row.metadata_json || '{}')
      : row.metadata_json || row.metadata || {};

  const kind: DocumentKind = (row.evidence_type ||
    row.kind ||
    'REGISTRATION_CERTIFICATE') as DocumentKind;
  const entityKind: DocumentEntityKind = String(
    row.entity_type || row.entityKind || 'VEHICLE',
  ).toUpperCase() as DocumentEntityKind;

  const reviewState =
    row.reviewState == null
      ? null
      : documentReviewStateSchema.parse(row.reviewState);
  const decision = reviewState?.manualReview;
  const verificationStatus: DocumentVerificationStatus = decision
    ? decision.decision === 'MANUALLY_REVIEWED' && decision.expired
      ? 'EXPIRED'
      : decision.decision
    : reviewState
      ? reviewState.submissionStatus === 'UPLOAD_PENDING'
        ? 'UPLOAD_PENDING'
        : 'PENDING_REVIEW'
      : StatusReconciler.reconcileDocumentVerification(
          row.status || row.verification_status || row.verificationStatus,
        );
  return {
    id: row.id,
    entityKind,
    entityId: row.entity_id || row.entityId,
    kind,
    documentNumber:
      row.document_number || metadata.document_number || row.documentNumber,
    fileName:
      row.file_name || row.fileName || `${kind.toLowerCase()}-${row.id}.pdf`,
    fileSizeBytes: Number(
      row.file_size_bytes || row.fileSizeBytes || 1024 * 350,
    ),
    mimeType: row.mime_type || row.mimeType || 'application/pdf',
    storagePath:
      row.storage_path ||
      row.storagePath ||
      `/documents/${entityKind.toLowerCase()}/${row.entity_id || 'general'}/${row.id}.pdf`,
    verificationStatus,
    reviewState,
    rejectionReason:
      decision && decision.decision !== 'MANUALLY_REVIEWED'
        ? decision.reason
        : row.rejection_reason || row.rejectionReason || null,
    uploadedAt:
      row.uploaded_at ||
      row.uploadedAt ||
      row.created_at ||
      new Date().toISOString(),
    verifiedAt: row.verified_at || row.verifiedAt || row.reviewed_at || null,
    verifiedBy:
      row.verified_by || row.verifiedBy || row.reviewedByAuthUserId || null,
    expiresAt:
      row.valid_until ||
      row.validUntil ||
      row.expires_at ||
      row.expiresAt ||
      null,
    metadata,
    createdAt: row.created_at || row.createdAt || new Date().toISOString(),
  };
}

/**
 * Maps FleetDocument to evidence_records DB payload
 */
export function mapDocumentToDb(doc: Partial<FleetDocument>): any {
  return {
    id: doc.id,
    entity_type: doc.entityKind?.toLowerCase(),
    entity_id: doc.entityId,
    evidence_type: doc.kind,
    status: doc.verificationStatus,
    document_number: doc.documentNumber,
    file_name: doc.fileName,
    file_size_bytes: doc.fileSizeBytes,
    mime_type: doc.mimeType,
    storage_path: doc.storagePath,
    rejection_reason: doc.rejectionReason,
    verified_at: doc.verifiedAt,
    verified_by: doc.verifiedBy,
    valid_until: doc.expiresAt,
    metadata_json: doc.metadata ? JSON.stringify(doc.metadata) : undefined,
  };
}
