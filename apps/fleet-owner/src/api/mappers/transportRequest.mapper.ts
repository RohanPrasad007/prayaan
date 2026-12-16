import { TransportRequest, FreightEstimate } from '@/models';
import { StatusReconciler } from './statusReconciler';
import { formatFreightMinor, minorUnits } from '@/features/freight/money';

export function mapTransportRequestFromDb(row: any): TransportRequest {
  if (
    !row ||
    typeof row.id !== 'string' ||
    !(row.consignment_id || row.consignmentId) ||
    !(row.created_at || row.createdAt)
  ) {
    throw new Error('Invalid transport request response.');
  }
  const distanceKm = Number(
    row.distance_km ?? (row.distance_meters ? row.distance_meters / 1000 : 0),
  );

  // Directly check row.weight_kg and row.volume_m3 from backend query or nested cargo
  const hasRawWeight =
    row.weight_kg != null ||
    row.cargo?.weightKg != null ||
    row.consignment?.weight_kg != null;
  const weightKg = hasRawWeight
    ? Number(row.weight_kg ?? row.cargo?.weightKg ?? row.consignment?.weight_kg)
    : 0;
  const weightTonnes =
    weightKg > 0
      ? weightKg / 1000
      : row.cargo?.weightTonnes != null
        ? Number(row.cargo.weightTonnes)
        : 0;

  const hasRawVolume =
    row.volume_m3 != null ||
    row.cargo?.volumeM3 != null ||
    row.consignment?.volume_m3 != null;
  const volumeM3 = hasRawVolume
    ? Number(row.volume_m3 ?? row.cargo?.volumeM3 ?? row.consignment?.volume_m3)
    : 0;

  const originName =
    row.origin?.locationName || row.origin?.city || row.origin_location || '';
  const destName =
    row.destination?.locationName ||
    row.destination?.city ||
    row.destination_location ||
    '';

  const origin = {
    ...(row.origin && typeof row.origin === 'object' ? row.origin : {}),
    locationName: originName,
    windowStart: row.origin?.windowStart || row.pickup_window_start || '',
    windowEnd: row.origin?.windowEnd || row.pickup_window_end || '',
  };

  const destination = {
    ...(row.destination && typeof row.destination === 'object'
      ? row.destination
      : {}),
    locationName: destName,
    windowStart:
      row.destination?.windowStart || row.delivery_window_start || '',
    windowEnd: row.destination?.windowEnd || row.delivery_window_end || '',
  };

  const id = row.id;
  const publicRef = row.public_ref || row.publicRef || id;
  const displayRef = row.display_ref || row.displayRef || publicRef;
  const orderId = row.order_id || row.orderId;
  const orderRef = row.order_ref || row.orderRef;

  const rawAmount =
    row.freight_amount_minor !== undefined
      ? row.freight_amount_minor
      : (row.freight_minor ??
        row.freight_estimate?.total_amount_minor ??
        row.freight_estimate?.totalAmountMinor ??
        row.freight_estimate?.amount_minor);
  const amountMinor = minorUnits(rawAmount);
  const known = ['ACCEPTED', 'INDICATIVE', 'STALE', 'UNAVAILABLE'];
  let freightStatus: NonNullable<TransportRequest['freightStatus']> =
    row.freight_status !== undefined
      ? known.includes(row.freight_status)
        ? row.freight_status
        : 'UNAVAILABLE'
      : amountMinor !== undefined
        ? row.freight_estimate?.accepted_at
          ? 'ACCEPTED'
          : 'INDICATIVE'
        : 'UNAVAILABLE';
  if (
    amountMinor === undefined &&
    (freightStatus === 'ACCEPTED' || freightStatus === 'INDICATIVE')
  )
    freightStatus = 'UNAVAILABLE';
  const usable = freightStatus === 'ACCEPTED' || freightStatus === 'INDICATIVE';
  const formattedEstimate =
    usable && amountMinor !== undefined
      ? formatFreightMinor(amountMinor)
      : undefined;

  return {
    id,
    publicRef,
    displayRef,
    orderId,
    orderRef,
    ownerBusinessId: row.owner_business_id || row.ownerBusinessId || '',
    consignmentId: row.consignment_id || row.consignmentId,
    splitPlan: row.split_plan ?? null,
    status: StatusReconciler.reconcileRequestStatus(row.status),
    sourceStatus: row.status ?? null,
    ownershipKnown:
      row.owner_business_id === null ||
      row.ownerBusinessId === null ||
      Boolean(row.owner_business_id || row.ownerBusinessId),
    cargoReady:
      typeof (row.is_cargo_ready ?? row.cargoReady) === 'boolean'
        ? (row.is_cargo_ready ?? row.cargoReady)
        : undefined,
    origin,
    destination,
    distanceKm:
      distanceKm || Number(row.freight_estimate?.distance_m ?? 0) / 1000,
    estimatedTransitMinutes: row.freight_estimate?.pricing_snapshot
      ?.estimatedSeconds
      ? Math.ceil(row.freight_estimate.pricing_snapshot.estimatedSeconds / 60)
      : undefined,
    estimatedDeliveryAt: row.estimated_delivery_at ?? undefined,
    routeSummary:
      row.route_summary ||
      row.routeSummary ||
      (originName && destName ? `${originName} → ${destName}` : ''),
    cargo: {
      measurementSource:
        row.cargo_measurement_source ??
        row.cargo?.measurementSource ??
        row.consignment?.cargo_measurement_source,
      commodityName: row.cargo?.commodityName || row.commodity_name || '',
      weightKg,
      weightTonnes,
      volumeM3,
      packageCount: row.cargo?.packageCount || row.package_count,
      packageType: row.cargo?.packageType || row.package_type,
      handlingNotes: row.cargo?.handlingNotes || row.handling_notes,
    },
    requiredBodyType: row.required_body_type || row.requiredBodyType,
    freightEstimateId: row.freight_estimate_id || row.freightEstimateId,
    freightEstimate:
      formattedEstimate &&
      row.freight_estimate &&
      minorUnits(
        row.freight_estimate.amount_minor ??
          row.freight_estimate.total_amount_minor ??
          row.freight_estimate.totalAmountMinor,
      ) === amountMinor
        ? mapFreightEstimateFromDb(row.freight_estimate)
        : undefined,
    formattedEstimate: formattedEstimate || undefined,
    freightStatus,
    freightAmountMinor: formattedEstimate ? amountMinor : undefined,
    freightSource: row.freight_estimate?.source,
    receivedAt:
      row.received_at || row.receivedAt || row.created_at || row.createdAt,
    deadlineAt: row.deadline_at || row.deadlineAt || '',
    createdAt: row.created_at || row.createdAt,
    decidedAt: row.decided_at || row.decidedAt,
    rejectionReason: row.rejection_reason || row.rejectionReason,
    assignedVehicleId: row.assigned_vehicle_id || row.assignedVehicleId,
    assignedDriverId: row.assigned_driver_id || row.assignedDriverId,
    assignmentId: row.assignment_id || row.assignmentId,
    consignmentStatus: row.consignment_status || row.consignmentStatus,
    planningState: row.planning_state || row.planningState,
  };
}

