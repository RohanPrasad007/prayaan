import { localTripDraftPending } from './localTripDraftPending';
import { readRoadGeometry } from '../tripNavigation';
import { documentBlockerMessage } from '../documentBlockerMessage';
import { recordPickupArrival, getPickupReadiness } from './pickupReadiness';
import { mapStopAddress, tripEndpointStops } from './stopAddress';
import type { ITripRepository } from '@/src/repositories/interfaces/ITripRepository';
import type { Result } from '@/src/models/common';
import type {
  Trip,
  TripMilestone,
  MilestoneType,
  LocationPoint,
  TripStatus,
  TripEvent,
  TripChecklist,
  ChecklistItem,
} from '@/src/models/trip';
import { createSuccess, createError } from '@/src/models/common';
import { mobileApi, generateIdempotencyKey } from './apiClient';
import {
  ACTIVE_DRIVER_KEY,
  SqliteSyncRepository,
} from '@/src/repositories/local/SqliteSyncRepository';
import AsyncStorage from '@/src/storage/compatible-storage';
import {
  DEFAULT_DELIVERY_CHECKLIST_ITEMS,
  DEFAULT_PRELOAD_CHECKLIST_ITEMS,
} from '@/src/constants/checklists';

export class ApiTripRepository implements ITripRepository {
  async acknowledgeAssignment(assignmentId: string): Promise<Result<void>> {
    try {
      const idempotencyKey = generateIdempotencyKey('ack');
      await mobileApi.post(
        `/api/v1/driver/assignments/${assignmentId}/acknowledge`,
        {},
        { idempotencyKey },
      );
      return createSuccess(undefined);
    } catch (err: any) {
      return createError<void>(
        err.code || 'ERR_ACK_FAILED',
        err.message || 'Failed to acknowledge assignment.',
        false,
      );
    }
  }

  private reconcileStatusAndMilestones(
    t: any,
    cachedStatus?: string | null,
  ): { status: TripStatus; milestones: TripMilestone[] } {
    const rawStatus = String(t.status || '').toUpperCase();
    const rawEvents = Array.isArray(t.events) ? t.events : [];
    // Trip-wide drafts cannot select a pooled cargo's delivery stage.
    if (rawEvents.some((e: any) => e.kind === 'POOL_PICKUP_ADDED'))
      cachedStatus = null;

    const milestones: TripMilestone[] = [];

    const pickupVerifiedEvent = rawEvents.find(
      (e: any) =>
        e.kind === 'PICKUP_CODE_VERIFIED' || e.kind === 'PICKUP_VERIFIED',
    );
    const allPickupVerified =
      Array.isArray(t.consignments) &&
      t.consignments.length > 0 &&
      t.consignments.every((c: any) =>
        rawEvents.some(
          (e: any) =>
            e.kind === 'PICKUP_CODE_VERIFIED' &&
            e.details?.consignmentId === c.id,
        ),
      );
    if (!allPickupVerified && cachedStatus === 'loading') cachedStatus = null;
    const arrivalEvents = rawEvents.filter(
      (e: any) => e.kind === 'DRIVER_ARRIVED',
    );
    for (const event of arrivalEvents) {
      milestones.push({
        milestoneId: event.id,
        tripId: t.id,
        type: 'pickup_arrival',
        capturedAt: event.details?.capturedAt || event.created_at,
        serverConfirmedAt: event.created_at,
        syncStatus: 'confirmed',
        consignmentId: event.details?.consignmentId || undefined,
        note: 'Physical pickup arrival recorded',
      });
    }

    const tripStartedEvent = rawEvents.find(
      (e: any) => e.kind === 'TRIP_STARTED',
    );
    if (tripStartedEvent) {
      milestones.push({
        milestoneId: `ms-start-${tripStartedEvent.id || t.id}`,
        tripId: t.id,
        type: 'transit_start',
        capturedAt: tripStartedEvent.created_at || new Date().toISOString(),
        serverConfirmedAt: tripStartedEvent.created_at,
        syncStatus: 'confirmed',
        note: 'Corridor transit started',
      });
    }

    const deliveryVerifiedEvent = rawEvents.find(
      (e: any) =>
        e.kind === 'DELIVERY_CODE_VERIFIED' || e.kind === 'DELIVERY_CONFIRMED',
    );
    if (deliveryVerifiedEvent) {
      milestones.push({
        milestoneId: `ms-del-${deliveryVerifiedEvent.id || t.id}`,
        tripId: t.id,
        type: 'delivery_verified',
        capturedAt:
          deliveryVerifiedEvent.created_at || new Date().toISOString(),
        serverConfirmedAt: deliveryVerifiedEvent.created_at,
        syncStatus: 'confirmed',
        note:
          deliveryVerifiedEvent.kind === 'DELIVERY_CONFIRMED'
            ? 'Buyer confirmed delivery'
            : 'Receiver handoff code verified',
      });
    }

    // Derive granular client status based on raw backend status and event history
    let status: TripStatus = 'assigned';
    if (rawStatus === 'COMPLETED' || rawStatus === 'DELIVERED') {
      status = 'delivered';
    } else if (rawStatus === 'DELIVERY_PENDING_CONFIRMATION') {
      status = 'unloading';
    } else if (
      rawStatus === 'IN_PROGRESS' ||
      rawStatus === 'ACTIVE' ||
      tripStartedEvent
    ) {
      status =
        cachedStatus === 'at_delivery' || cachedStatus === 'unloading'
          ? cachedStatus
          : 'in_transit';
    } else if (rawStatus === 'AT_DELIVERY') {
      status = 'at_delivery';
    } else if (
      rawStatus === 'LOADING' ||
      (allPickupVerified && cachedStatus === 'loading')
    ) {
      status = 'loading';
    } else if (
      rawStatus === 'AT_PICKUP' ||
      pickupVerifiedEvent ||
      arrivalEvents.length > 0
    ) {
      status = cachedStatus === 'loading' ? 'loading' : 'at_pickup';
    } else {
      status = 'assigned';
    }

    return { status, milestones };
  }

