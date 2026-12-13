import { requiresMutationReconciliation } from '@vt/api-contract/mutation-outcome';
import {
  correctedGateStops,
  correctedGateLegs,
} from '@/features/locations/corrected-trip-plan';
import { httpClient, generateIdempotencyKey } from '../client/httpClient';
import {
  DriverAssignment,
  MilestoneKind,
  ReassignmentRecord,
  LoadEvent,
  TripIncident,
} from '@/models';
import {
  mapAssignmentFromDb,
  mapAssignmentToDb,
  mapLoadEventFromDb,
  mapIncidentFromDb,
} from '../mappers/assignment.mapper';
import { EntityNotFoundError, ValidationError } from '@/repositories/errors';
import { apiOwnerRepository } from './apiOwner.repository';
import { isValidUuid } from './apiOwner.repository';
import { ApiError } from '../client/apiError';

export interface CreateTripPayload {
  capacityHoldId?: string;
  requestId: string;
  plannedStartAt: string;
  plannedEndAt: string;
}

export interface RouteStopPayload {
  splitDropId?: string;
  kind: 'PICKUP' | 'DROP' | 'WAYPOINT';
  address: Record<string, any> | string;
}

export interface RouteLegPayload {
  /** Legacy caller fields are ignored; the server supplies road distance and freight. */
  distanceM?: number;
  tollsMinor?: number;
  consignmentIds: string[];
}

export interface PlanRoadRoutePayload {
  operatorReviewConfirmed?: boolean;
  vehicleId: string;
  stops?: RouteStopPayload[];
  legs?: RouteLegPayload[];
  operatorReviewNote?: string;
}

export interface AssignDriverAndVehiclePayload {
  driverId: string;
  vehicleId: string;
}

export type DispatchRecovery = import('@vt/api-contract').FleetDispatchState;

export interface FullDispatchPayload {
  capacityHoldId?: string;
  operatorReviewConfirmed?: boolean;
  resumeTripId?: string;
  expectedTripVersion?: number;
  transportRequestId: string;
  vehicleId: string;
  driverId: string;
  plannedStartAt?: string;
  plannedEndAt?: string;
  poolingRequestIds?: string[];
  stops?: RouteStopPayload[];
  legs?: RouteLegPayload[];
  operatorReviewNote?: string;
}

export class ApiAssignmentRepository {
  async resolveDispatch(requestId: string): Promise<DispatchRecovery> {
    const businessId = apiOwnerRepository.getActiveBusinessId();
    if (!businessId)
      throw new ValidationError(
        'Trip',
        'Select a Fleet business before resolving dispatch.',
      );
    const data = await httpClient.get<DispatchRecovery>(
      `/api/v1/transport-requests/${encodeURIComponent(requestId)}/dispatch-state`,
      { params: { businessId } },
    );
    if (apiOwnerRepository.getActiveBusinessId() !== businessId)
      throw new ValidationError(
        'Trip',
        'Fleet business changed while resolving dispatch.',
      );
    if (
      !data ||
      data.requestId !== requestId ||
      data.businessId !== businessId ||
      !['NEW', 'RESUME', 'ASSIGNED', 'CLOSED', 'BLOCKED'].includes(data.mode) ||
      (data.mode === 'NEW' && data.trip !== null) ||
      (data.mode !== 'NEW' && data.mode !== 'BLOCKED' && !data.trip) ||
      (data.trip &&
        (!data.trip.id ||
          !Number.isSafeInteger(data.trip.version) ||
          data.trip.version < 1 ||
          !Number.isFinite(Date.parse(data.trip.plannedStartAt)) ||
          !Number.isFinite(Date.parse(data.trip.plannedEndAt)) ||
          Date.parse(data.trip.plannedEndAt) <=
            Date.parse(data.trip.plannedStartAt) ||
          !Array.isArray(data.trip.requestIds)))
    )
      throw new ValidationError(
        'Trip',
        'Dispatch state could not be verified. Refresh before continuing.',
      );
    return data;
  }

  async updateUnfinishedSchedule(
    tripId: string,
    input: {
      expectedTripVersion: number;
      plannedStartAt: string;
      plannedEndAt: string;
      reason: string;
    },
  ) {
    const businessId = apiOwnerRepository.getActiveBusinessId();
    if (!businessId)
      throw new ValidationError('Trip', 'Select a Fleet business.');
    return httpClient.post(
      `/api/v1/trips/${encodeURIComponent(tripId)}/unfinished-schedule`,
      { ...input, businessId },
      { idempotencyKey: generateIdempotencyKey('trip_schedule') },
    );
  }

  // Track consignments added to avoid duplicates per trip instance
  private addedConsignmentsByTrip = new Map<string, Set<string>>();

  /**
   * Retrieves all driver assignments for active business.
   * Uses the business-scoped assignment endpoint, which includes driver and vehicle details.
   */
  async getAll(): Promise<DriverAssignment[]> {
    const businessId = apiOwnerRepository.getActiveBusinessId();
    if (!businessId)
      throw new ValidationError(
        'DriverAssignment',
        'Active fleet business is required.',
      );
    const list = await httpClient.get<any[]>('/api/v1/assignments', {
      params: { businessId },
    });
    if (!Array.isArray(list))
      throw new Error('Invalid assignment list response.');
    return list.map(mapAssignmentFromDb);
  }