export function mapFreightEstimateFromDb(
  row: any,
): FreightEstimate | undefined {
  if (
    row?.source === 'PLATFORM_TARIFF' &&
    row.pricing_snapshot &&
    row.id &&
    minorUnits(row.amount_minor) !== undefined &&
    Number.isSafeInteger(Number(row.amount_minor)) &&
    row.pricing_snapshot.tier &&
    Number.isFinite(Number(row.distance_m)) &&
    Number(row.distance_m) >= 0
  ) {
    return {
      id: row.id,
      consignmentId: row.consignment_id,
      rateCardId: '',
      distanceKm: Number(row.distance_m) / 1000,
      distanceMeters: Number(row.distance_m),
      baseRateMinor: row.pricing_snapshot.tier.rateMinorPerKm,
      bodyMultiplierBp: 10000,
      tollsMinor: 0,
      extrasMinor: 0,
      totalAmountMinor: Number(row.amount_minor),
      currency: 'INR',
      source: 'PLATFORM_TARIFF',
      lineItems: [],
      formattedTotal: formatFreightMinor(minorUnits(row.amount_minor)!),
      createdAt: row.created_at,
      acceptedAt: row.accepted_at,
    };
  }
  const id = row?.id;
  const consignmentId = row?.consignment_id ?? row?.consignmentId;
  const rateCardId = row?.rate_card_id ?? row?.rateCardId;
  const createdAt = row?.calculated_at ?? row?.created_at ?? row?.createdAt;
  const distanceMeters =
    row?.distance_meters ??
    row?.distance_m ??
    (row?.distance_km != null ? Number(row.distance_km) * 1000 : undefined);
  const rawFields = [
    row?.total_amount_minor ?? row?.totalAmountMinor ?? row?.amount_minor,
    distanceMeters,
    row?.base_rate_minor ?? row?.baseRateMinor,
    row?.body_multiplier_bp ?? row?.bodyMultiplierBp,
    row?.tolls_minor ?? row?.tollsMinor,
    row?.extras_minor ?? row?.extrasMinor,
  ];
  if (
    !id ||
    !consignmentId ||
    !rateCardId ||
    !createdAt ||
    minorUnits(rawFields[0]) === undefined ||
    !Number.isSafeInteger(Number(rawFields[0])) ||
    rawFields.some(
      (value) =>
        value == null || !Number.isFinite(Number(value)) || Number(value) < 0,
    )
  ) {
    return undefined;
  }
  const [
    totalAmountMinor,
    validDistanceMeters,
    baseRateMinor,
    bodyMultiplierBp,
    tollsMinor,
    extrasMinor,
  ] = rawFields.map(Number);
  return {
    id,
    consignmentId,
    rateCardId,
    distanceKm: validDistanceMeters / 1000,
    distanceMeters: validDistanceMeters,
    baseRateMinor,
    bodyMultiplierBp,
    tollsMinor,
    extrasMinor,
    totalAmountMinor,
    currency: 'INR',
    source: row.source || '',
    lineItems: Array.isArray(row.lineItems) ? row.lineItems : [],
    formattedTotal: formatFreightMinor(String(totalAmountMinor)),
    createdAt,
  };
}

export function mapTransportRequestToDb(req: Partial<TransportRequest>): any {
  return {
    id: req.id,
    public_ref: req.publicRef,
    owner_business_id: req.ownerBusinessId,
    consignment_id: req.consignmentId,
    status: req.status,
    distance_km: req.distanceKm,
    origin_location: req.origin?.locationName,
    destination_location: req.destination?.locationName,
    pickup_window_start: req.origin?.windowStart,
    pickup_window_end: req.origin?.windowEnd,
    delivery_window_start: req.destination?.windowStart,
    delivery_window_end: req.destination?.windowEnd,
    commodity_name: req.cargo?.commodityName,
    weight_kg: req.cargo?.weightKg,
    volume_m3: req.cargo?.volumeM3,
    rejection_reason: req.rejectionReason,
    decided_at: req.decidedAt,
  };
}
