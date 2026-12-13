import {
  finalReviewFeedback,
  kycReviewDocuments,
  type KYCReviewDocument,
  type FinalReviewFeedback,
} from '@/src/models/reviewFeedback';
import { APP_CONFIG } from '@/src/constants/config';
import type { IDriverRepository } from '@/src/repositories/interfaces/IDriverRepository';
import type { Result } from '@/src/models/common';
import type {
  DriverProfile,
  KYCCase,
  DriverDutyStatus,
  KYCStatus,
} from '@/src/models/driver';
import { createSuccess, createError } from '@/src/models/common';
import { mobileApi } from './apiClient';
import { ApiAuthRepository } from './ApiAuthRepository';
import { readLocalUploadImage } from './localFileReader';

export class ApiDriverRepository implements IDriverRepository {
  private localAssets: Record<string, string> = {}; // docType -> assetId
  private localUris: Record<string, string> = {}; // docType -> uri
  private activeDriverId: string | null = null;
  clearLocalSession(): void {
    this.activeDriverId = null;
    this.localAssets = {};
    this.localUris = {};
  }

  async getDriverProfile(): Promise<Result<DriverProfile>> {
    const result = await new ApiAuthRepository().getAuthenticatedDriver();
    if (!result.success) return result;
    if (!result.data)
      return createError(
        'ERR_DRIVER_NOT_FOUND',
        'No enrolled Driver profile was returned.',
        false,
      );
    if (this.activeDriverId !== result.data.driverId) {
      this.clearLocalSession();
      this.activeDriverId = result.data.driverId;
    }
    return createSuccess(result.data);
  }
  async updateDutyStatus(status: DriverDutyStatus): Promise<Result<void>> {
    try {
      const backendDuty =
        status === 'active' || status === 'on_trip'
          ? 'on_duty'
          : status === 'break'
            ? 'break'
            : 'off_duty';

      await mobileApi.put('/api/v1/driver/duty-status', {
        dutyStatus: backendDuty,
      });

      return createSuccess(undefined);
    } catch (err: any) {
      return createError<void>(
        err.code || 'ERR_DUTY_UPDATE',
        err.message || 'Failed to update driver shift duty status.',
        false,
      );
    }
  }

  async getKYCStatus(): Promise<Result<KYCCase>> {
    const generation = mobileApi.getSessionGeneration();
    const profile = await this.getDriverProfile();
    try {
      mobileApi.assertSessionGeneration(generation);
    } catch {
      return createError(
        'DRIVER_SESSION_CHANGED',
        'Driver account changed. Reopen KYC.',
        true,
      );
    }
    if (!profile.success)
      return createError<KYCCase>(
        profile.error.code,
        profile.error.message,
        true,
      );
    const driverId = profile.data.driverId;
    let reviewDocuments: KYCReviewDocument[] = [];
    let finalDecision: FinalReviewFeedback | null = null;
    let frontCaptured = false;
    let backCaptured = false;
    let dlCaptured = false;

    try {
      const docs = await mobileApi.get<any[]>('/api/v1/driver/kyc-documents');
      mobileApi.assertSessionGeneration(generation);
      if (!Array.isArray(docs))
        return createError<KYCCase>(
          'ERR_KYC_DOCUMENTS',
          'Invalid KYC documents response.',
          true,
        );
      const feedback = await mobileApi
        .get<unknown>(`/api/v1/verification-feedback/DRIVER/${driverId}`)
        .catch(() => null);
      mobileApi.assertSessionGeneration(generation);
      finalDecision = finalReviewFeedback(feedback);
      reviewDocuments = kycReviewDocuments(docs);
      this.localAssets = {};
      for (const latest of reviewDocuments) {
        const doc = { ...latest, document_type: latest.documentType };
        if (
          !frontCaptured &&
          typeof doc.id === 'string' &&
          doc.document_type === 'AADHAAR_FRONT' &&
          doc.status === 'READY'
        ) {
          frontCaptured = true;
          this.localAssets.front = doc.id;
        }
        if (
          !backCaptured &&
          typeof doc.id === 'string' &&
          doc.document_type === 'AADHAAR_BACK' &&
          doc.status === 'READY'
        ) {
          backCaptured = true;
          this.localAssets.back = doc.id;
        }
        if (
          !dlCaptured &&
          typeof doc.id === 'string' &&
          doc.document_type === 'DRIVING_LICENSE' &&
          doc.status === 'READY'
        ) {
          dlCaptured = true;
          this.localAssets.driving_license = doc.id;
        }
      }
    } catch (err: any) {
      return createError<KYCCase>(
        err.code || 'ERR_KYC_DOCUMENTS',
        err.message || 'Could not load KYC documents.',
        true,
      );
    }

    const kycCase: KYCCase = {
      reviewDocuments,
      finalDecision,
      rejectionMessage:
        finalDecision?.decision === 'REJECT'
          ? (finalDecision.reason ?? undefined)
          : undefined,
      caseId: `KYC-${driverId.slice(0, 8)}`,
      driverId,
      status: profile.data.kycStatus,
      isDemo: profile.data.kycDemo,
      submittedAt: profile.data.kycSubmittedAt,
      consentVersion: 'v1.0',
      aadhaarFrontCaptured: frontCaptured,
      aadhaarBackCaptured: backCaptured,
      drivingLicenseCaptured: dlCaptured,
      aadhaarFrontUri: this.localUris.front,
      aadhaarBackUri: this.localUris.back,
      drivingLicenseUri: this.localUris.driving_license,
      documentAssetIds: {
        front: this.localAssets.front,
        back: this.localAssets.back,
        drivingLicense: this.localAssets.driving_license,
      },
    };

    return createSuccess(kycCase);
  }

