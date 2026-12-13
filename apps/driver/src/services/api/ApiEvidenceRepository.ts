import { measurementNote, itemQuantity } from '../loadManifest';
import { documentBlockerMessage } from '../documentBlockerMessage';
import { weightKg, measuredKg } from '@/src/services/weightMeasurement';
import type { IEvidenceRepository } from '@/src/repositories/interfaces/IEvidenceRepository';
import type { Result } from '@/src/models/common';
import type {
  EvidenceItem,
  QuantityRecord,
  DeliveryVerification,
  QuantityStage,
  VerificationMethod,
} from '@/src/models/evidence';
import { createSuccess, createError } from '@/src/models/common';
import { ApiError, mobileApi, generateIdempotencyKey } from './apiClient';
import { readLocalUploadImage } from './localFileReader';
import AsyncStorage from '@/src/storage/compatible-storage';
import {
  ACTIVE_DRIVER_KEY,
  SqliteSyncRepository,
} from '@/src/repositories/local/SqliteSyncRepository';

export class ApiEvidenceRepository implements IEvidenceRepository {
  private localEvidenceStore: EvidenceItem[] = [];
  private localQuantities: QuantityRecord[] = [];
  private directQuantityKeys = new Map<string, string>();

  private async evidenceForTrip(tripId: string): Promise<EvidenceItem[]> {
    const saved = await AsyncStorage.getItem(`prayaan_trip_evidence_${tripId}`);
    return saved
      ? (JSON.parse(saved) as EvidenceItem[])
      : this.localEvidenceStore.filter((item) => item.tripId === tripId);
  }

  /**
   * Uploads file to backend via presigned upload URL protocol
   */
  async saveEvidencePhoto(
    photo: Omit<EvidenceItem, 'evidenceId' | 'syncStatus'>,
  ): Promise<Result<EvidenceItem>> {
    try {
      const { blob, mimeType } = await readLocalUploadImage(
        photo.localUri,
        'Could not read the selected photo.',
      );
      let kind = 'LOADING';
      if (photo.type === 'incident_photo') {
        kind = 'INCIDENT';
      } else if (photo.stage === 'delivery') {
        if (photo.type === 'cargo_delivered' || photo.type === 'cargo_loaded') {
          kind = 'UNLOADING';
        } else {
          kind = 'DELIVERY';
        }
      }

      // 1. Request presigned upload intent
      const intent = await mobileApi.post<{
        mediaAssetId: string;
        signedUrl: string;
      }>(`/api/v1/driver/trips/${photo.tripId}/media-upload-intents`, {
        mimeType,
        sizeBytes: blob.size,
      });

      if (!intent.signedUrl || !intent.mediaAssetId)
        throw new Error('Upload destination was not provided.');
      const uploaded = await fetch(intent.signedUrl, {
        method: 'PUT',
        headers: { 'Content-Type': mimeType },
        body: blob,
      });
      if (!uploaded.ok)
        throw new Error(`Photo upload failed (${uploaded.status}).`);

      // 3. Mark media upload complete on backend
      await mobileApi.post(
        `/api/v1/driver/media/${intent.mediaAssetId}/complete`,
        {},
      );

      // 4. Create formal evidence record
      const evidence = await mobileApi.post<any>(
        `/api/v1/driver/trips/${photo.tripId}/evidence`,
        {
          kind,
          mediaAssetId: intent.mediaAssetId,
          ...(photo.consignmentId
            ? { metadata: { consignmentId: photo.consignmentId } }
            : {}),
        },
      );

      const item: EvidenceItem = {
        consignmentId: photo.consignmentId,
        evidenceId: evidence?.id,
        tripId: photo.tripId,
        stage: photo.stage,
        type: photo.type,
        localUri: photo.localUri,
        remoteUrl: intent.signedUrl
          ? intent.signedUrl.split('?')[0]
          : undefined,
        syncStatus: 'confirmed',
        capturedAt: photo.capturedAt || new Date().toISOString(),
        fileSizeBytes: photo.fileSizeBytes,
        mimeType,
      };

      if (!item.evidenceId)
        throw new Error('The server did not confirm photo evidence.');
      const existing = await this.evidenceForTrip(photo.tripId);
      await AsyncStorage.setItem(
        `prayaan_trip_evidence_${photo.tripId}`,
        JSON.stringify([...existing, item]),
      );
      this.localEvidenceStore.push(item);
      return createSuccess(item);
    } catch (err: any) {
      return createError<EvidenceItem>(
        err.code || 'ERR_EVIDENCE_UPLOAD',
        err.message || 'Photo evidence could not be uploaded.',
        true,
      );
    }
  }

