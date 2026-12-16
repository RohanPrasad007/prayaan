/**
 * Shipment and Vehicle Assignment Models
 */

export type AssignmentStatus =
  'assigned' | 'acknowledged' | 'in_progress' | 'completed' | 'cancelled';

export type ShipmentStatus =
  | 'allocated'
  | 'at_pickup'
  | 'loaded'
  | 'in_transit'
  | 'at_delivery'
  | 'delivered'
  | 'disputed'
  | 'cancelled';

export interface CargoItem {
  itemId: string;
  description: string;
  category: string;
  expectedQuantity: number;
  unit: string; // e.g. 'KG', 'MT', 'BAGS'
  packageCount?: number;
  isHazardous?: boolean;
}

export interface StopAddress {
  name: string;
  addressLine: string;
  city: string;
  pincode: string;
  contactPerson: string;
  contactPhone: string;
  contactRole?: string;
  contactSource?: string;
  contactAvailability?: string;
  contactPhoneVerification?: string;
  contactCapturedAt?: string | null;
  latitude?: number;
  longitude?: number;
}

export interface Shipment {
  shipmentId: string; // maps to consignments.id / consignments.public_ref
  tripId?: string;
  publicRef?: string; // DB alignment with consignments.public_ref
  orderId?: string; // DB alignment with consignments.order_id
  orderReference: string;
  origin: StopAddress;
  destination: StopAddress;
  cargoItems: CargoItem[];
  /** Legacy API adapter items represent cargo totals, not ordered product lines. */
  cargoItemSource?: 'CARGO_TOTALS';
  cargoReady?: boolean;
  awaitingBuyerConfirmation?: boolean;
  cargoMeasurementSource?: string;
  weightKg?: number; // DB alignment with consignments.weight_kg
  volumeM3?: number; // DB alignment with consignments.volume_m3
  packageCount?: number; // DB alignment with consignments.package_count
  assignedVehicleId: string;
  assignedDriverId: string;
  status: ShipmentStatus;
  assignmentStatus: AssignmentStatus;
  plannedPickupAt: string;
  plannedDeliveryAt: string;
  instructions?: string;
  createdAt: string;
  updatedAt: string;
}

export interface VehicleAssignment {
  assignmentId: string;
  tripId: string;
  vehicleId: string;
  driverId: string;
  assignedBy: string;
  assignedAt: string;
  status: AssignmentStatus;
}
