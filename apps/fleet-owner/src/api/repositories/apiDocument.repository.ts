import { BRAND_CONFIG } from '@/config/brand';
import { httpClient } from '../client/httpClient';
import {
  FleetDocument,
  DocumentEntityKind,
  DocumentVerificationStatus,
  DocumentKind,
} from '@/models';
import { mapDocumentFromDb } from '../mappers/document.mapper';
import { EntityNotFoundError, ValidationError } from '@/repositories/errors';
import { apiOwnerRepository, isValidUuid } from './apiOwner.repository';
import { apiVehicleRepository } from './apiVehicle.repository';
import { ApiError } from '../client/apiError';
import {
  fleetSessionGeneration,
  assertFleetSession,
} from '../client/sessionBoundary';

export class ApiDocumentRepository {
  async getAll(): Promise<FleetDocument[]> {
    const businessId = apiOwnerRepository.getActiveBusinessId();
    if (!businessId)
      throw new ValidationError(
        'FleetDocument',
        'Select a fleet business first.',
      );
    const list = await httpClient.get<any[]>('/api/v1/documents', {
      params: { businessId },
    });
    if (!Array.isArray(list))
      throw new Error('Invalid document list response.');
    return list.map(mapDocumentFromDb);
  }

  async getById(id: string): Promise<FleetDocument | null> {
    try {
      const data = await httpClient.get<any>(
        `/api/v1/documents/${encodeURIComponent(id)}`,
      );
      return data ? mapDocumentFromDb(data) : null;
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return null;
      throw error;
    }
  }

  async getByIdOrFail(id: string): Promise<FleetDocument> {
    const item = await this.getById(id);
    if (!item) {
      throw new EntityNotFoundError('FleetDocument', id);
    }
    return item;
  }

  async query(
    filter: (item: FleetDocument) => boolean,
  ): Promise<FleetDocument[]> {
    const all = await this.getAll();
    return all.filter(filter);
  }

  /**
   * Request upload intent with signed upload URL for vehicle compliance documents.
   * POST /api/v1/vehicles/:vehicleId/document-upload-intents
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
    if (!vehicleId) {
      throw new ValidationError(
        'FleetDocument',
        'Vehicle ID is required for upload intent.',
      );
    }
    const res = await httpClient.post<any>(
      `/api/v1/vehicles/${encodeURIComponent(vehicleId)}/document-upload-intents`,
      params,
    );
    return {
      documentId: res?.documentId || res?.id,
      storagePath: res?.storagePath || res?.storage_path,
      signedUploadUrl: res?.signedUploadUrl || null,
      token: res?.token || null,
      document: res?.document ? mapDocumentFromDb(res.document) : undefined,
    };
  }

  /**
   * Complete document upload after file bytes are transferred.
   * POST /api/v1/documents/:documentId/complete
   */
  async completeUpload(documentId: string): Promise<FleetDocument> {
    if (!documentId) {
      throw new ValidationError(
        'FleetDocument',
        'Document ID is required to complete upload.',
      );
    }
    const res = await httpClient.post<any>(
      `/api/v1/documents/${encodeURIComponent(documentId)}/complete`,
      {},
    );
    return mapDocumentFromDb(res);
  }

  async create(data: Partial<FleetDocument>): Promise<FleetDocument> {
    const generation = fleetSessionGeneration();
    if (data.entityKind && data.entityKind !== 'VEHICLE') {
      throw new ValidationError(
        'FleetDocument',
        'Only vehicle documents can be uploaded in connected mode.',
      );
    }
    let vehicleId = data.entityId;
    if (vehicleId && !isValidUuid(vehicleId)) {
      const vehicle = await apiVehicleRepository.getById(vehicleId);
      vehicleId = vehicle?.id;
    }
    const rawFile = (data as Partial<FleetDocument> & { rawFile?: File })
      .rawFile;
    if (
      !vehicleId ||
      !isValidUuid(vehicleId) ||
      !data.kind ||
      !data.fileName ||
      !rawFile
    ) {
      throw new ValidationError(
        'FleetDocument',
        'A vehicle, document details, and file are required.',
      );
    }
    if (
      !['application/pdf', 'image/jpeg', 'image/png'].includes(rawFile.type)
    ) {
      throw new ValidationError(
        'FleetDocument',
        'Upload a PDF, JPEG, or PNG file.',
      );
    }
    assertFleetSession(generation);
    const intent = await this.requestUploadIntent(vehicleId, {
      documentType: data.kind,
      fileName: data.fileName,
      mimeType: rawFile.type,
      sizeBytes: rawFile.size,
      documentNumber: data.documentNumber,
      validUntil: data.expiresAt?.split('T')[0],
    });
    assertFleetSession(generation);
    if (!intent.documentId || !intent.signedUploadUrl) {
      throw new Error('Document upload URL is unavailable.');
    }
    const upload = await fetch(intent.signedUploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': rawFile.type },
      body: rawFile,
    });
    assertFleetSession(generation);
    if (!upload.ok)
      throw new Error(`Document upload failed (HTTP ${upload.status}).`);
    const completed = await this.completeUpload(intent.documentId);
    assertFleetSession(generation);
    return completed;
  }

  async update(
    id: string,
    data: Partial<FleetDocument>,
  ): Promise<FleetDocument> {
    if (data.verificationStatus) {
      return this.updateVerificationStatus(
        id,
        data.verificationStatus,
        data.rejectionReason || undefined,
      );
    }
    throw new ValidationError(
      'FleetDocument',
      'Editing document details is unavailable in connected mode.',
    );
  }

  async delete(_id: string): Promise<boolean> {
    throw new ValidationError(
      'FleetDocument',
      'Deleting documents is unavailable in connected mode.',
    );
  }

  async getByEntity(
    entityKind: DocumentEntityKind,
    entityId: string,
  ): Promise<FleetDocument[]> {
    if (entityKind !== 'VEHICLE') {
      throw new ValidationError(
        'FleetDocument',
        'Only vehicle documents are available in connected mode.',
      );
    }
    const businessId = apiOwnerRepository.getActiveBusinessId();
    if (!businessId)
      throw new ValidationError(
        'FleetDocument',
        'Select a fleet business first.',
      );
    let queryVehicleId = isValidUuid(entityId) ? entityId : undefined;
    if (!queryVehicleId && entityId) {
      const veh = await apiVehicleRepository.getById(entityId);
      if (veh?.id && isValidUuid(veh.id)) {
        queryVehicleId = veh.id;
      }
    }

    if (!queryVehicleId) throw new EntityNotFoundError('Vehicle', entityId);
    const list = await httpClient.get<any[]>('/api/v1/documents', {
      params: {
        businessId,
        vehicleId: queryVehicleId,
        entityType: entityKind.toLowerCase(),
      },
    });
    if (!Array.isArray(list))
      throw new Error('Invalid document list response.');
    return list.map(mapDocumentFromDb);
  }

  async getByStatus(
    status: DocumentVerificationStatus,
  ): Promise<FleetDocument[]> {
    return this.query((doc) => doc.verificationStatus === status);
  }

  async updateVerificationStatus(
    id: string,
    status: DocumentVerificationStatus,
    rejectionReason?: string,
  ): Promise<FleetDocument> {
    void id;
    void status;
    void rejectionReason;
    throw new ValidationError(
      'FleetDocument',
      `Only an independent ${BRAND_CONFIG.name} Admin can review documents.`,
    );
  }
}

export const apiDocumentRepository = new ApiDocumentRepository();