  async getEvidenceByTrip(
    tripId: string,
    stage?: QuantityStage,
  ): Promise<Result<EvidenceItem[]>> {
    let stored: EvidenceItem[];
    try {
      stored = await this.evidenceForTrip(tripId);
    } catch (err: any) {
      return createError<EvidenceItem[]>(
        'ERR_EVIDENCE_READ',
        err.message || 'Could not load trip evidence.',
        true,
      );
    }
    const filtered = stored.filter(
      (e) => e.tripId === tripId && (!stage || e.stage === stage),
    );
    return createSuccess(filtered);
  }

  async prepareDelivery(
    tripId: string,
    evidenceId: string,
  ): Promise<Result<void>> {
    try {
      await mobileApi.post(
        `/api/v1/driver/trips/${tripId}/deliver`,
        { evidenceId },
        { idempotencyKey: generateIdempotencyKey('deliv_submit') },
      );
      return createSuccess(undefined);
    } catch (err: any) {
      if (err.status === 409) {
        try {
          const trip = await mobileApi.get<any>(`/api/v1/trips/${tripId}`);
          if (trip?.status === 'DELIVERY_PENDING_CONFIRMATION')
            return createSuccess(undefined);
        } catch {
          // Keep the original delivery preparation error.
        }
      }
      return createError<void>(
        err.code || 'ERR_DELIVERY_PREPARE',
        err.message || 'Delivery could not be prepared.',
        true,
      );
    }
  }

