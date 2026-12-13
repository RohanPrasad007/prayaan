import { latestDocuments } from '@/models/documentReview';
import { documentRepository, DocumentRepository } from '@/repositories';
import {
  FleetDocument,
  DocumentEntityKind,
  DocumentVerificationStatus,
  DocumentKind,
} from '@/models';
import {
  OperationFeedback,
  createErrorFeedback,
  executeSafeOperation,
} from './operationFeedback';

export interface ComplianceSummary {
  total: number;
  verified: number;
  pendingReview: number;
  rejected: number;
}

/**
 * Compliance & Document Management Service (PRD 0.16)
 *
 * Responsibilities:
 * - Manages vehicle and driver regulatory compliance documentation (RC, Insurance, Fitness, DL, PAN).
 * - Tracks document verification lifecycles.
 * - Handles document upload, review, and verification updates.
 * - Computes compliance health metrics.
 */
export class DocumentService {
  constructor(private repo: DocumentRepository = documentRepository) {}

  /**
   * Retrieves all fleet compliance documents for the current workspace (PRD 1.7).
   */
  async listDocuments(): Promise<FleetDocument[]> {
    return this.repo.getAll();
  }

  /**
   * Retrieves all documents associated with a specific vehicle, driver, or business.
   */
  async getDocumentsForEntity(
    entityKind: DocumentEntityKind,
    entityId: string,
  ): Promise<FleetDocument[]> {
    return this.repo.getByEntity(entityKind, entityId);
  }

  /**
   * Retrieves a single document by its unique ID.
   */
  async getDocumentById(id: string): Promise<FleetDocument | null> {
    return this.repo.getById(id);
  }

  /**
   * Uploads and registers a new document record.
   */
  async uploadDocument(data: Partial<FleetDocument>): Promise<FleetDocument> {
    return this.repo.create(data);
  }

  /**
   * Request pre-signed upload intent for vehicle compliance document.
   */
  async requestUploadIntent(
    vehicleId: string,
    params: {
      documentType: DocumentKind;
      fileName: string;
      mimeType: string;
      sizeBytes: number;
      documentNumber?: string;
      validUntil?: string;
    },
  ): Promise<{
    documentId: string;
    storagePath: string;
    signedUploadUrl: string | null;
    token: string | null;
    document?: FleetDocument;
  }> {
    return this.repo.requestUploadIntent(vehicleId, params);
  }

  /**
   * Safely requests pre-signed upload intent with operation feedback.
   */
  async safeRequestUploadIntent(
    vehicleId: string,
    params: {
      documentType: DocumentKind;
      fileName: string;
      mimeType: string;
      sizeBytes: number;
      documentNumber?: string;
      validUntil?: string;
    },
  ): Promise<
    OperationFeedback<{
      documentId: string;
      storagePath: string;
      signedUploadUrl: string | null;
      token: string | null;
      document?: FleetDocument;
    }>
  > {
    return executeSafeOperation(
      'Request document upload intent',
      () => this.requestUploadIntent(vehicleId, params),
      (res) => `Upload intent ready for document ${res.documentId}.`,
    );
  }

  /**
   * Complete document upload once bytes are transferred to storage.
   */
  async completeUpload(documentId: string): Promise<FleetDocument> {
    return this.repo.completeUpload(documentId);
  }

  /**
   * Safely completes document upload with operation feedback.
   */
  async safeCompleteUpload(
    documentId: string,
  ): Promise<OperationFeedback<FleetDocument>> {
    return executeSafeOperation(
      'Complete document upload',
      () => this.completeUpload(documentId),
      (doc) => `Document "${doc.fileName}" upload finalized.`,
    );
  }