  private buildStopAddress(
    stop: any,
    _fallbackName: string,
    hubName?: string,
    city?: string,
    addressLine?: string,
    _contactPerson = '',
    contactPhone = '',
  ) {
    return mapStopAddress(
      stop?.address ?? {
        name: hubName,
        city,
        address: addressLine,
        contactPhone,
      },
      stop?.location,
    );
  }

  async getActiveTrip(): Promise<Result<Trip | null>> {
    try {
      const dash = await mobileApi.get<any>('/api/v1/driver/dashboard');
      if (!dash || !dash.activeAssignment) {
        return createSuccess(null);
      }

      const assignment = dash.activeAssignment;
      const assignmentId = assignment.assignment_id || assignment.id;

      // Auto-acknowledge pending assignment as agreed
      if (assignment.assignment_status === 'PENDING_ACK' && assignmentId) {
        const acknowledged = await this.acknowledgeAssignment(assignmentId);
        if (!acknowledged.success) {
          return createError<Trip | null>(
            acknowledged.error.code,
            acknowledged.error.message,
            true,
          );
        }
        assignment.assignment_status = 'ACKNOWLEDGED';
      }

      const tripId = assignment.trip_id;
      const t = await mobileApi.get<any>(`/api/v1/trips/${tripId}`);
      if (!t) {
        return createSuccess(null);
      }

      let cachedStatus: string | null = null;
      try {
        cachedStatus = await AsyncStorage.getItem(
          `prayaan_trip_status_${tripId}`,
        );
      } catch {}

      const { status, milestones } = this.reconcileStatusAndMilestones(
        t,
        cachedStatus,
      );

      const { origin: originStop, destination: destStop } =
        tripEndpointStops(t);
      const rawConsignments = Array.isArray(t.consignments)
        ? t.consignments
        : [];
      const isCargoReady =
        rawConsignments.length === 0
          ? true
          : rawConsignments.every(
              (c: any) =>
                c.is_cargo_ready === true ||
                c.isCargoReady === true ||
                c.status === 'READY' ||
                c.status === 'IN_TRANSIT' ||
                c.status === 'LOADED' ||
                c.status === 'DELIVERED',
            );

      const adaptedTrip: Trip = {
        routeVersion: t.version,
        roadGeometry: readRoadGeometry(t.legs),
        hasPooledRoute:
          t.consignments?.some(
            (c: { split_plan?: { id?: string } }) => !!c.split_plan?.id,
          ) ||
          (Array.isArray(t.events) &&
            t.events.some(
              (event: { kind: string }) => event.kind === 'POOL_PICKUP_ADDED',
            )),
        tripId: t.id,
        shipmentId: t.consignments?.[0]?.id || `SHP-${t.id.slice(0, 8)}`,
        assignmentId: assignmentId || `ASN-${t.id.slice(0, 8)}`,
        driverId: dash.driver.id,
        vehicleId: dash.displayVehicle?.id || 'veh-current',
        status,
        awaitingBuyerConfirmation:
          String(t.status).toUpperCase() === 'DELIVERY_PENDING_CONFIRMATION',
        localStatusPending: localTripDraftPending(
          t.status,
          cachedStatus,
          status,
        ),
        cargoReady: isCargoReady,
        consignments: rawConsignments.map((c: any) => ({
          ...c,
          publicRef: c.publicRef || c.public_ref,
        })),
        milestones,
        origin: this.buildStopAddress(
          originStop,
          'Origin Loading Hub',
          t.origin_hub_name,
          t.origin_city,
          t.origin_address,
          'Hub Dispatcher',
          t.origin_contact_phone,
        ),
        destination: this.buildStopAddress(
          destStop,
          'Destination Terminal',
          t.destination_hub_name,
          t.destination_city,
          t.destination_address,
          'Receiving In-charge',
          t.destination_contact_phone,
        ),
        currentStopIndex: 0,
        totalStops: t.stops?.length || 2,
        startedAt: t.started_at || t.planned_start_at,
        completedAt: t.completed_at,
        createdAt: t.created_at || new Date().toISOString(),
        updatedAt: t.updated_at || new Date().toISOString(),
      };

      return createSuccess(adaptedTrip);
    } catch (err: any) {
      return createError<Trip | null>(
        err.code || 'ERR_TRIP_FETCH',
        err.message || 'Failed to fetch active trip.',
        false,
      );
    }
  }