  async recordQuantity(
    record: Omit<QuantityRecord, 'quantityRecordId' | 'syncStatus'>,
  ): Promise<Result<QuantityRecord>> {
    try {
      const initiatingDriver = await AsyncStorage.getItem(ACTIVE_DRIVER_KEY);
      const actualWeightKg = weightKg(record.measuredQuantity, record.unit);
      const measurement = measuredKg(
        String(actualWeightKg),
        record.grossWeightKg === undefined ? '' : String(record.grossWeightKg),
        record.tareWeightKg === undefined ? '' : String(record.tareWeightKg),
      );
      const note = measurementNote(record.varianceNote || '');
      const items = record.items
        ?.map((i) => ({
          orderItemId: i.orderItemId,
          actualQuantity: itemQuantity(String(i.actualQuantity)),
        }))
        .sort((a, b) => a.orderItemId.localeCompare(b.orderItemId));
      if (
        items &&
        (!items.length ||
          new Set(items.map((i) => i.orderItemId)).size !== items.length)
      )
        throw new Error('Provide one actual count for every item.');
      const consignmentId = record.consignmentId || record.itemId;
      const kind = record.stage === 'pickup' ? 'LOAD' : 'UNLOAD';

      let loadEvents: any[] = [];
      try {
        loadEvents = await mobileApi.get<any[]>(
          `/api/v1/consignments/${consignmentId}/load-events`,
        );
      } catch (error) {
        if (
          error instanceof ApiError &&
          error.status < 500 &&
          error.status !== 408 &&
          error.status !== 429
        )
          throw error;
        // The queued mutation still carries a server-confirmed evidence ID.
      }
      const existingEvent = (Array.isArray(loadEvents) ? loadEvents : []).find(
        (event: any) => event.trip_id === record.tripId && event.kind === kind,
      );

      const previousMeasurement = existingEvent?.weight_assessment;
      const differentOptional = (
        submitted: number | undefined,
        previous: unknown,
      ) => submitted !== (previous == null ? undefined : Number(previous));
      if (
        existingEvent &&
        !record.correction &&
        (Number(existingEvent.actual_weight_kg) !== actualWeightKg ||
          Number(existingEvent.actual_package_count) !==
            Math.round(record.packageCount ?? 1) ||
          (existingEvent.variance_note || undefined) !== note ||
          (items !== undefined &&
            JSON.stringify(
              (existingEvent.items || [])
                .map((i: any) => ({
                  orderItemId: i.order_item_id,
                  actualQuantity: Number(i.actual_quantity),
                }))
                .sort((a: any, b: any) =>
                  a.orderItemId.localeCompare(b.orderItemId),
                ),
            ) !== JSON.stringify(items)) ||
          differentOptional(
            record.grossWeightKg,
            previousMeasurement?.gross_weight_kg,
          ) ||
          differentOptional(
            record.tareWeightKg,
            previousMeasurement?.tare_weight_kg,
          ) ||
          differentOptional(
            record.scalePrecisionG,
            previousMeasurement?.scale_precision_g,
          ))
      )
        return createError(
          'QUANTITY_ALREADY_RECORDED',
          'A different measurement is already recorded. Refresh and use the review process; do not overwrite it.',
          true,
        );
      if (
        record.correction &&
        (!existingEvent || existingEvent.id !== record.correction.eventId)
      )
        throw new Error('Refresh the saved measurement before correcting it.');
      if (
        record.correction &&
        (!existingEvent.evidence_id ||
          existingEvent.evidence_id.startsWith('evi-') ||
          (record.evidenceId &&
            record.evidenceId !== existingEvent.evidence_id))
      )
        throw new Error(
          'Corrections must retain the original confirmed evidence.',
        );
      let evidenceId = record.correction
        ? existingEvent.evidence_id
        : record.evidenceId;
      if (!evidenceId) {
        const matches = (await this.evidenceForTrip(record.tripId)).filter(
          (e) => e.stage === record.stage,
        );
        evidenceId = matches[matches.length - 1]?.evidenceId;
      }

      let confirmedEvent: any = existingEvent;
      let syncStatus: 'confirmed' | 'local' = 'confirmed';
      if (
        (!existingEvent || record.correction) &&
        evidenceId &&
        !evidenceId.startsWith('evi-')
      ) {
        const body = {
          consignmentId,
          kind,
          ...measurement,
          ...(record.scalePrecisionG !== undefined
            ? { scalePrecisionG: record.scalePrecisionG }
            : {}),
          actualPackageCount: Math.round(record.packageCount ?? 1),
          evidenceId,
          ...(items ? { items } : {}),
          ...(note ? { varianceNote: note } : {}),
          ...(record.correction ? { correction: record.correction } : {}),
        };
        const fingerprint = JSON.stringify([record.tripId, body]);
        const idempotencyKey =
          this.directQuantityKeys.get(fingerprint) ||
          generateIdempotencyKey('load');
        this.directQuantityKeys.set(fingerprint, idempotencyKey);
        if (
          (await AsyncStorage.getItem(ACTIVE_DRIVER_KEY)) !== initiatingDriver
        )
          throw new Error('Driver account changed. Reopen the shipment.');
        const driverId = initiatingDriver;
        if (driverId && !record.correction) {
          const sync = new SqliteSyncRepository();
          const queued = await sync.queueOperation({
            idempotencyKey,
            actionType: 'quantity',
            title: `${kind} quantity`,
            description: 'Quantity event with previously uploaded evidence',
            maxRetries: 8,
            payload: {
              driverId,
              tripId: record.tripId,
              kind: 'load_event' as const,
              body,
            },
          });
          if (!queued.success)
            return createError(queued.error.code, queued.error.message);
          const replay = await sync.retryOperation(queued.data.operationId);
          if (!replay.success)
            return createError('SYNC_REPLAY_ERROR', replay.error.message);
          if (replay.data.status === 'conflict') {
            // A definitive rejection is a new deliberate attempt next time;
            // unknown/network outcomes retain their original idempotency key.
            if (this.directQuantityKeys.get(fingerprint) === idempotencyKey)
              this.directQuantityKeys.delete(fingerprint);
            return createError(
              'QUANTITY_REJECTED',
              replay.data.errorMessage ||
                replay.data.conflictReason ||
                'Server rejected quantity event.',
            );
          }
          if (replay.data.status !== 'confirmed') syncStatus = 'local';
          else confirmedEvent = replay.data.serverResult;
        } else {
          confirmedEvent = await mobileApi.post(
            `/api/v1/driver/trips/${record.tripId}/load-events`,
            body,
            { idempotencyKey },
          );
        }
      } else if (
        !existingEvent &&
        (!evidenceId || evidenceId.startsWith('evi-'))
      ) {
        return createError<QuantityRecord>(
          'ERR_EVIDENCE_REQUIRED',
          'Confirmed photo evidence is required before recording quantity.',
          true,
        );
      }

      if (
        syncStatus === 'confirmed' &&
        items &&
        !Array.isArray(confirmedEvent?.items)
      ) {
        const readback = await mobileApi.get<any[]>(
          `/api/v1/consignments/${consignmentId}/load-events`,
        );
        const confirmed = readback.find(
          (event) =>
            event.id === confirmedEvent?.id &&
            event.trip_id === record.tripId &&
            event.kind === kind,
        );
        if (!confirmed || !Array.isArray(confirmed.items))
          throw new Error(
            'Measurement was received but item readback is unavailable. Refresh before retrying; do not create a replacement measurement.',
          );
        confirmedEvent = confirmed;
      }
      if (syncStatus === 'confirmed' && items) {
        const recordedItems = (confirmedEvent?.items || [])
          .map((i: any) => ({
            orderItemId: i.order_item_id,
            actualQuantity: Number(i.actual_quantity),
          }))
          .sort((a: any, b: any) => a.orderItemId.localeCompare(b.orderItemId));
        if (
          JSON.stringify(recordedItems) !== JSON.stringify(items) ||
          (confirmedEvent?.variance_note || undefined) !== note
        )
          throw new Error(
            'Server item counts or explanation did not match this measurement. Refresh and contact Fleet; this submission is not confirmed here.',
          );
      }
      const saved: QuantityRecord = {
        quantityRecordId: confirmedEvent?.id || `qty-${Date.now()}`,
        ...measurement,
        scalePrecisionG: record.scalePrecisionG,
        reviewRequired: confirmedEvent?.status === 'REVIEW_REQUIRED',
        weightAssessment:
          confirmedEvent?.weightAssessment ||
          (confirmedEvent?.weight_assessment
            ? {
                classification: confirmedEvent.weight_assessment.classification,
                baselineKind: confirmedEvent.weight_assessment.baseline_kind,
                firstMeasurementAccepted:
                  confirmedEvent.kind === 'LOAD' &&
                  confirmedEvent.status === 'RECORDED' &&
                  confirmedEvent.weight_assessment.baseline_kind ===
                    'PROFILE_ALLOWANCE',
                policyId: confirmedEvent.weight_assessment.policy_id,
                policyVersion: confirmedEvent.weight_assessment.policy_version,
                deltaKg: Number(
                  confirmedEvent.weight_assessment.delta_weight_kg,
                ),
                deltaPercent:
                  confirmedEvent.weight_assessment.delta_percent === null
                    ? null
                    : Number(confirmedEvent.weight_assessment.delta_percent),
              }
            : undefined),
        tripId: record.tripId,
        stage: record.stage,
        itemId: record.itemId,
        consignmentId: record.consignmentId,
        canCorrect: confirmedEvent?.can_correct === true,
        correctionRevision: Number(confirmedEvent?.correction_revision || 0),
        correctionReason: confirmedEvent?.correction_reason || undefined,
        packageCount:
          confirmedEvent?.actual_package_count != null
            ? Number(confirmedEvent.actual_package_count)
            : record.packageCount,
        evidenceId: existingEvent ? existingEvent.evidence_id : evidenceId,
        measuredQuantity:
          confirmedEvent?.actual_weight_kg != null
            ? Number(confirmedEvent.actual_weight_kg)
            : actualWeightKg,
        unit: 'KG',
        varianceNote:
          syncStatus === 'confirmed'
            ? (confirmedEvent?.variance_note ?? undefined)
            : note,
        items:
          syncStatus === 'confirmed'
            ? confirmedEvent?.items?.map((i: any) => ({
                orderItemId: i.order_item_id,
                actualQuantity: Number(i.actual_quantity),
              }))
            : items,
        syncStatus,
        capturedAt: record.capturedAt,
      };

      this.localQuantities.push(saved);
      return createSuccess(saved);
    } catch (err: any) {
      return createError<QuantityRecord>(
        err.code || 'ERR_QUANTITY_UPLOAD',
        err.message || 'Quantity could not be recorded.',
        true,
      );
    }
  }