  async getById(id: string): Promise<DriverAssignment | null> {
    if (isValidUuid(id)) {
      const businessId = apiOwnerRepository.getActiveBusinessId();
      if (!businessId)
        throw new ValidationError(
          'DriverAssignment',
          'Active fleet business is required.',
        );
      try {
        const row = await httpClient.get<any>(
          `/api/v1/assignments/${encodeURIComponent(id)}`,
          {
            params: { businessId },
          },
        );
        if (row?.id !== id)
          throw new Error('Invalid assignment detail response.');

        const tripId = row.trip_id || row.tripId;
        if (
          tripId &&
          isValidUuid(tripId) &&
          !Array.isArray(row.milestones) &&
          !Array.isArray(row.events)
        ) {
          try {
            const tripDetail = await httpClient.get<any>(
              `/api/v1/trips/${encodeURIComponent(tripId)}`,
            );
            if (Array.isArray(tripDetail?.events)) {
              return mapAssignmentFromDb({ ...row, events: tripDetail.events });
            }
          } catch {
            // Keep assignment detail readable if trip events cannot be loaded separately.
          }
        }
        return mapAssignmentFromDb(row);
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
      }
    }
    const all = await this.getAll();
    return (
      all.find((a) => a.id === id || a.publicRef === id || a.tripId === id) ||
      null
    );
  }

  async getByIdOrFail(id: string): Promise<DriverAssignment> {
    const item = await this.getById(id);
    if (!item) {
      throw new EntityNotFoundError('DriverAssignment', id);
    }
    return item;
  }

  async query(
    filter: (item: DriverAssignment) => boolean,
  ): Promise<DriverAssignment[]> {
    const all = await this.getAll();
    return all.filter(filter);
  }

  async create(
    data: Partial<DriverAssignment> & {
      plannedStartAt?: string;
      plannedEndAt?: string;
      resumeTripId?: string;
      expectedTripVersion?: number;
      capacityHoldId?: string;
      poolingRequestIds?: string[];
      operatorReviewNote?: string;
      operatorReviewConfirmed?: boolean;
      stops?: RouteStopPayload[];
      legs?: RouteLegPayload[];
    },
  ): Promise<DriverAssignment> {
    if (data.transportRequestId && data.vehicleId && data.driverId) {
      return this.assignVehicleAndDriver({
        transportRequestId: data.transportRequestId,
        capacityHoldId: data.capacityHoldId,
        vehicleId: data.vehicleId,
        driverId: data.driverId,
        plannedStartAt: data.plannedStartAt,
        plannedEndAt: data.plannedEndAt,
        resumeTripId: data.resumeTripId,
        expectedTripVersion: data.expectedTripVersion,
        poolingRequestIds: data.poolingRequestIds,
        operatorReviewNote: data.operatorReviewNote,
        operatorReviewConfirmed: data.operatorReviewConfirmed,
        stops: data.stops,
        legs: data.legs,
      });
    }

    const payload = mapAssignmentToDb(data);
    const created = await httpClient.post<any>('/api/v1/assignments', payload, {
      idempotencyKey: generateIdempotencyKey('asg'),
    });
    return mapAssignmentFromDb(created);
  }

  async update(
    id: string,
    data: Partial<DriverAssignment>,
  ): Promise<DriverAssignment> {
    const payload = mapAssignmentToDb(data);
    const updated = await httpClient.patch<any>(
      `/api/v1/assignments/${encodeURIComponent(id)}`,
      payload,
    );
    return mapAssignmentFromDb(updated);
  }

  async delete(id: string): Promise<boolean> {
    await httpClient.delete(`/api/v1/assignments/${encodeURIComponent(id)}`);
    return true;
  }

  /**
   * Conflict checking: checks if vehicle is currently on an active assignment.
   */
  async isVehicleConflicted(
    vehicleIdOrReg: string,
    excludeAssignmentId?: string,
  ): Promise<{
    conflicted: boolean;
    conflictReason?: string;
    conflictingAssignment?: DriverAssignment;
  }> {
    const items = await this.getAll();
    const cleanId = (vehicleIdOrReg || '').trim().toUpperCase();

    const active = items.find((a) => {
      if (excludeAssignmentId && a.id === excludeAssignmentId) return false;
      const matchesVehicle =
        (a.vehicleId && a.vehicleId.toUpperCase() === cleanId) ||
        (a.vehicleRegistration &&
          a.vehicleRegistration.toUpperCase() === cleanId);

      const isActiveStatus =
        a.status === 'AWAITING_ACK' ||
        a.status === 'ACK_OVERDUE' ||
        a.status === 'ACKNOWLEDGED' ||
        a.status === 'IN_PROGRESS' ||
        a.status === 'DISCREPANCY';
      return matchesVehicle && isActiveStatus;
    });

    if (active) {
      const ref = active.transportRequestRef || active.publicRef;
      return {
        conflicted: true,
        conflictReason: `Schedule conflict: Active assignment ${ref} (${active.vehicleRegistration})`,
        conflictingAssignment: active,
      };
    }

    return { conflicted: false };
  }