  async submitKYCConsent(_version: string): Promise<Result<KYCCase>> {
    return createError<KYCCase>(
      'ERR_KYC_CONSENT',
      'Submit consent with the KYC documents.',
    );
  }

  async uploadKYCDocument(
    docType: 'front' | 'back' | 'driving_license',
    uri: string,
  ): Promise<Result<KYCCase>> {
    const generation = mobileApi.getSessionGeneration();
    try {
      const docTypeBackend =
        docType === 'front'
          ? 'AADHAAR_FRONT'
          : docType === 'back'
            ? 'AADHAAR_BACK'
            : 'DRIVING_LICENSE';

      const { blob, mimeType } = await readLocalUploadImage(
        uri,
        'Could not read the selected image.',
      );
      mobileApi.assertSessionGeneration(generation);
      if (blob.size <= 0 || blob.size > 6_000_000)
        throw new Error('Image must be between 1 byte and 6 MB.');

      const intent = await mobileApi.post<any>(
        '/api/v1/driver/kyc-upload-intents',
        {
          documentType: docTypeBackend,
          mimeType,
          sizeBytes: blob.size,
        },
      );

      const assetId = intent?.assetId;
      mobileApi.assertSessionGeneration(generation);
      const signedUrl = intent?.signedUrl;

      if (!assetId || !signedUrl)
        throw new Error('Upload URL or asset ID is missing.');
      const uploaded = await fetch(signedUrl, {
        method: 'PUT',
        headers: { 'Content-Type': mimeType },
        body: blob,
      });
      mobileApi.assertSessionGeneration(generation);
      if (!uploaded.ok)
        throw new Error(`Image upload failed (${uploaded.status}).`);
      const completed = await mobileApi.post<any>(
        `/api/v1/driver/kyc-documents/${assetId}/complete`,
        {},
      );
      mobileApi.assertSessionGeneration(generation);
      if (completed?.assetId !== assetId || completed?.status !== 'READY') {
        throw new Error('Server did not confirm the uploaded image.');
      }
      this.localAssets[docType] = assetId;

      this.localUris[docType] = uri;
      return this.getKYCStatus();
    } catch (err: any) {
      return createError<KYCCase>(
        err.code || 'ERR_KYC_UPLOAD',
        err.message || 'Could not upload document.',
        true,
      );
    }
  }

  async submitKYC(
    consentVersion: string,
    assetIds: string[],
  ): Promise<Result<KYCCase>> {
    const generation = mobileApi.getSessionGeneration();
    try {
      if (assetIds.length < 2)
        return createError<KYCCase>(
          'ERR_KYC_DOCUMENTS',
          'Upload the required documents first.',
        );
      const submitted = await mobileApi.post<any>('/api/v1/driver/submit-kyc', {
        documentAssetIds: assetIds,
        consentVersion: consentVersion || 'v1.0',
      });
      mobileApi.assertSessionGeneration(generation);
      if (submitted?.kycStatus !== 'SUBMITTED')
        return createError<KYCCase>(
          'ERR_KYC_SUBMIT',
          'Server did not confirm KYC submission.',
          true,
        );

      const res = await this.getKYCStatus();
      if (!res.success) return res;
      if (res.data.status !== 'submitted')
        return createError<KYCCase>(
          'ERR_KYC_STATE',
          'Submitted KYC status was not returned by the server.',
          true,
        );
      res.data.submittedAt = submitted.submittedAt;
      return res;
    } catch (err: any) {
      return createError<KYCCase>(
        err.code || 'ERR_KYC_SUBMIT',
        err.message || 'Could not submit KYC.',
        true,
      );
    }
  }

  async simulateKYCState(
    targetStatus: KYCStatus,
    reason?: string,
  ): Promise<Result<KYCCase>> {
    void targetStatus;
    void reason;
    return createError<KYCCase>(
      'ADMIN_VERIFICATION_REQUIRED',
      `Only an independent ${APP_CONFIG.BRAND_NAME} Admin can approve Driver verification.`,
    );
  }
}