  async getQuantitiesByTrip(
    tripId: string,
    stage?: QuantityStage,
  ): Promise<Result<QuantityRecord[]>> {
    try {
      const trip = await mobileApi.get<any>(`/api/v1/trips/${tripId}`);
      const groups = await Promise.all(
        (trip?.consignments || []).map((c: any) =>
          mobileApi.get<any[]>(`/api/v1/consignments/${c.id}/load-events`),
        ),
      );
      const events: any[] = groups
        .flat()
        .filter((e: any) => e.trip_id === tripId);
      return createSuccess(
        (Array.isArray(events) ? events : [])
          .filter(
            (e) =>
              !stage || e.kind === (stage === 'pickup' ? 'LOAD' : 'UNLOAD'),
          )
          .map((e) => ({
            quantityRecordId: e.id,
            canCorrect: e.can_correct === true,
            splitDropId: e.split_drop_id ?? undefined,
            correctionRevision: Number(e.correction_revision || 0),
            correctionReason: e.correction_reason || undefined,
            tripId,
            stage:
              e.kind === 'LOAD' ? ('pickup' as const) : ('delivery' as const),
            itemId: e.consignment_id,
            consignmentId: e.consignment_id,
            measuredQuantity: Number(e.actual_weight_kg),
            unit: 'KG',
            packageCount: Number(e.actual_package_count),
            varianceNote: e.variance_note || undefined,
            items: e.items?.map((i: any) => ({
              orderItemId: i.order_item_id,
              actualQuantity: Number(i.actual_quantity),
            })),
            evidenceId: e.evidence_id,
            syncStatus: 'confirmed' as const,
            capturedAt: e.created_at,
            reviewRequired: e.status === 'REVIEW_REQUIRED',
            scalePrecisionG:
              e.weight_assessment?.scale_precision_g == null
                ? undefined
                : Number(e.weight_assessment.scale_precision_g),
            grossWeightKg:
              e.weight_assessment?.gross_weight_kg == null
                ? undefined
                : Number(e.weight_assessment.gross_weight_kg),
            tareWeightKg:
              e.weight_assessment?.tare_weight_kg == null
                ? undefined
                : Number(e.weight_assessment.tare_weight_kg),
            weightAssessment: e.weight_assessment
              ? {
                  classification: e.weight_assessment.classification,
                  baselineKind: e.weight_assessment.baseline_kind,
                  firstMeasurementAccepted:
                    e.kind === 'LOAD' &&
                    e.status === 'RECORDED' &&
                    e.weight_assessment.baseline_kind === 'PROFILE_ALLOWANCE',
                  policyId: e.weight_assessment.policy_id,
                  policyVersion: e.weight_assessment.policy_version,
                  deltaKg: Number(e.weight_assessment.delta_weight_kg),
                  deltaPercent:
                    e.weight_assessment.delta_percent == null
                      ? null
                      : Number(e.weight_assessment.delta_percent),
                }
              : undefined,
          })),
      );
    } catch (error: any) {
      return createError(
        'QUANTITY_READ_FAILED',
        error.message || 'Could not refresh quantities.',
        true,
      );
    }
  }