  private async hydrateTrip(t: any, dash: any): Promise<Trip> {
    const tripId = t.id;
    const driverId = dash?.driver?.id;
    if (!driverId) throw new Error('Driver profile could not be found.');
    const assignment = Array.isArray(t.assignments)
      ? t.assignments.find((item: any) => item.driver_id === driverId)
      : undefined;

    let cachedStatus: string | null = null;
    try {
      cachedStatus = await AsyncStorage.getItem(
        `prayaan_trip_status_${tripId}`,
      );
    } catch {}

    const { status, milestones } = this.reconcileStatusAndMilestones(
      t,
      cachedStatus,
    );

    const rawConsignments = Array.isArray(t.consignments) ? t.consignments : [];
    const isCargoReady =
      rawConsignments.length === 0
        ? true
        : rawConsignments.every(
            (c: any) =>
              c.is_cargo_ready === true ||
              c.isCargoReady === true ||
              c.status === 'READY' ||
              c.status === 'IN_TRANSIT' ||
              c.status === 'LOADED' ||
              c.status === 'DELIVERED',
          );
    const { origin: originStop, destination: destinationStop } =
      tripEndpointStops(t);

    const adaptedTrip: Trip = {
      routeVersion: t.version,
      roadGeometry: readRoadGeometry(t.legs),
      hasPooledRoute:
        t.consignments?.some(
          (c: { split_plan?: { id?: string } }) => !!c.split_plan?.id,
        ) ||
        (Array.isArray(t.events) &&
          t.events.some(
            (event: { kind: string }) => event.kind === 'POOL_PICKUP_ADDED',
          )),
      tripId: t.id,
      shipmentId: t.consignments?.[0]?.id || `SHP-${t.id.slice(0, 8)}`,
      assignmentId: assignment?.id || `ASN-${t.id.slice(0, 8)}`,
      driverId,
      vehicleId:
        assignment?.vehicle_id || dash.displayVehicle?.id || 'veh-current',
      status,
      awaitingBuyerConfirmation:
        String(t.status).toUpperCase() === 'DELIVERY_PENDING_CONFIRMATION',
      localStatusPending: localTripDraftPending(t.status, cachedStatus, status),
      cargoReady: isCargoReady,
      consignments: rawConsignments.map((c: any) => ({
        ...c,
        publicRef: c.publicRef || c.public_ref,
      })),
      milestones,
      origin: this.buildStopAddress(
        originStop,
        'Origin Loading Hub',
        t.origin_hub_name,
        t.origin_city,
        t.origin_address,
        'Hub Dispatcher',
        t.origin_contact_phone,
      ),
      destination: this.buildStopAddress(
        destinationStop,
        'Destination Terminal',
        t.destination_hub_name,
        t.destination_city,
        t.destination_address,
        'Receiving In-charge',
        t.destination_contact_phone,
      ),
      currentStopIndex: 0,
      totalStops: t.stops?.length || 2,
      startedAt: t.started_at || t.planned_start_at,
      completedAt: t.completed_at,
      createdAt: t.created_at || new Date().toISOString(),
      updatedAt: t.updated_at || new Date().toISOString(),
    };
    return adaptedTrip;
  }

