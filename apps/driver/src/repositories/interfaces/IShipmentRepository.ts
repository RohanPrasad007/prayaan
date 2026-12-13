import type { Result } from '@/src/models/common';
import type { Shipment } from '@/src/models/shipment';

export interface IShipmentRepository {
  getAssignedShipments(): Promise<Result<Shipment[]>>;
  getShipmentById(shipmentId: string): Promise<Result<Shipment>>;
  acknowledgeAssignment(assignmentId: string): Promise<Result<void>>;
}