  /**
   * Conflict checking: checks if driver is currently on an active assignment.
   */
  async isDriverConflicted(
    driverId: string,
    excludeAssignmentId?: string,
  ): Promise<{
    conflicted: boolean;
    conflictReason?: string;
    conflictingAssignment?: DriverAssignment;
  }> {
    const items = await this.getAll();

    const active = items.find((a) => {
      if (excludeAssignmentId && a.id === excludeAssignmentId) return false;
      const matchesDriver = a.driverId === driverId;

      const isActiveStatus =
        a.status === 'AWAITING_ACK' ||
        a.status === 'ACK_OVERDUE' ||
        a.status === 'ACKNOWLEDGED' ||
        a.status === 'IN_PROGRESS' ||
        a.status === 'DISCREPANCY';
      return matchesDriver && isActiveStatus;
    });

    if (active) {
      const ref = active.transportRequestRef || active.publicRef;
      return {
        conflicted: true,
        conflictReason: `Active assignment ${ref} (${active.driverName})`,
        conflictingAssignment: active,
      };
    }

    return { conflicted: false };
  }

  // â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  // Trip Dispatch API Endpoints
  // â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  /**
   * 1. Create Planned Trip
   * POST /api/v1/trips
   * Exact Body: { requestId, plannedStartAt, plannedEndAt }
   */
  async createTrip(params: CreateTripPayload): Promise<any> {
    if (!params.requestId) {
      throw new ValidationError(
        'Trip',
        'Transport request ID (requestId) is required to create a trip.',
        {
          requestId: 'Required field',
        },
      );
    }
    if (!params.plannedStartAt) {
      throw new ValidationError(
        'Trip',
        'Planned start time (plannedStartAt) is required.',
        {
          plannedStartAt: 'Required field',
        },
      );
    }
    if (!params.plannedEndAt) {
      throw new ValidationError(
        'Trip',
        'Planned end time (plannedEndAt) is required.',
        {
          plannedEndAt: 'Required field',
        },
      );
    }

    const fleetBusinessId = apiOwnerRepository.getActiveBusinessId();
    if (!fleetBusinessId)
      throw new ValidationError(
        'Trip',
        'Select a Fleet business before scheduling a trip.',
      );
    const payload = {
      requestId: params.requestId,
      ...(params.capacityHoldId
        ? { capacityHoldId: params.capacityHoldId }
        : {}),
      fleetBusinessId,
      plannedStartAt: params.plannedStartAt,
      plannedEndAt: params.plannedEndAt,
    };

    return await httpClient.post<any>('/api/v1/trips', payload, {
      idempotencyKey: generateIdempotencyKey('trip'),
    });
  }

  /**
   * 2. Add Consignment to Trip (Optional Pooling)
   * POST /api/v1/trips/:tripId/consignments
   * Exact Body: { requestId }
   */
  async addConsignment(tripId: string, requestId: string): Promise<any> {
    if (!tripId) {
      throw new ValidationError(
        'Trip',
        'Trip ID is required to add consignment.',
      );
    }
    if (!requestId) {
      throw new ValidationError(
        'Trip',
        'Request ID is required to add consignment.',
      );
    }

    // Duplicate consignment prevention
    const existingSet =
      this.addedConsignmentsByTrip.get(tripId) || new Set<string>();
    if (existingSet.has(requestId)) {
      throw new ValidationError(
        'Trip',
        `Consignment for request ${requestId} has already been added to trip ${tripId}.`,
      );
    }

    const res = await httpClient.post<any>(
      `/api/v1/trips/${encodeURIComponent(tripId)}/consignments`,
      { requestId },
      {
        idempotencyKey: generateIdempotencyKey('cns'),
      },
    );

    existingSet.add(requestId);
    this.addedConsignmentsByTrip.set(tripId, existingSet);

    return res;
  }