  async getTripById(tripId: string): Promise<Result<Trip>> {
    try {
      const [t, dash] = await Promise.all([
        mobileApi.get<any>(`/api/v1/trips/${tripId}`),
        mobileApi.get<any>('/api/v1/driver/dashboard'),
      ]);
      if (!t)
        return createError<Trip>(
          'ERR_TRIP_NOT_FOUND',
          'Trip not found.',
          false,
        );
      const pendingAssignment = Array.isArray(t.assignments)
        ? t.assignments.find(
            (item: any) =>
              item.driver_id === dash?.driver?.id &&
              item.status === 'PENDING_ACK',
          )
        : undefined;
      if (pendingAssignment) {
        const acknowledged = await this.acknowledgeAssignment(
          pendingAssignment.id,
        );
        if (!acknowledged.success) {
          return createError<Trip>(
            acknowledged.error.code,
            acknowledged.error.message,
            false,
          );
        }
        pendingAssignment.status = 'ACKNOWLEDGED';
      }
      return createSuccess(await this.hydrateTrip(t, dash));
    } catch (err: any) {
      return createError<Trip>(
        err.code || 'ERR_TRIP_NOT_FOUND',
        err.message || 'Trip not found.',
        false,
      );
    }
  }

  async getTripHistory(): Promise<Result<Trip[]>> {
    try {
      const [res, dash] = await Promise.all([
        mobileApi.get<any[]>('/api/v1/driver/trips'),
        mobileApi.get<any>('/api/v1/driver/dashboard'),
      ]);
      if (!Array.isArray(res)) {
        return createError<Trip[]>(
          'ERR_TRIP_HISTORY',
          'Driver trip history was unavailable.',
          false,
        );
      }
      const trips: Trip[] = [];
      for (let offset = 0; offset < res.length; offset += 5) {
        const batch = await Promise.all(
          res.slice(offset, offset + 5).map(async (row) => {
            const detail = await mobileApi.get<any>(`/api/v1/trips/${row.id}`);
            if (!detail) throw new Error(`Trip ${row.id} was not found.`);
            return this.hydrateTrip(detail, dash);
          }),
        );
        trips.push(...batch);
      }
      return createSuccess(trips);
    } catch (err: any) {
      return createError<Trip[]>(
        err.code || 'ERR_TRIP_HISTORY',
        err.message || 'Failed to fetch driver trip history.',
        false,
      );
    }
  }