  async submitDeliveryVerification(
    tripId: string,
    method: VerificationMethod,
    codeOrSignature: string,
    evidenceIds: string[],
    consignmentId?: string,
  ): Promise<Result<DeliveryVerification>> {
    if (method !== 'otp' || !/^\d{6}$/.test(codeOrSignature)) {
      return createError(
        'ERR_INVALID_DELIVERY_OTP',
        'Enter the six-digit receiver code.',
        false,
      );
    }

    let savedEvidence: EvidenceItem[];
    try {
      savedEvidence = await this.evidenceForTrip(tripId);
    } catch (err: any) {
      return createError(
        'ERR_EVIDENCE_READ',
        err.message || 'Could not load signed delivery proof.',
        true,
      );
    }
    // Legacy single-delivery photos may lack local consignment metadata. Only
    // a fresh, unambiguous server trip can bind those photos; never a first-item guess.
    let legacySingleScope = false;
    if (
      consignmentId &&
      savedEvidence.some(
        (item) => !item.consignmentId && evidenceIds.includes(item.evidenceId),
      )
    ) {
      try {
        const trip = await mobileApi.get<any>(`/api/v1/trips/${tripId}`);
        legacySingleScope =
          trip?.consignments?.length === 1 &&
          trip.consignments[0].id === consignmentId;
      } catch {
        return createError(
          'ERR_DELIVERY_EVIDENCE_REQUIRED',
          'Refresh this delivery before verifying its PIN.',
          true,
        );
      }
    }
    const signedProof = savedEvidence.find(
      (item) =>
        item.tripId === tripId &&
        item.stage === 'delivery' &&
        (!consignmentId ||
          item.consignmentId === consignmentId ||
          (!item.consignmentId && legacySingleScope)) &&
        item.type === 'document_sign' &&
        item.syncStatus === 'confirmed' &&
        evidenceIds.includes(item.evidenceId),
    );
    if (!signedProof) {
      return createError(
        'ERR_DELIVERY_EVIDENCE_REQUIRED',
        'Upload the signed delivery proof before verifying the receiver code.',
        true,
      );
    }

    try {
      const verificationPath = consignmentId
        ? `/api/v1/driver/trips/${tripId}/consignments/${consignmentId}/verify-delivery-otp`
        : `/api/v1/driver/trips/${tripId}/verify-delivery-otp`;
      const receipt = await mobileApi.post<any>(
        verificationPath,
        { otp: codeOrSignature, evidenceId: signedProof.evidenceId },
        { idempotencyKey: generateIdempotencyKey('deliv') },
      );
      if (
        receipt?.tripId !== tripId ||
        (consignmentId && receipt.consignmentId !== consignmentId) ||
        receipt.consignmentStatus !== 'DELIVERED' ||
        receipt.codeVerified !== true ||
        receipt.buyerSignoffRequired !== false ||
        receipt.proofOfDeliveryId !== signedProof.evidenceId ||
        typeof receipt.receiptId !== 'string' ||
        !receipt.receiptId ||
        !Number.isFinite(Date.parse(receipt.receivedAt))
      ) {
        throw new Error(
          'Delivery completion was not confirmed for this exact receipt. Refresh before retrying.',
        );
      }
      return createSuccess({
        verificationId: receipt.receiptId,
        tripId,
        verificationMethod: method,
        otpState: 'verified',
        deliveryComplete: true,
        consignmentId: receipt.consignmentId,
        verifiedAt: receipt.receivedAt,
        evidenceIds: [signedProof.evidenceId],
        syncStatus: 'confirmed',
      });
    } catch (err: any) {
      return createError<DeliveryVerification>(
        err.code || 'ERR_VERIFICATION_FAILED',
        err.message || 'The receiver code could not be verified.',
        true,
      );
    }
  }