  /**
   * 3. Route & Leg Planning
   * POST /api/v1/trips/:tripId/route/road
   * Booked gates, server road distance, fixed accepted freight and operator review.
   */
  async planRoadRoute(
    tripId: string,
    params: PlanRoadRoutePayload,
  ): Promise<any> {
    if (!tripId) {
      throw new ValidationError(
        'Trip',
        'Trip ID is required to generate route.',
      );
    }
    if (!params.vehicleId) {
      throw new ValidationError(
        'Trip',
        'Vehicle ID is required for route planning.',
        {
          vehicleId: 'Required field',
        },
      );
    }

    const businessId = apiOwnerRepository.getActiveBusinessId();
    if (!businessId)
      throw new ValidationError(
        'Route',
        'Active fleet business is required for road planning.',
      );

    if (params.operatorReviewConfirmed !== true)
      throw new ValidationError(
        'Route',
        'Confirm physical fit and road access before planning the route.',
      );
    const note = params.operatorReviewNote?.trim();
    if (note && note.length > 1000)
      throw new ValidationError(
        'Route',
        'Use at most 1000 characters for the optional review note.',
      );
    const detail = await httpClient.get<any>(
      `/api/v1/trips/${encodeURIComponent(tripId)}`,
    );
    const cargo = detail?.consignments;
    if (!Array.isArray(cargo) || !cargo.length)
      throw new ValidationError(
        'Route',
        'Confirm booked pickup and delivery gates before route planning.',
      );
    const hasSplit = cargo.some((c: any) => c.split_plan);
    const expanded = hasSplit ? correctedGateStops(cargo) : null;
    const stops =
      params.stops ||
      (expanded?.map(({ kind, address, splitDropId }) => ({
        kind,
        address,
        ...(splitDropId ? { splitDropId } : {}),
      })) ??
        (cargo.length === 1
          ? [
              { kind: 'PICKUP', address: cargo[0].origin },
              { kind: 'DROP', address: cargo[0].destination },
            ]
          : null));
    if (!stops)
      throw new ValidationError(
        'Route',
        'Confirm every stop in the multi-load route.',
      );
    const legs =
      params.stops && params.legs
        ? params.legs.map((l) => ({ consignmentIds: l.consignmentIds }))
        : expanded
          ? correctedGateLegs(cargo, expanded)
          : params.legs?.map((l) => ({ consignmentIds: l.consignmentIds })) || [
              { consignmentIds: cargo.map((c: any) => c.id) },
            ];
    return httpClient.post<any>(
      `/api/v1/trips/${encodeURIComponent(tripId)}/route/road`,
      {
        vehicleId: params.vehicleId,
        expectedTripVersion: detail.version,
        stops,
        legs,
        operatorReviewConfirmed: true,
        ...(note ? { operatorReviewNote: note } : {}),
        cargoFitReview: {
          confirmed: true,
          ...(note ? { note } : {}),
        },
      },
      { idempotencyKey: generateIdempotencyKey('road_route') },
    );
  }

  /**
   * 4. Driver and Vehicle Assignment
   * POST /api/v1/trips/:tripId/assign
   * Exact Body: { driverId, vehicleId }
   */
  async assignDriverAndVehicle(
    tripId: string,
    params: AssignDriverAndVehiclePayload,
  ): Promise<DriverAssignment> {
    if (!tripId) {
      throw new ValidationError(
        'Trip',
        'Trip ID is required to assign driver and vehicle.',
      );
    }
    if (!params.driverId) {
      throw new ValidationError(
        'Trip',
        'Driver ID is required for assignment.',
        {
          driverId: 'Required field',
        },
      );
    }
    if (!params.vehicleId) {
      throw new ValidationError(
        'Trip',
        'Vehicle ID is required for assignment.',
        {
          vehicleId: 'Required field',
        },
      );
    }

    const payload = {
      driverId: params.driverId,
      vehicleId: params.vehicleId,
    };

    const res = await httpClient.post<any>(
      `/api/v1/trips/${encodeURIComponent(tripId)}/assign`,
      payload,
      {
        idempotencyKey: generateIdempotencyKey('asg'),
      },
    );

    return mapAssignmentFromDb(res);
  }

