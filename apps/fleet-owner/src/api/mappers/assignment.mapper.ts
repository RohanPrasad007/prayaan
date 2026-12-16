import {
  DriverAssignment,
  resolveAssignmentStatus,
  TripMilestone,
  MilestoneKind,
  MilestoneProgressStatus,
  LoadEvent,
  TripIncident,
} from '@/models';
import { StatusReconciler } from './statusReconciler';

const TRIP_EVENT_TITLES: Record<string, string> = {
  PICKUP_CODE_ISSUED: 'Pickup verification code issued',
  PICKUP_CODE_VERIFIED: 'Pickup code verified',
  TRIP_STARTED: 'Trip started',
  LOAD: 'Cargo loaded',
  UNLOAD: 'Cargo unloaded',
  LOAD_VARIANCE_RESOLVED: 'Load variance resolved',
  DELIVERY_SUBMITTED: 'Delivery proof submitted',
  DELIVERY_CODE_ISSUED: 'Delivery verification code issued',
  DELIVERY_CODE_VERIFIED: 'Delivery code verified',
  CONSIGNMENT_DELIVERY_CONFIRMED: 'Consignment delivery confirmed',
  DELIVERY_CONFIRMED: 'Delivery confirmed',
};

export function mapTripEventToMilestone(event: any): TripMilestone {
  const kind = String(event.kind || 'TRIP_EVENT');
  const recordedAt = event.created_at || event.createdAt || null;
  return {
    id: String(
      event.id || `${event.trip_id || event.tripId || 'trip'}-${kind}`,
    ),
    tripId: event.trip_id || event.tripId || '',
    kind: kind as MilestoneKind,
    title: TRIP_EVENT_TITLES[kind] || kind.replace(/_/g, ' '),
    actualAt: recordedAt,
    status: 'COMPLETED',
    actorUserId: event.actor_user_id || event.actorUserId,
    createdAt: recordedAt || '',
  };
}

export function mapTripMilestoneFromDb(row: any): TripMilestone {
  return {
    id: row.id,
    tripId: row.trip_id || row.tripId || '',
    kind: (row.kind || row.milestone_kind || 'ASSIGNED') as MilestoneKind,
    title: row.title || row.name || 'Milestone',
    locationName: row.location_name || row.locationName,
    plannedAt: row.planned_at || row.plannedAt,
    actualAt: row.actual_at || row.actualAt || null,
    status: (row.status || 'PENDING') as MilestoneProgressStatus,
    notes: row.notes,
    actorUserId: row.actor_user_id || row.actorUserId,
    evidenceAssetId: row.evidence_asset_id || row.evidenceAssetId || null,
    createdAt: row.created_at || row.createdAt || '',
  };
}

function recordedNumber(value: unknown): number | undefined {
  if (
    value === null ||
    value === undefined ||
    value === '' ||
    (typeof value !== 'number' && typeof value !== 'string') ||
    (typeof value === 'string' && !value.trim())
  )
    return undefined;
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}

export function mapLoadEventFromDb(row: any): LoadEvent {
  return {
    id: row.id,
    tripId: row.trip_id || row.tripId || '',
    consignmentId: row.consignment_id || row.consignmentId || '',
    driverId: row.driver_id || row.driverId || '',
    kind: (row.kind || 'LOAD').toUpperCase() as 'LOAD' | 'UNLOAD',
    plannedWeightKg: recordedNumber(
      row.planned_weight_kg ?? row.plannedWeightKg,
    ),
    actualWeightKg: recordedNumber(row.actual_weight_kg ?? row.actualWeightKg),
    plannedPackageCount: recordedNumber(
      row.planned_package_count ?? row.plannedPackageCount,
    ),
    actualPackageCount: recordedNumber(
      row.actual_package_count ?? row.actualPackageCount,
    ),
    status: (row.status || 'MATCHED').toUpperCase() as
      'MATCHED' | 'DISCREPANCY' | 'OVERLOAD',
    discrepancyNote: row.discrepancy_note || row.discrepancyNote || undefined,
    createdAt: row.created_at || row.createdAt || '',
  };
}