  async getTripEvents(tripId: string): Promise<Result<TripEvent[]>> {
    try {
      const t = await mobileApi.get<any>(`/api/v1/trips/${tripId}`);
      if (!Array.isArray(t?.events))
        return createError<TripEvent[]>(
          'ERR_TRIP_EVENTS',
          'Trip event history is unavailable.',
          true,
        );
      const rawEvents = t.events;
      const mapped: TripEvent[] = rawEvents.map((e: any) => ({
        id: e.id || `ev-${Date.now()}`,
        tripId,
        actorUserId: e.actor_user_id || 'system',
        kind: 'milestone_reached',
        fromStatus: 'assigned',
        toStatus: 'at_pickup',
        details: e.details,
        syncStatus: 'confirmed',
        createdAt: e.created_at || new Date().toISOString(),
      }));
      return createSuccess(mapped);
    } catch (err: any) {
      return createError<TripEvent[]>(
        err.code || 'ERR_TRIP_EVENTS',
        err.message || 'Could not load trip events.',
        true,
      );
    }
  }

  async getTripChecklist(
    tripId: string,
    stage?: 'pickup' | 'delivery',
    consignmentId?: string,
  ): Promise<Result<TripChecklist | null>> {
    const checklistStage = stage || 'pickup';
    const storageKey = `prayaan_trip_checklist_${tripId}_${checklistStage}${consignmentId ? `_${consignmentId}` : ''}`;
    try {
      const saved = await AsyncStorage.getItem(storageKey);
      if (saved) return createSuccess(JSON.parse(saved) as TripChecklist);
    } catch (err: any) {
      return createError<TripChecklist | null>(
        'ERR_CHECKLIST_READ',
        err.message || 'Could not load checklist.',
        false,
      );
    }

    const now = new Date().toISOString();
    const template =
      checklistStage === 'delivery'
        ? DEFAULT_DELIVERY_CHECKLIST_ITEMS
        : DEFAULT_PRELOAD_CHECKLIST_ITEMS;
    const checklist: TripChecklist = {
      checklistId: `chk-${tripId}-${checklistStage}${consignmentId ? `-${consignmentId}` : ''}`,
      consignmentId,
      tripId,
      driverId: '',
      stage: checklistStage,
      status: 'draft',
      items: template.map((item): ChecklistItem => ({
        ...item,
        isCompleted: false,
      })),
      completedItemCount: 0,
      totalItemCount: template.length,
      createdAt: now,
      updatedAt: now,
    };
    try {
      await AsyncStorage.setItem(storageKey, JSON.stringify(checklist));
    } catch (err: any) {
      return createError<TripChecklist | null>(
        'ERR_CHECKLIST_WRITE',
        err.message || 'Could not save checklist.',
        false,
      );
    }
    return createSuccess(checklist);
  }

  async saveTripChecklist(
    checklist: TripChecklist,
  ): Promise<Result<TripChecklist>> {
    const completedCount = checklist.items.filter(
      (item) => item.isCompleted,
    ).length;
    const allRequiredCompleted = checklist.items
      .filter((item) => item.isRequired)
      .every((item) => item.isCompleted);
    const saved: TripChecklist = {
      ...checklist,
      completedItemCount: completedCount,
      totalItemCount: checklist.items.length,
      status: allRequiredCompleted ? checklist.status : 'draft',
      updatedAt: new Date().toISOString(),
    };
    try {
      await AsyncStorage.setItem(
        `prayaan_trip_checklist_${checklist.tripId}_${checklist.stage}${checklist.consignmentId ? `_${checklist.consignmentId}` : ''}`,
        JSON.stringify(saved),
      );
      return createSuccess(saved);
    } catch (err: any) {
      return createError<TripChecklist>(
        'ERR_CHECKLIST_WRITE',
        err.message || 'Could not save checklist.',
        false,
      );
    }
  }

