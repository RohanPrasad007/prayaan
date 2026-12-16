import { shipmentStatus as mapShipmentStatus } from '@/src/presentation/shipmentPresentation';
import type { IShipmentRepository } from '@/src/repositories/interfaces/IShipmentRepository';
import type { Result } from '@/src/models/common';
import type { Shipment, AssignmentStatus } from '@/src/models/shipment';
import { createSuccess, createError } from '@/src/models/common';
import { mobileApi, generateIdempotencyKey } from './apiClient';
import { mapStopAddress, tripEndpointStops } from './stopAddress';

export class ApiShipmentRepository implements IShipmentRepository {
  async getAssignedShipments(): Promise<Result<Shipment[]>> {
    try {
      // 1. Fetch driver assignments and trips
      const [assignments, trips] = await Promise.all([
        mobileApi.get<any[]>('/api/v1/driver/assignments'),
        mobileApi.get<any[]>('/api/v1/driver/trips'),
      ]);

      if (!Array.isArray(assignments) || !Array.isArray(trips)) {
        return createError<Shipment[]>(
          'ERR_SHIPMENTS_FETCH',
          'Driver assignments are unavailable.',
          true,
        );
      }

      const assignmentList = Array.isArray(assignments) ? assignments : [];
      const tripList = Array.isArray(trips) ? trips : [];

      if (assignmentList.length === 0 && tripList.length === 0) {
        return createSuccess([]);
      }

      // Collect unique trip IDs
      const tripIds = new Set<string>();
      assignmentList.forEach((a) => a.trip_id && tripIds.add(a.trip_id));
      tripList.forEach((t) => t.id && tripIds.add(t.id));

      const shipments: Shipment[] = [];

      for (const tripId of tripIds) {
        try {
          const tripDetail = await mobileApi.get<any>(
            `/api/v1/trips/${tripId}`,
          );
          if (!tripDetail) throw new Error(`Trip ${tripId} was not found.`);

          const shipmentStatus = mapShipmentStatus(
            undefined,
            tripDetail.status,
          );

          const matchingAssignment = assignmentList.find(
            (a) => a.trip_id === tripId,
          );
          const assignmentStatus: AssignmentStatus =
            matchingAssignment?.status === 'ACKNOWLEDGED'
              ? 'acknowledged'
              : matchingAssignment?.status === 'COMPLETED'
                ? 'completed'
                : matchingAssignment?.status === 'CANCELLED'
                  ? 'cancelled'
                  : 'assigned';

          const endpoints = tripEndpointStops(tripDetail);
          const origin = mapStopAddress(
            endpoints.origin?.address,
            endpoints.origin?.location,
          );
          const destination = mapStopAddress(
            endpoints.destination?.address,
            endpoints.destination?.location,
          );

          const consignments = Array.isArray(tripDetail.consignments)
            ? tripDetail.consignments
            : [];

          if (consignments.length > 0) {
            consignments.forEach((c: any) => {
              shipments.push({
                shipmentId: c.id,
                tripId,
                publicRef: c.public_ref,
                orderId: c.order_id,
                orderReference:
                  c.order_public_ref || c.order_ref || c.order_id || '',
                origin: c.origin ? mapStopAddress(c.origin) : origin,
                destination: c.destination
                  ? mapStopAddress(c.destination)
                  : destination,
                cargoItemSource: 'CARGO_TOTALS',
                cargoItems: [
                  {
                    itemId: c.id,
                    description: `Consignment ${c.public_ref || c.id.slice(0, 8)}`,
                    category: 'general_cargo',
                    expectedQuantity: Number(c.weight_kg) || 0,
                    unit: 'KG',
                    packageCount: Number(c.package_count) || undefined,
                  },
                ],
                weightKg: Number(c.weight_kg) || undefined,
                packageCount: Number(c.package_count) || undefined,
                assignedVehicleId: matchingAssignment?.vehicle_id || '',
                assignedDriverId: matchingAssignment?.driver_id || '',
                status: mapShipmentStatus(c.status, tripDetail.status),
                cargoReady:
                  typeof c.is_cargo_ready === 'boolean'
                    ? c.is_cargo_ready
                    : undefined,
                awaitingBuyerConfirmation:
                  c.status === 'DELIVERY_PENDING_CONFIRMATION',
                cargoMeasurementSource: c.cargo_measurement_source,
                volumeM3: c.volume_m3 == null ? undefined : Number(c.volume_m3),
                assignmentStatus,
                plannedPickupAt:
                  c.target_pickup_at || tripDetail.planned_start_at || '',
                plannedDeliveryAt:
                  c.scheduled_delivery_at || tripDetail.planned_end_at || '',
                createdAt: c.created_at || '',
                updatedAt: c.updated_at || c.created_at || '',
              });
            });
          } else {
            // Standalone trip consignment
            shipments.push({
              shipmentId: `SHP-${tripDetail.id.slice(0, 8)}`,
              tripId,
              publicRef: tripDetail.public_ref,
              orderReference:
                tripDetail.public_ref || `TRP-${tripDetail.id.slice(0, 8)}`,
              origin,
              destination,
              cargoItemSource: 'CARGO_TOTALS',
              cargoItems: [
                {
                  itemId: `ITEM-${tripDetail.id.slice(0, 8)}`,
                  description: 'Scheduled Freight Consignment',
                  category: 'general_cargo',
                  expectedQuantity: 0,
                  unit: 'KG',
                },
              ],
              assignedVehicleId: matchingAssignment?.vehicle_id || '',
              assignedDriverId: matchingAssignment?.driver_id || '',
              status: shipmentStatus,
              assignmentStatus,
              plannedPickupAt: tripDetail.planned_start_at || '',
              plannedDeliveryAt: tripDetail.planned_end_at || '',
              createdAt: tripDetail.created_at || '',
              updatedAt: tripDetail.updated_at || tripDetail.created_at || '',
            });
          }
        } catch (err: any) {
          return createError<Shipment[]>(
            err.code || 'ERR_SHIPMENTS_FETCH',
            err.message || `Could not load trip ${tripId}.`,
            true,
          );
        }
      }

      return createSuccess(shipments);
    } catch (err: any) {
      return createError<Shipment[]>(
        err.code || 'ERR_SHIPMENTS_FETCH',
        err.message || 'Failed to fetch assigned shipments.',
        true,
      );
    }
  }

  async getShipmentById(shipmentId: string): Promise<Result<Shipment>> {
    try {
      const allRes = await this.getAssignedShipments();
      if (allRes.success) {
        const found = allRes.data.find(
          (s) => s.shipmentId === shipmentId || s.publicRef === shipmentId,
        );
        if (found) return createSuccess(found);
      } else {
        return createError<Shipment>(
          allRes.error.code,
          allRes.error.message,
          allRes.error.retryable,
        );
      }
      return createError<Shipment>(
        'ERR_SHIPMENT_NOT_FOUND',
        'Shipment not found.',
        false,
      );
    } catch (err: any) {
      return createError<Shipment>(
        err.code || 'ERR_SHIPMENT_NOT_FOUND',
        err.message || 'Shipment not found.',
        false,
      );
    }
  }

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
}