  /**
   * Uploads a document with validation and standardized operation feedback (PRD 0.17).
   * Note: Upload sets state to UPLOADED_AWAITING_REVIEW and distinguishes upload from verification.
   */
  async safeUploadDocument(
    data: Partial<FleetDocument>,
  ): Promise<OperationFeedback<FleetDocument>> {
    if (!data.kind || !data.fileName) {
      return createErrorFeedback('Document kind and file name are required.', {
        code: 'VALIDATION_ERROR',
        fieldErrors: { kind: 'Required', fileName: 'Required' },
      });
    }

    const payload: Partial<FleetDocument> = {
      ...data,
      verificationStatus: data.verificationStatus || 'UPLOADED_AWAITING_REVIEW',
      uploadedAt: data.uploadedAt || new Date().toISOString(),
      fileSizeBytes: data.fileSizeBytes || 1024 * 350,
      mimeType: data.mimeType || 'application/pdf',
      storagePath:
        data.storagePath ||
        `/documents/${data.entityKind?.toLowerCase() || 'general'}/${data.fileName}`,
    };

    return executeSafeOperation(
      'Upload document',
      async () => {
        const created = await this.repo.create(payload);

        return created;
      },
      (d) =>
        `Document "${d.fileName}" uploaded. Status: Awaiting Review. Document uploaded successfully. Verification is pending compliance review.`,
    );
  }

  /**
   * Updates verification status with review outcome.
   */
  async updateVerification(
    id: string,
    status: DocumentVerificationStatus,
    reason?: string,
  ): Promise<FleetDocument> {
    return this.repo.updateVerificationStatus(id, status, reason);
  }

  /**
   * Updates verification status with standardized operation feedback (PRD 0.17).
   */
  async safeUpdateVerification(
    id: string,
    status: DocumentVerificationStatus,
    reason?: string,
  ): Promise<OperationFeedback<FleetDocument>> {
    const existing = await this.repo.getById(id);
    if (!existing) {
      return createErrorFeedback(`Document ${id} not found.`, {
        code: 'NOT_FOUND',
      });
    }

    if (status === 'REJECTED' && (!reason || !reason.trim())) {
      return createErrorFeedback('Rejection reason must be provided.', {
        code: 'VALIDATION_ERROR',
        fieldErrors: { reason: 'Required' },
      });
    }

    return executeSafeOperation(
      'Update verification status',
      async () => {
        const updated = await this.updateVerification(id, status, reason);
        return updated;
      },
      (d) => `Document "${d.fileName}" status updated to ${status}.`,
    );
  }

  /**
   * Computes compliance verification statistics.
   */
  async getComplianceSummary(): Promise<ComplianceSummary> {
    const all = latestDocuments(await this.listDocuments());
    return {
      total: all.length,
      verified: all.filter((d) => d.verificationStatus === 'MANUALLY_REVIEWED')
        .length,
      pendingReview: all.filter(
        (d) =>
          d.verificationStatus === 'UPLOAD_PENDING' ||
          d.verificationStatus === 'UPLOADED_AWAITING_REVIEW' ||
          d.verificationStatus === 'PENDING_REVIEW',
      ).length,
      rejected: all.filter((d) =>
        ['REJECTED', 'SUSPECTED_FORGERY', 'EXPIRED'].includes(
          d.verificationStatus,
        ),
      ).length,
    };
  }

  /**
   * Computes compliance documents requiring attention (PRD 1.14).
   * Acceptance criteria:
   * - Pending and rejected document states are represented.
   * - Uploaded does not mean verified.
   * - Summary matches vehicle/document records.
   */
  async getAttentionSummary(): Promise<{
    totalNeedingAttention: number;
    pendingReviewCount: number;
    rejectedCount: number;
    attentionDocuments: FleetDocument[];
  }> {
    const all = latestDocuments(await this.listDocuments());
    const pending = all.filter(
      (d) =>
        d.verificationStatus === 'UPLOAD_PENDING' ||
        d.verificationStatus === 'UPLOADED_AWAITING_REVIEW' ||
        d.verificationStatus === 'PENDING_REVIEW',
    );
    const rejected = all.filter((d) =>
      ['REJECTED', 'SUSPECTED_FORGERY', 'EXPIRED'].includes(
        d.verificationStatus,
      ),
    );
    const attentionDocuments = [...pending, ...rejected];

    return {
      totalNeedingAttention: attentionDocuments.length,
      pendingReviewCount: pending.length,
      rejectedCount: rejected.length,
      attentionDocuments,
    };
  }
}

export const documentService = new DocumentService();