  async updateTripStatus(
    tripId: string,
    targetStatus: TripStatus,
    options?: {
      consignmentId?: string;
      note?: string;
      details?: Record<string, any>;
      location?: LocationPoint;
    },
  ): Promise<Result<{ trip: Trip; event: TripEvent }>> {
    try {
      const idempotencyKey = generateIdempotencyKey('stat');

      if (targetStatus === 'loading') {
        const readiness = await getPickupReadiness(tripId);
        const loadingCargo = options?.consignmentId
          ? readiness.consignments.filter(
              (c) => c.consignmentId === options.consignmentId,
            )
          : readiness.consignments;
        if (
          !loadingCargo.length ||
          !loadingCargo.every((c) => c.canLoad === true)
        )
          return createError(
            'PICKUP_NOT_AUTHORIZED',
            'Inspection saved. Seller handover and pickup readiness must be confirmed before loading.',
            true,
          );
      }
      if (targetStatus === 'in_transit') {
        // Driver must be on_duty before trip start
        try {
          await mobileApi.put('/api/v1/driver/duty-status', {
            dutyStatus: 'on_duty',
          });
        } catch {
          // Ignore if already on_duty
        }

        const driverId = await AsyncStorage.getItem(ACTIVE_DRIVER_KEY);
        if (driverId) {
          const sync = new SqliteSyncRepository();
          const queued = await sync.queueOperation({
            idempotencyKey,
            actionType: 'milestone',
            title: 'Start trip',
            description:
              'Trip start saved on this device; awaiting server confirmation.',
            maxRetries: 8,
            payload: {
              driverId,
              tripId,
              kind: 'trip_start' as const,
              body: {},
            },
          });
          if (!queued.success)
            return createError('SYNC_STORAGE_ERROR', queued.error.message);
          const replay = await sync.retryOperation(queued.data.operationId);
          if (!replay.success)
            return createError('SYNC_REPLAY_ERROR', replay.error.message);
          if (replay.data.status === 'conflict') {
            return createError(
              'TRIP_START_REJECTED',
              replay.data.errorMessage ||
                replay.data.conflictReason ||
                'Server rejected trip start.',
            );
          }
          if (replay.data.status !== 'confirmed') {
            return createError(
              'QUEUED_OFFLINE',
              'Trip start was saved on this device. It is not active until the server confirms it.',
              true,
            );
          }
        } else {
          await mobileApi.post(
            `/api/v1/driver/trips/${tripId}/start`,
            {},
            { idempotencyKey },
          );
        }
      }

      if (targetStatus === 'at_pickup') {
        await AsyncStorage.removeItem(`prayaan_trip_status_${tripId}`);
      }

      const tripRes = await this.getTripById(tripId);
      if (!tripRes.success || !tripRes.data) {
        return createError(
          'ERR_TRIP_REFRESH',
          'Could not confirm trip state after update.',
          true,
        );
      }

      if (
        tripRes.data.hasPooledRoute &&
        ['at_delivery', 'unloading'].includes(targetStatus)
      ) {
        return createError(
          'POOLED_STOP_REQUIRED',
          'Use Current Pooled Stops to record delivery for the next order. The shared trip remains in transit.',
          true,
        );
      }

      const serverStatus = tripRes.data.status;
      // An extra pickup authorizes this cargo; the existing trip stays in transit.
      const scopedPooledLoading =
        targetStatus === 'loading' &&
        !!options?.consignmentId &&
        tripRes.data.hasPooledRoute === true &&
        serverStatus === 'in_transit';
      const serverConfirmed =
        scopedPooledLoading ||
        (targetStatus === 'at_pickup' && serverStatus === 'at_pickup') ||
        (targetStatus === 'in_transit' && serverStatus === 'in_transit') ||
        (targetStatus === 'delivered' && serverStatus === 'delivered');
      if (
        ['at_pickup', 'in_transit', 'delivered'].includes(targetStatus) &&
        !serverConfirmed
      ) {
        return createError(
          'ERR_STATUS_UNCONFIRMED',
          'The server has not confirmed this trip transition.',
          true,
        );
      }

      if (!serverConfirmed) {
        await AsyncStorage.setItem(
          `prayaan_trip_status_${tripId}`,
          targetStatus,
        );
      }
      const trip: Trip = serverConfirmed
        ? tripRes.data
        : { ...tripRes.data, status: targetStatus, localStatusPending: true };

      const event: TripEvent = {
        id: `ev-${Date.now()}`,
        tripId,
        actorUserId: trip.driverId,
        kind: scopedPooledLoading ? 'milestone_reached' : 'status_transition',
        fromStatus: tripRes.data.status,
        toStatus: scopedPooledLoading ? serverStatus : targetStatus,
        details: {
          note: options?.note,
          consignmentId: options?.consignmentId,
          ...options?.details,
        },
        syncStatus: serverConfirmed ? 'confirmed' : 'pending',
        createdAt: new Date().toISOString(),
      };

      return createSuccess({ trip, event });
    } catch (err: any) {
      return createError<{ trip: Trip; event: TripEvent }>(
        err.code || 'ERR_STATUS_CHANGE',
        documentBlockerMessage(
          err.code,
          err.message || 'Failed to update trip status on server.',
        ),
        false,
      );
    }
  }

