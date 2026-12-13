/**
 * Trip State Machine & Transition Foundation
 * Isolates trip transition rules, statutory KYC guards, and assignment ownership
 * strictly enforcing permitted lifecycle states before backend canonical sync.
 */
import type { Trip, TripStatus, TripEvent, LocationPoint } from '@/src/models/trip';
import type { Shipment, ShipmentStatus, AssignmentStatus } from '@/src/models/shipment';
import type { DriverProfile } from '@/src/models/driver';
import type { DriverSession } from '@/src/models/auth';
import type { Result } from '@/src/models/common';
import { createSuccess, createError } from '@/src/models/common';
import { StorageManager, STORAGE_KEYS } from '@/src/storage/storageManager';

/**
 * Permitted transitions matrix for corridor freight trips.
 * Terminal states ('delivered', 'cancelled') have no forward transitions.
 */
export const PERMITTED_TRANSITIONS: Record<TripStatus, readonly TripStatus[]> = {
  assigned: ['at_pickup', 'cancelled'],
  at_pickup: ['loading', 'disputed'],
  loading: ['in_transit', 'disputed'],
  in_transit: ['at_delivery', 'disputed'],
  at_delivery: ['unloading', 'disputed'],
  unloading: ['delivered', 'disputed'],
  disputed: ['at_pickup', 'loading', 'in_transit', 'at_delivery', 'unloading', 'cancelled'],
  delivered: [],
  cancelled: [],
} as const;

export interface TransitionOptions {
  note?: string;
  details?: Record<string, any>;
  location?: LocationPoint;
  actorDriver?: DriverProfile | null;
}

export interface TransitionResult {
  trip: Trip;
  event: TripEvent;
}

export class TripStateMachine {
  /**
   * Pure guard function to validate whether a transition is permitted.
   * Can be used by UI components to disable or hide illegal actions.
   */
  static validateTransition(
    trip: Trip,
    targetStatus: TripStatus,
    driver: DriverProfile | null
  ): Result<boolean> {
    // Guard 1: Driver identity
    if (!driver) {
      return createError('ERR_UNAUTHORIZED', 'No authenticated driver session found.');
    }

    // Guard 2: KYC Eligibility Gate
    if (driver.kycStatus !== 'approved') {
      return createError(
        'ERR_KYC_REQUIRED',
        'Regulatory compliance requires verified identity before accessing active highway trip transitions.'
      );
    }

    // Guard 3: Assignment Ownership Gate (see docs/database/migrations-roles-and-rls.md)
    if (trip.driverId !== driver.driverId) {
      return createError(
        'ERR_UNAUTHORIZED_DRIVER',
        `Driver ${driver.driverId} is not assigned to trip ${trip.tripId}. Access denied by assignment ownership policy.`
      );
    }

    // Guard 4: State Machine Permitted Transitions
    const allowed = PERMITTED_TRANSITIONS[trip.status] || [];
    if (!allowed.includes(targetStatus)) {
      const allowedStr = allowed.length > 0 ? allowed.join(', ') : 'none (terminal state)';
      return createError(
        'ERR_ILLEGAL_STATE_TRANSITION',
        `Cannot transition trip from '${trip.status}' to '${targetStatus}'. Permitted transitions: [${allowedStr}].`
      );
    }

    return createSuccess(true);
  }

  /**
   * Returns the array of allowed next states from the current status.
   */
  static getAllowedTransitions(currentStatus: TripStatus): readonly TripStatus[] {
    return PERMITTED_TRANSITIONS[currentStatus] || [];
  }

