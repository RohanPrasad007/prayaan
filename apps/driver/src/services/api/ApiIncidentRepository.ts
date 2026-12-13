import type { IIncidentRepository } from '@/src/repositories/interfaces/IIncidentRepository';
import type { Result } from '@/src/models/common';
import type {
  IncidentReport,
  IncidentCategory,
  IncidentStatus,
} from '@/src/models/incident';
import { createSuccess, createError } from '@/src/models/common';
import { mobileApi, generateIdempotencyKey } from './apiClient';
import AsyncStorage from '@/src/storage/compatible-storage';
import {
  ACTIVE_DRIVER_KEY,
  SqliteSyncRepository,
} from '@/src/repositories/local/SqliteSyncRepository';

export class ApiIncidentRepository implements IIncidentRepository {
  async reportIncident(
    report: Omit<
      IncidentReport,
      'incidentId' | 'status' | 'reportedAt' | 'triageDeadline' | 'syncStatus'
    >,
  ): Promise<Result<IncidentReport>> {
    const idempotencyKey = generateIdempotencyKey('inc');
    let driverId: string | null;
    try {
      driverId = await AsyncStorage.getItem(ACTIVE_DRIVER_KEY);
    } catch {
      return createError(
        'SYNC_STORAGE_ERROR',
        'Could not check the signed-in driver for this report.',
      );
    }
    let confirmedResult: Record<string, unknown> | null = null;
    if (driverId) {
      const sync = new SqliteSyncRepository();
      const queued = await sync.queueOperation({
        idempotencyKey,
        actionType: 'incident',
        title: 'Incident report',
        description: report.description,
        maxRetries: 8,
        payload: {
          driverId,
          tripId: report.tripId,
          kind: 'incident' as const,
          body: {
            category: report.category,
            description: report.description,
            evidenceIds: report.evidenceIds || [],
          },
        },
      });
      if (!queued.success)
        return createError('SYNC_STORAGE_ERROR', queued.error.message);
      const replay = await sync.retryOperation(queued.data.operationId);
      if (!replay.success)
        return createError('SYNC_REPLAY_ERROR', replay.error.message);
      if (replay.data.status === 'conflict') {
        return createError(
          'INCIDENT_REJECTED',
          replay.data.errorMessage ||
            replay.data.conflictReason ||
            'Server rejected this report.',
        );
      }
      if (replay.data.status !== 'confirmed') {
        return createSuccess({
          incidentId: queued.data.operationId,
          tripId: report.tripId,
          category: report.category,
          description: report.description,
          evidenceIds: report.evidenceIds || [],
          status: 'submitted',
          reportedAt: queued.data.createdAt,
          triageDeadline: new Date(Date.now() + 48 * 3600000).toISOString(),
          syncStatus: 'local',
          updatedAt: queued.data.createdAt,
        });
      }
      confirmedResult = replay.data.serverResult || null;
    }
    try {
      const res: any =
        confirmedResult ||
        (await mobileApi.post<any>(
          `/api/v1/driver/trips/${report.tripId}/incidents`,
          {
            category: report.category,
            description: report.description,
            evidenceIds: report.evidenceIds || [],
          },
          { idempotencyKey },
        ));
      if (!res?.id)
        throw new Error('Incident report was not confirmed by the server.');
      const linkedEvidenceIds: string[] = Array.isArray(res.evidence_ids)
        ? res.evidence_ids
        : [];
      if (
        linkedEvidenceIds.length !== (report.evidenceIds || []).length ||
        (report.evidenceIds || []).some((id) => !linkedEvidenceIds.includes(id))
      ) {
        throw new Error(
          'Incident was received, but photo linkage was not confirmed. Check the incident status before retrying.',
        );
      }

      const saved: IncidentReport = {
        incidentId: res.id,
        tripId: report.tripId,
        category: report.category,
        description: report.description,
        evidenceIds: linkedEvidenceIds,
        status: (res?.status?.toLowerCase() as IncidentStatus) || 'submitted',
        reportedAt: res?.created_at || new Date().toISOString(),
        triageDeadline:
          res?.response_due_at ||
          new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
        syncStatus: 'confirmed',
        updatedAt: res?.created_at || new Date().toISOString(),
      };

      return createSuccess(saved);
    } catch (err: any) {
      return createError<IncidentReport>(
        err.code || 'ERR_INCIDENT_REPORT',
        err.message || 'Failed to report incident to server.',
        false,
      );
    }
  }

  async getIncidentsByTrip(tripId: string): Promise<Result<IncidentReport[]>> {
    try {
      const res = await mobileApi.get<any[]>(
        `/api/v1/trips/${tripId}/incidents`,
      );
      if (
        !Array.isArray(res) ||
        res.some((r) => !r || typeof r.id !== 'string')
      )
        throw new Error('Invalid incident list response.');
      const rows = res;

      const mapped: IncidentReport[] = rows.map((r) => ({
        incidentId: r.id,
        tripId: r.trip_id,
        category: (r.category as IncidentCategory) || 'other',
        description: r.description,
        evidenceIds: Array.isArray(r.evidence_ids) ? r.evidence_ids : [],
        status: (r.status?.toLowerCase() as IncidentStatus) || 'submitted',
        reportedAt: r.created_at || new Date().toISOString(),
        triageDeadline:
          r.response_due_at ||
          new Date(
            new Date(r.created_at || Date.now()).getTime() + 48 * 3600000,
          ).toISOString(),
        syncStatus: 'confirmed',
        updatedAt: r.created_at || new Date().toISOString(),
      }));

      return createSuccess(mapped);
    } catch (err: any) {
      return createError<IncidentReport[]>(
        err.code || 'ERR_INCIDENT_READ',
        err.message || 'Could not load trip incidents.',
        true,
      );
    }
  }

  async getIncidentById(incidentId: string): Promise<Result<IncidentReport>> {
    try {
      const res = await mobileApi.get<any>(`/api/v1/incidents/${incidentId}`);
      if (!res) {
        return createError<IncidentReport>(
          'ERR_INCIDENT_NOT_FOUND',
          'Incident not found.',
          false,
        );
      }

      const mapped: IncidentReport = {
        incidentId: res.id,
        tripId: res.trip_id,
        category: (res.category as IncidentCategory) || 'other',
        description: res.description,
        evidenceIds: Array.isArray(res.evidence_ids) ? res.evidence_ids : [],
        status: (res.status?.toLowerCase() as IncidentStatus) || 'submitted',
        reportedAt: res.created_at || new Date().toISOString(),
        triageDeadline:
          res.response_due_at ||
          new Date(
            new Date(res.created_at || Date.now()).getTime() + 48 * 3600000,
          ).toISOString(),
        syncStatus: 'confirmed',
        resolutionNote: res.updates?.[res.updates.length - 1]?.message,
        updatedAt: res.created_at || new Date().toISOString(),
      };

      return createSuccess(mapped);
    } catch (err: any) {
      return createError<IncidentReport>(
        err.code || 'ERR_INCIDENT_NOT_FOUND',
        err.message || 'Incident not found.',
        false,
      );
    }
  }
}