  /**
   * Executes a recoverable sequence of individually transactional API writes:
   * 1. Create Trip -> 2. Consolidate Pooling -> 3. Generate Route -> 4. Assign Driver & Vehicle
   */
  async assignVehicleAndDriver(
    params: FullDispatchPayload,
  ): Promise<DriverAssignment> {
    const dispatchBusinessId = apiOwnerRepository.getActiveBusinessId();
    if (params.operatorReviewConfirmed !== true)
      throw new ValidationError(
        'Trip',
        'Confirm physical fit and road access before dispatch.',
      );
    if ((params.operatorReviewNote?.trim().length ?? 0) > 1000)
      throw new ValidationError(
        'Trip',
        'Use at most 1000 characters for the optional review note.',
      );
    if (!dispatchBusinessId)
      throw new ValidationError(
        'Trip',
        'Select a Fleet business before dispatch.',
      );
    const assertSelectedBusiness = () => {
      if (apiOwnerRepository.getActiveBusinessId() !== dispatchBusinessId)
        throw new ValidationError(
          'Trip',
          'The selected Fleet business changed. Return to the current workspace before resuming dispatch.',
        );
    };
    const now = new Date();
    const plannedStartAt = params.plannedStartAt || now.toISOString();
    const plannedEndAt =
      params.plannedEndAt ||
      new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();

    // Resolve the selected request directly, before attempting any creation.
    let resolution = await this.resolveDispatch(params.transportRequestId);
    assertSelectedBusiness();
    if (
      params.resumeTripId &&
      (resolution.trip?.id !== params.resumeTripId ||
        resolution.trip.version !== params.expectedTripVersion)
    )
      throw new ValidationError(
        'Trip',
        'The unfinished trip changed. Refresh its saved schedule and route before retrying.',
      );
    let trip: any;
    if (resolution.mode === 'NEW') {
      try {
        trip = await this.createTrip({
          requestId: params.transportRequestId,
          capacityHoldId: params.capacityHoldId,
          plannedStartAt,
          plannedEndAt,
        });
      } catch (error) {
        // A competing dispatcher or a lost successful response may have created it.
        if (
          !(error instanceof ApiError) ||
          (!['REQUEST_CLOSED'].includes(error.backendCode || '') &&
            !error.isNetworkError &&
            !requiresMutationReconciliation(error))
        )
          throw error;
        resolution = await this.resolveDispatch(params.transportRequestId);
        assertSelectedBusiness();
        if (resolution.mode !== 'RESUME') throw error;
        trip = resolution.trip;
      }
    } else if (resolution.mode === 'RESUME') trip = resolution.trip;
    else
      throw new ValidationError(
        'Trip',
        resolution.reason ||
          'This trip cannot restart dispatch. Open its current assignment.',
      );

    const tripId = trip?.id || trip?.tripId;
    if (!tripId) {
      throw new Error(
        'Trip creation failed: Backend did not return a valid trip ID.',
      );
    }

    // Reconcile from server cargo, not this browser's memory or transport-request IDs.
    const readTrip = () => {
      assertSelectedBusiness();
      return httpClient.get<any>(`/api/v1/trips/${encodeURIComponent(tripId)}`);
    };
    let current = await readTrip();
    const businessId = dispatchBusinessId;
    if (current?.status !== 'PLANNED')
      throw new ValidationError(
        'Trip',
        'Trip has advanced. Refresh and open its recorded assignment.',
      );
    if (params.resumeTripId && current.version !== params.expectedTripVersion)
      throw new ValidationError(
        'Trip',
        'Trip changed. Refresh before resuming dispatch.',
      );
    if (
      current &&
      ['CANCELLED', 'COMPLETED', 'DELIVERED'].includes(current.status)
    )
      throw new ValidationError(
        'Trip',
        'A cancelled or completed trip cannot resume dispatch.',
      );
    if (
      current?.id !== tripId ||
      current.owner_business_id !== businessId ||
      !Array.isArray(current.consignments) ||
      !current.consignments.length
    )
      throw new ValidationError(
        'Trip',
        'Trip cargo could not be loaded for the selected Fleet business. Refresh before retrying.',
      );
    for (const [requested, saved] of [
      [params.plannedStartAt, current.planned_start_at],
      [params.plannedEndAt, current.planned_end_at],
    ])
      if (requested && (!saved || Date.parse(requested) !== Date.parse(saved)))
        throw new ValidationError(
          'Trip',
          'The existing trip has a different departure/delivery window. Review its audit and update the plan explicitly before retrying.',
        );
    const selectedRequestIds = [
      ...new Set([
        params.transportRequestId,
        ...(params.poolingRequestIds || []),
      ]),
    ];
    const selectedCargoIds: string[] = [];
    for (const requestId of selectedRequestIds) {
      const request = await httpClient.get<any>(
        `/api/v1/transport-requests/${encodeURIComponent(requestId)}`,
      );
      const cargoId = request?.consignment_id || request?.consignmentId;
      if (!cargoId || selectedCargoIds.includes(cargoId))
        throw new ValidationError(
          'Trip',
          'Every selected request must identify one distinct real consignment.',
        );
      selectedCargoIds.push(cargoId);
    }
    if (current.consignments.some((c: any) => !selectedCargoIds.includes(c.id)))
      throw new ValidationError(
        'Trip',
        'The recovered trip contains cargo outside this dispatch selection. Review its trip audit.',
      );
    if (!current.consignments.some((c: any) => c.id === selectedCargoIds[0]))
      throw new ValidationError(
        'Trip',
        'The recovered trip does not contain this request consignment.',
      );
    for (let index = 1; index < selectedRequestIds.length; index++) {
      if (
        current.consignments.some((c: any) => c.id === selectedCargoIds[index])
      )
        continue;
      if (current.status !== 'PLANNED')
        throw new ValidationError(
          'Trip',
          'Only a planned trip can add the selected pooling cargo.',
        );
      try {
        // Clear local retry memory: only the server cargo read establishes attachment.
        this.addedConsignmentsByTrip.delete(tripId);
        assertSelectedBusiness();
        await this.addConsignment(tripId, selectedRequestIds[index]);
      } catch (error) {
        current = await readTrip();
        if (
          !current?.consignments?.some(
            (c: any) => c.id === selectedCargoIds[index],
          )
        )
          throw new Error(
            `Consignment pooling failed for ${selectedRequestIds[index]}: ${error instanceof Error ? error.message : 'Server error'}`,
          );
      }
      current = await readTrip();
    }
    if (
      current.consignments.length !== selectedCargoIds.length ||
      selectedCargoIds.some(
        (id) => !current.consignments.some((c: any) => c.id === id),
      )
    )
      throw new ValidationError(
        'Trip',
        'Trip cargo changed during dispatch. Refresh the exact selection before retrying.',
      );
    const genuineConsignmentIds = selectedCargoIds;
    const legs: RouteLegPayload[] = params.legs?.length
      ? params.legs.map((l) => ({ consignmentIds: [...l.consignmentIds] }))
      : [{ consignmentIds: genuineConsignmentIds }];
    if (
      legs.some((l) =>
        l.consignmentIds.some((id) => !genuineConsignmentIds.includes(id)),
      )
    )
      throw new ValidationError(
        'Route',
        'Route cargo must use the selected consignment IDs, never request IDs.',
      );
    if (
      genuineConsignmentIds.length > 1 &&
      (!params.stops?.length || legs.length !== params.stops.length - 1)
    )
      throw new ValidationError(
        'Route',
        'Confirm explicit stops and loaded legs for every pooled consignment.',
      );
    const stops: RouteStopPayload[] = params.stops || [
      { kind: 'PICKUP' as const, address: current.consignments[0].origin },
      { kind: 'DROP' as const, address: current.consignments[0].destination },
    ];
    const sameGate = (left: any, right: any) =>
      left &&
      right &&
      left.sourceLocationId &&
      left.sourceLocationId === right.sourceLocationId &&
      left.sourceLocationVersion === right.sourceLocationVersion &&
      left.latitude === right.latitude &&
      left.longitude === right.longitude;
    const routeMatches = (detail: any) => {
      const actualStops = [...(detail.stops || [])].sort(
        (a, b) => a.sequence - b.sequence,
      );
      const actualLegs = [...(detail.legs || [])].sort(
        (a, b) => a.sequence - b.sequence,
      );
      return (
        detail.planned_vehicle_id === params.vehicleId &&
        actualStops.length === stops.length &&
        actualLegs.length === legs.length &&
        actualStops.every(
          (s, i) =>
            s.kind === stops[i].kind &&
            (s.split_drop_id ?? undefined) === stops[i].splitDropId &&
            sameGate(s.address, stops[i].address),
        ) &&
        actualLegs.every(
          (l, i) =>
            l.source === 'ROAD_PROVIDER' &&
            JSON.stringify(
              (l.allocations || []).map((a: any) => a.consignmentId).sort(),
            ) === JSON.stringify([...legs[i].consignmentIds].sort()),
        )
      );
    };
    const alreadyPlanned =
      Array.isArray(current.legs) && current.legs.length > 0;
    if (alreadyPlanned && !routeMatches(current))
      throw new ValidationError(
        'Route',
        'Existing route differs from this dispatch selection. Review the trip audit and reset/replan before assignment.',
      );

    try {
      assertSelectedBusiness();
      if (!alreadyPlanned)
        await this.planRoadRoute(tripId, {
          vehicleId: params.vehicleId,
          stops,
          legs,
          operatorReviewNote: params.operatorReviewNote,
          operatorReviewConfirmed: params.operatorReviewConfirmed,
        });
    } catch (err: any) {
      // A lost response can leave a committed route. Resume only an exact confirmed plan.
      let saved: any;
      try {
        saved = await readTrip();
      } catch {
        throw new ApiError({
          message: `Route save outcome is unknown for trip ${tripId}. Refresh this trip before retrying. Driver assignment was not attempted by this operation.`,
          code: 'UNKNOWN_ERROR',
          backendCode: 'ROUTE_SAVE_UNCONFIRMED',
          requestId: err?.requestId,
          details: { tripId, routeSaved: null, assignmentAttempted: false },
        });
      }
      if (!routeMatches(saved))
        throw new ApiError({
          message: `Route planning failed: ${err instanceof ApiError ? err.message : 'The routing request did not complete'}. The requested route is not saved on trip ${tripId}. Driver assignment was not attempted by this operation. Keep your selections and retry after resolving the routing issue.`,
          status: err instanceof ApiError ? err.status : 503,
          code: err instanceof ApiError ? err.code : 'SERVER_ERROR',
          backendCode: err?.backendCode || 'ROUTE_GEOMETRY_UNAVAILABLE',
          requestId: err?.requestId,
          details: { tripId, routeSaved: false, assignmentAttempted: false },
        });
    }

    // 4. Assign Driver and Vehicle
    try {
      assertSelectedBusiness();
      const assignment = await this.assignDriverAndVehicle(tripId, {
        driverId: params.driverId,
        vehicleId: params.vehicleId,
      });
      if (params.transportRequestId && !assignment.transportRequestId) {
        assignment.transportRequestId = params.transportRequestId;
      }
      return assignment;
    } catch (err: any) {
      if (
        requiresMutationReconciliation(err) ||
        err?.isNetworkError ||
        err?.status >= 500 ||
        err?.code === 'INVALID_TRIP_STATE' ||
        err?.backendCode === 'INVALID_TRIP_STATE' ||
        err?.message?.includes('already') ||
        err?.message?.includes('Trip cannot be assigned')
      ) {
        let existingAsg: DriverAssignment | null = null;
        try {
          const state = await this.resolveDispatch(params.transportRequestId);
          assertSelectedBusiness();
          if (state.trip?.id === tripId && state.assignmentId)
            existingAsg = await this.getById(state.assignmentId);
          assertSelectedBusiness();
        } catch {
          throw new ApiError({
            message: `Driver assignment outcome is unknown for trip ${tripId}. Refresh the recorded trip before retrying.`,
            status: 503,
            code: 'SERVER_ERROR',
            backendCode: 'ASSIGNMENT_SAVE_UNCONFIRMED',
            requestId: err?.requestId,
            details: { tripId },
          });
        }
        if (
          existingAsg &&
          existingAsg.tripId === tripId &&
          existingAsg.ownerBusinessId === businessId &&
          [
            'AWAITING_ACK',
            'ACK_OVERDUE',
            'ACKNOWLEDGED',
            'IN_PROGRESS',
            'DISCREPANCY',
          ].includes(existingAsg.status)
        ) {
          if (
            existingAsg.driverId === params.driverId &&
            existingAsg.vehicleId === params.vehicleId
          )
            return existingAsg;
          throw new ValidationError(
            'Trip',
            'This trip is already assigned to a different Driver or vehicle. Open its recorded assignment and use Reassign.',
          );
        }
      }
      throw new Error(
        `Driver and vehicle assignment failed: ${err.message || 'Server error'}`,
      );
    }
  }