  /**
   * Executes a controlled trip state transition.
   * Atomic local persistence with append-only local event logging.
   */
  static async transition(
    tripId: string,
    targetStatus: TripStatus,
    options?: TransitionOptions
  ): Promise<Result<TransitionResult>> {
    await StorageManager.simulateLatency();

    // 1. Resolve trip
    const trips = (await StorageManager.getItem<Trip[]>(STORAGE_KEYS.TRIPS)) || [];
    const tripIndex = trips.findIndex((t) => t.tripId === tripId);
    if (tripIndex === -1) {
      return createError<TransitionResult>('ERR_TRIP_NOT_FOUND', `Trip ${tripId} not found.`);
    }
    const currentTrip = trips[tripIndex];

    // 2. Resolve driver
    let driver = options?.actorDriver;
    if (!driver) {
      const session = await StorageManager.getItem<DriverSession>(STORAGE_KEYS.SESSION);
      if (session?.driverId) {
        const drivers = (await StorageManager.getItem<DriverProfile[]>(STORAGE_KEYS.DRIVERS)) || [];
        driver = drivers.find((d) => d.driverId === session.driverId) || null;
      }
    }

    // 3. Validate transition against state machine and statutory guards
    const validation = this.validateTransition(currentTrip, targetStatus, driver || null);
    if (!validation.success) {
      return createError<TransitionResult>(validation.error.code, validation.error.message);
    }

    const now = new Date().toISOString();

    // 4. Create immutable trip event mirroring docs/database/schema-catalogue.md table `trip_events`
    const event: TripEvent = {
      id: `evt-${Date.now()}`,
      tripId,
      actorUserId: driver!.driverId,
      kind: 'status_transition',
      fromStatus: currentTrip.status,
      toStatus: targetStatus,
      details: {
        ...options?.details,
        note: options?.note,
        transitionedAt: now,
      },
      // Rule 9: Newly recorded transitions are 'local' until acknowledged by server
      syncStatus: 'local',
      createdAt: now,
    };

    // 5. Update trip state
    const updatedTrip: Trip = {
      ...currentTrip,
      status: targetStatus,
      updatedAt: now,
      startedAt: currentTrip.startedAt || (targetStatus === 'at_pickup' ? now : undefined),
      completedAt: targetStatus === 'delivered' ? now : currentTrip.completedAt,
      lastLocation: options?.location || currentTrip.lastLocation,
    };

    // Adjust stop index progression and milestone logging
    if (targetStatus === 'at_pickup') {
      updatedTrip.currentStopIndex = 1;
      const hasArrivalMilestone = updatedTrip.milestones.some((m) => m.type === 'pickup_arrival');
      if (!hasArrivalMilestone) {
        updatedTrip.milestones = [
          ...updatedTrip.milestones,
          {
            milestoneId: `MLS-${Date.now()}`,
            tripId,
            type: 'pickup_arrival',
            capturedAt: now,
            syncStatus: 'local',
            locationSnapshot: options?.location,
            note: options?.note || 'Recorded pickup gate arrival',
          },
        ];
      }
    } else if (targetStatus === 'in_transit') {
      updatedTrip.currentStopIndex = 2;
    } else if (targetStatus === 'at_delivery' || targetStatus === 'delivered') {
      updatedTrip.currentStopIndex = updatedTrip.totalStops;
    }

    trips[tripIndex] = updatedTrip;
    await StorageManager.setItem(STORAGE_KEYS.TRIPS, trips);

    // 5b. Synchronize corresponding shipment status
    if (updatedTrip.shipmentId) {
      const shipments = (await StorageManager.getItem<Shipment[]>(STORAGE_KEYS.SHIPMENTS)) || [];
      const sIdx = shipments.findIndex((s) => s.shipmentId === updatedTrip.shipmentId);
      if (sIdx !== -1) {
        let shipmentStatus: ShipmentStatus = shipments[sIdx].status;
        let assignmentStatus: AssignmentStatus = shipments[sIdx].assignmentStatus;

        if (targetStatus === 'delivered') {
          shipmentStatus = 'delivered';
          assignmentStatus = 'completed';
        } else if (targetStatus === 'at_delivery' || targetStatus === 'unloading') {
          shipmentStatus = 'at_delivery';
          assignmentStatus = 'in_progress';
        } else if (targetStatus === 'in_transit') {
          shipmentStatus = 'in_transit';
          assignmentStatus = 'in_progress';
        } else if (targetStatus === 'loading') {
          shipmentStatus = 'loaded';
          assignmentStatus = 'in_progress';
        } else if (targetStatus === 'at_pickup') {
          shipmentStatus = 'at_pickup';
          assignmentStatus = 'in_progress';
        } else if (targetStatus === 'assigned') {
          shipmentStatus = 'allocated';
          assignmentStatus = 'assigned';
        } else if (targetStatus === 'disputed') {
          shipmentStatus = 'disputed';
        }

        shipments[sIdx] = {
          ...shipments[sIdx],
          status: shipmentStatus,
          assignmentStatus,
          updatedAt: now,
        };
        await StorageManager.setItem(STORAGE_KEYS.SHIPMENTS, shipments);
      }
    }

    // 6. Record local audit event
    const events = (await StorageManager.getItem<TripEvent[]>(STORAGE_KEYS.TRIP_EVENTS)) || [];
    events.unshift(event);
    await StorageManager.setItem(STORAGE_KEYS.TRIP_EVENTS, events);

    // 7. Update driver duty status if appropriate
    if (driver) {
      const drivers = (await StorageManager.getItem<DriverProfile[]>(STORAGE_KEYS.DRIVERS)) || [];
      const dIdx = drivers.findIndex((d) => d.driverId === driver!.driverId);
      if (dIdx !== -1) {
        if (targetStatus === 'delivered') {
          drivers[dIdx].dutyStatus = 'active';
        } else if (targetStatus === 'in_transit' || targetStatus === 'loading' || targetStatus === 'at_pickup') {
          drivers[dIdx].dutyStatus = 'on_trip';
        }
        await StorageManager.setItem(STORAGE_KEYS.DRIVERS, drivers);
      }
    }

    return createSuccess({ trip: updatedTrip, event });
  }
}