  async submitPickupVerification(
    tripId: string,
    otp: string,
    consignmentId?: string,
  ): Promise<Result<{ verificationId: string; verifiedAt: string }>> {
    try {
      let targetConsignmentId = consignmentId;
      if (!targetConsignmentId) {
        try {
          const tripRes = await mobileApi.get<any>(`/api/v1/trips/${tripId}`);
          targetConsignmentId =
            tripRes?.consignments?.[0]?.id || tripRes?.consignment_id;
        } catch {
          // non-blocking
        }
      }

      if (!targetConsignmentId) {
        return createError(
          'ERR_CONSIGNMENT_REQUIRED',
          'A confirmed consignment is required for pickup verification.',
          false,
        );
      }

      const idempotencyKey = generateIdempotencyKey('pck');
      await mobileApi.post(
        `/api/v1/driver/trips/${tripId}/consignments/${targetConsignmentId}/verify-pickup-otp`,
        { otp: otp.trim() },
        { idempotencyKey },
      );

      return createSuccess({
        verificationId: `v-pickup-${targetConsignmentId}-${Date.now()}`,
        verifiedAt: new Date().toISOString(),
      });
    } catch (err: any) {
      return createError<{ verificationId: string; verifiedAt: string }>(
        err.code || 'ERR_PICKUP_OTP_FAILED',
        documentBlockerMessage(
          err.code,
          err.message ||
            'Pickup code verification failed. Please check the code with the seller and try again.',
        ),
        false,
      );
    }
  }
}