  async recordMilestone(
    tripId: string,
    type: MilestoneType,
    location?: LocationPoint,
    note?: string,
  ): Promise<Result<TripMilestone>> {
    if (type === 'pickup_arrival') {
      try {
        return createSuccess(await recordPickupArrival(tripId));
      } catch (error) {
        return createError(
          'ARRIVAL_FAILED',
          error instanceof Error ? error.message : 'Arrival failed',
          true,
        );
      }
    }
    const milestone: TripMilestone = {
      milestoneId: `ms-${Date.now()}`,
      tripId,
      type,
      capturedAt: new Date().toISOString(),
      syncStatus: 'pending',
      locationSnapshot: location,
      note,
    };
    return createSuccess(milestone);
  }

  async recordLocation(point: LocationPoint): Promise<Result<void>> {
    try {
      const clientEventId = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(
        /[xy]/g,
        (char) => {
          const value = Math.floor(Math.random() * 16);
          return (char === 'x' ? value : (value & 0x3) | 0x8).toString(16);
        },
      );
      const body = {
        events: [
          {
            clientEventId,
            latitude: point.latitude,
            longitude: point.longitude,
            accuracyM: point.accuracyMeters,
            capturedAt: point.capturedAt,
          },
        ],
      };

      const driverId = await AsyncStorage.getItem(ACTIVE_DRIVER_KEY);
      if (driverId) {
        const sync = new SqliteSyncRepository();
        const queued = await sync.queueOperation({
          idempotencyKey: clientEventId,
          actionType: 'location_telematics',
          title: 'Location update',
          description:
            'GPS ping saved on this device; awaiting server confirmation.',
          maxRetries: 8,
          payload: {
            driverId,
            tripId: point.tripId,
            kind: 'location_ping' as const,
            body,
          },
        });
        if (!queued.success) {
          return createError('SYNC_STORAGE_ERROR', queued.error.message, true);
        }
        const replay = await sync.retryOperation(queued.data.operationId);
        if (!replay.success) {
          return createError('SYNC_REPLAY_ERROR', replay.error.message, true);
        }
        if (replay.data.status === 'conflict') {
          return createError(
            'LOCATION_REJECTED',
            replay.data.errorMessage ||
              replay.data.conflictReason ||
              'Server rejected location update.',
            false,
          );
        }
        if (replay.data.status !== 'confirmed') {
          return createError(
            'QUEUED_OFFLINE',
            'Location update saved on this device and will replay when reconnected.',
            true,
          );
        }
        return createSuccess(undefined);
      }

      const confirmation = await mobileApi.post<{ acceptedCount?: number }>(
        `/api/v1/driver/trips/${point.tripId}/location/batch`,
        body,
        { idempotencyKey: clientEventId },
      );
      if (confirmation?.acceptedCount !== body.events.length) {
        return createError(
          'LOCATION_CONFIRMATION_UNAVAILABLE',
          'GPS update not confirmed. Refresh the stored position before retrying.',
          true,
        );
      }
      return createSuccess(undefined);
    } catch (err: any) {
      return createError<void>(
        err.code || 'ERR_LOCATION_UPLOAD',
        err.message || 'Location could not be uploaded.',
        true,
      );
    }
  }
}