export function mapIncidentFromDb(row: any): TripIncident {
  const updates = Array.isArray(row.updates)
    ? row.updates.map((u: any) => ({
        id: u.id,
        incidentId: u.incident_id || u.incidentId || row.id,
        actorUserId: u.actor_user_id || u.actorUserId || 'user-001',
        actorName: u.actor_name || u.actorName || 'Fleet Operator',
        message: u.message || u.notes || '',
        createdAt: u.created_at || u.createdAt || '',
      }))
    : [];

  return {
    id: row.id,
    publicRef:
      row.public_ref ||
      row.publicRef ||
      `INC-${String(row.id || '').slice(-4)}`,
    tripId: row.trip_id || row.tripId || '',
    tripRef: row.trip_ref || row.tripRef || undefined,
    assignmentId: row.assignment_id || row.assignmentId || undefined,
    reportedBy: row.reported_by || row.reportedBy || 'Driver',
    category: row.category || row.type || 'WEIGHT_DISCREPANCY',
    severity: (row.severity || 'MEDIUM').toUpperCase() as any,
    status: (row.status || 'OPEN').toUpperCase() as any,
    title: row.title || row.summary || 'Trip Incident',
    description: row.description || row.details || '',
    responseDueAt: row.response_due_at || row.responseDueAt || '',
    resolvedAt: row.resolved_at || row.resolvedAt || undefined,
    resolutionSummary:
      row.resolution_summary ||
      row.resolutionSummary ||
      row.resolution_notes ||
      row.resolutionNotes ||
      undefined,
    resolutionNotes:
      row.resolution_notes ||
      row.resolutionNotes ||
      row.resolution_summary ||
      row.resolutionSummary ||
      undefined,
    discrepancyMetrics:
      row.discrepancy_metrics || row.discrepancyMetrics || undefined,
    updates,
    createdAt: row.created_at || row.createdAt || '',
    updatedAt: row.updated_at || row.updatedAt,
  };
}

export function mapAssignmentFromDb(row: any): DriverAssignment {
  const status = StatusReconciler.reconcileAssignmentStatus(row.status);
  const category: DriverAssignment['category'] =
    status === 'COMPLETED'
      ? 'COMPLETED'
      : ['CANCELLED', 'REASSIGNED'].includes(status)
        ? 'ALL'
        : ['ACK_OVERDUE', 'DISCREPANCY'].includes(status) ||
            row.category === 'EXCEPTIONS'
          ? 'EXCEPTIONS'
          : status === 'AWAITING_ACK'
            ? 'AWAITING ACK'
            : 'ACTIVE';

  const tripId = row.trip_id || row.tripId || '';
  const milestones = Array.isArray(row.milestones)
    ? row.milestones.map(mapTripMilestoneFromDb)
    : Array.isArray(row.events)
      ? row.events.map(mapTripEventToMilestone)
      : [];

  const rawReqId =
    row.transport_request_id || row.transportRequestId || row.requestId;
  const rawReqRef = row.transport_request_ref || row.transportRequestRef;
  const dynamicRef =
    rawReqRef ||
    (rawReqId
      ? `TR-${String(rawReqId).slice(-4)}`
      : row.trip_ref
        ? `TR-${String(row.trip_ref).replace('TRP-', '')}`
        : '');

  return {
    id: row.id,
    publicRef:
      row.public_ref ||
      row.publicRef ||
      `ASN-${String(row.id || '').slice(-4)}`,
    tripId,
    tripStatus: row.trip_status || row.tripStatus || undefined,
    routeOriginCity: row.route_origin_city || row.routeOriginCity || undefined,
    routeDestinationCity:
      row.route_destination_city || row.routeDestinationCity || undefined,
    transportRequestId: rawReqId || '',
    transportRequestRef: rawReqRef || dynamicRef || '',
    ownerBusinessId: row.owner_business_id || row.ownerBusinessId || '',
    vehicleId: row.vehicle_id || row.vehicleId || '',
    vehicleRegistration:
      row.vehicle_registration || row.vehicleRegistration || 'Not supplied',
    driverId: row.driver_id || row.driverId || '',
    driverName: row.driver_name || row.driverName || 'Not supplied',
    status,
    category,
    assignedAt: row.assigned_at || row.assignedAt || row.created_at || '',
    assignedBy: row.assigned_by || row.assignedBy || '',
    acknowledgementDueAt:
      row.acknowledgement_due_at || row.acknowledgementDueAt || '',
    acknowledgedAt: row.acknowledged_at || row.acknowledgedAt || null,
    milestoneDescription:
      row.milestone_description ||
      row.milestoneDescription ||
      resolveAssignmentStatus(status).label,
    lastUpdateDisplay: row.last_update_display || row.lastUpdateDisplay || '',
    milestones,
    reassignmentHistory: Array.isArray(
      row.reassignment_history || row.reassignmentHistory,
    )
      ? row.reassignment_history || row.reassignmentHistory
      : [],
    formattedEstimate:
      row.formatted_estimate || row.formattedEstimate || undefined,
    createdAt: row.created_at || row.createdAt || '',
    updatedAt: row.updated_at || row.updatedAt,
  };
}

export function mapAssignmentToDb(assign: Partial<DriverAssignment>): any {
  return {
    id: assign.id,
    public_ref: assign.publicRef,
    transport_request_id: assign.transportRequestId,
    vehicle_id: assign.vehicleId,
    driver_id: assign.driverId,
    status: assign.status,
    acknowledgement_due_at: assign.acknowledgementDueAt,
    assigned_by: assign.assignedBy,
    acknowledged_at: assign.acknowledgedAt,
  };
}