  // â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  // Reassignment & Lifecycle Methods
  // â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  async reassign(params: {
    tripId?: string;
    assignmentId?: string;
    currentAssignmentId?: string;
    newDriverId?: string;
    driverId?: string;
    newVehicleId?: string;
    vehicleId?: string;
    reason?: string;
    reassignedBy?: string;
  }): Promise<{
    assignment: DriverAssignment;
    reassignmentRecord: ReassignmentRecord;
  }> {
    const targetTripId = params.tripId || params.assignmentId || 'trp-0131';
    const currentAssignmentId =
      params.currentAssignmentId || params.assignmentId || 'asg-prev';
    const driverId = params.driverId || params.newDriverId || '';
    const vehicleId = params.vehicleId || params.newVehicleId || '';
    const reason =
      params.reason && params.reason.trim()
        ? params.reason.trim()
        : 'Fleet owner operational reassignment';

    const res = await httpClient.post<any>(
      `/api/v1/trips/${encodeURIComponent(targetTripId)}/reassign`,
      {
        currentAssignmentId,
        driverId,
        vehicleId,
        reason,
      },
      {
        idempotencyKey: generateIdempotencyKey('reasg'),
      },
    );

    const assignment = mapAssignmentFromDb(res.assignment || res);
    const reassignmentRecord: ReassignmentRecord = res.reassignment_record || {
      id: `reassign-${Date.now()}`,
      assignmentId: currentAssignmentId,
      previousDriverId: res.previous_driver_id || 'driver-prev',
      previousDriverName: res.previous_driver_name || 'Previous Driver',
      newDriverId: driverId,
      newDriverName: res.new_driver_name || driverId,
      reason,
      reassignedAt: new Date().toISOString(),
      reassignedBy: params.reassignedBy || 'user-001',
    };

    return { assignment, reassignmentRecord };
  }

  async cancelAssignment(assignmentId: string): Promise<void> {
    if (!assignmentId) {
      throw new ValidationError(
        'DriverAssignment',
        'Assignment ID is required to cancel assignment.',
      );
    }
    await httpClient.post(
      `/api/v1/assignments/${encodeURIComponent(assignmentId)}/cancel`,
    );
  }

  /**
   * Fetch load events for a trip (cargo weight & package count variances).
   * GET /api/v1/trips/:tripId/load-events
   */
  async getLoadEvents(tripId: string): Promise<LoadEvent[]> {
    if (!tripId) {
      throw new ValidationError(
        'Trip',
        'Trip ID is required to fetch load events.',
      );
    }
    const res = await httpClient.get<any[]>(
      `/api/v1/trips/${encodeURIComponent(tripId)}/load-events`,
    );
    return Array.isArray(res) ? res.map(mapLoadEventFromDb) : [];
  }

  /**
   * Resolve a load event with reviewed variance note.
   * POST /api/v1/trips/:tripId/load-events/:eventId/resolve
   * Exact Body: { note: string (5-1000 characters) }
   */
  async resolveLoadEvent(
    tripId: string,
    eventId: string,
    note?: string,
  ): Promise<any> {
    if (!tripId || !eventId) {
      throw new ValidationError(
        'Trip',
        'Trip ID and Event ID are required to resolve load event.',
      );
    }
    if (!note || note.trim().length === 0) {
      throw new Error(
        `Payload contract for POST /api/v1/trips/${tripId}/load-events/${eventId}/resolve is unspecified in the API Integration Guide. Please provide a resolution note.`,
      );
    }
    const cleanNote = note.trim();
    if (cleanNote.length < 5) {
      throw new ValidationError(
        'Trip',
        'Resolution note must be at least 5 characters long.',
        {
          note: 'Min 5 characters required',
        },
      );
    }
    return await httpClient.post<any>(
      `/api/v1/trips/${encodeURIComponent(tripId)}/load-events/${encodeURIComponent(eventId)}/resolve`,
      { note: cleanNote },
    );
  }

  /**
   * Fetch trip exceptions (breakdowns, delays, driver unavailability).
   * GET /api/v1/trips/:tripId/exceptions
   */
  async getTripExceptions(tripId: string): Promise<any[]> {
    if (!tripId) {
      throw new ValidationError(
        'Trip',
        'Trip ID is required to fetch exceptions.',
      );
    }
    const res = await httpClient.get<any[]>(
      `/api/v1/trips/${encodeURIComponent(tripId)}/exceptions`,
    );
    return Array.isArray(res) ? res : [];
  }

  /**
   * Resolve an open trip exception with justification note.
   * POST /api/v1/trips/:tripId/exceptions/:exceptionId/resolve
   * Body: { note: string (10-2000 chars) }
   */
  async resolveTripException(
    tripId: string,
    exceptionId: string,
    note: string,
  ): Promise<any> {
    if (!tripId || !exceptionId) {
      throw new ValidationError(
        'Trip',
        'Trip ID and Exception ID are required.',
      );
    }
    const cleanNote = (note || '').trim();
    if (cleanNote.length < 10) {
      throw new ValidationError(
        'Trip',
        'Resolution note must be at least 10 characters long.',
        {
          note: 'Note too short (min 10 characters)',
        },
      );
    }
    return await httpClient.post<any>(
      `/api/v1/trips/${encodeURIComponent(tripId)}/exceptions/${encodeURIComponent(exceptionId)}/resolve`,
      { note: cleanNote },
      { idempotencyKey: generateIdempotencyKey('rexc') },
    );
  }

  /**
   * Fetch mid-trip replacement change approvals across affected businesses.
   * GET /api/v1/trips/:tripId/change-approvals
   */
  async getTripChangeApprovals(tripId: string): Promise<any[]> {
    if (!tripId) {
      throw new ValidationError(
        'Trip',
        'Trip ID is required to fetch change approvals.',
      );
    }
    const res = await httpClient.get<any[]>(
      `/api/v1/trips/${encodeURIComponent(tripId)}/change-approvals`,
    );
    return Array.isArray(res) ? res : [];
  }

  /**
   * Fetch short-lived vehicle telematics location for active trip.
   * GET /api/v1/trips/:tripId/location
   */
  async getTripLocation(tripId: string): Promise<any> {
    if (!tripId) {
      throw new ValidationError(
        'Trip',
        'Trip ID is required to fetch location.',
      );
    }
    return await httpClient.get<any>(
      `/api/v1/trips/${encodeURIComponent(tripId)}/location`,
    );
  }

  /**
   * Update demo e-way bill assigned vehicle.
   * POST /api/v1/trips/:tripId/eway-bill/update-vehicle
   */
  async updateVehicleEwayBill(
    tripId: string,
    params: {
      demoReference: string;
      vehicleNumber: string;
      reasonCode: 'BREAKDOWN' | 'TRANSSHIPMENT';
      reasonRemark: string;
    },
  ): Promise<any> {
    if (!tripId) {
      throw new ValidationError('Trip', 'Trip ID is required.');
    }
    return await httpClient.post<any>(
      `/api/v1/trips/${encodeURIComponent(tripId)}/eway-bill/update-vehicle`,
      params,
      { idempotencyKey: generateIdempotencyKey('ewb') },
    );
  }

  /**
   * Fetch incidents associated with a trip.
   * GET /api/v1/trips/:tripId/incidents
   */
  async getTripIncidents(tripId: string): Promise<TripIncident[]> {
    if (!tripId) {
      throw new ValidationError(
        'Trip',
        'Trip ID is required to fetch incidents.',
      );
    }
    const res = await httpClient.get<any[]>(
      `/api/v1/trips/${encodeURIComponent(tripId)}/incidents`,
    );
    return Array.isArray(res) ? res.map(mapIncidentFromDb) : [];
  }

  /**
   * Fetch details for a specific incident.
   * GET /api/v1/incidents/:incidentId
   */
  async getIncidentById(incidentId: string): Promise<TripIncident> {
    if (!incidentId) {
      throw new ValidationError('Incident', 'Incident ID is required.');
    }
    const res = await httpClient.get<any>(
      `/api/v1/incidents/${encodeURIComponent(incidentId)}`,
    );
    return mapIncidentFromDb(res);
  }

  /**
   * Update and resolve an incident.
   * POST /api/v1/incidents/:incidentId/updates
   * Body: { message: string }
   */
  async updateIncident(
    incidentId: string,
    params: { status: 'RESOLVED'; resolutionNotes: string },
  ): Promise<TripIncident> {
    if (!incidentId) {
      throw new ValidationError(
        'Incident',
        'Incident ID is required to update incident.',
      );
    }
    const cleanNotes = (params.resolutionNotes || '').trim();
    if (cleanNotes.length < 2) {
      throw new ValidationError(
        'Incident',
        'Resolution notes are required to resolve an incident.',
        {
          resolutionNotes: 'Required field (min 2 characters)',
        },
      );
    }

    const payload = {
      status: 'RESOLVED' as const,
      resolutionNotes: cleanNotes,
    };

    const res = await httpClient.post<any>(
      `/api/v1/incidents/${encodeURIComponent(incidentId)}/updates`,
      payload,
    );
    return mapIncidentFromDb(res);
  }

  async acknowledge(id: string): Promise<DriverAssignment> {
    const res = await httpClient.post<any>(
      `/api/v1/assignments/${encodeURIComponent(id)}/acknowledge`,
      {},
    );
    return mapAssignmentFromDb(res);
  }

  async advanceMilestone(
    _id: string,
    _targetKind: MilestoneKind,
    _notes?: string,
  ): Promise<DriverAssignment> {
    throw new ValidationError(
      'Trip',
      'Manual milestone progression is available only in local demo mode.',
    );
  }
}

export const apiAssignmentRepository = new ApiAssignmentRepository();
