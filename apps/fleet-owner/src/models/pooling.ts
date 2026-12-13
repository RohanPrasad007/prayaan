import { ISODateString } from './common';

export interface ConsignmentItem {
  id: string; // e.g. "csg-0101"
  displayRef: string; // e.g. "C1"
  publicRef: string; // e.g. "CSG-0101"
  commodity: string;
  weightTonnes: number;
  volumeM3: number;
  origin: string;
  destination: string;
}

export interface PooledTruck {
  id: string; // e.g. "truck-a"
  displayRef: string; // e.g. "Truck A"
  vehicleRegistration: string; // e.g. "OD-02-AB-4471"
  categoryName: string; // e.g. "32 ft MXL · closed"
  routeSummary: string; // e.g. "Bhubaneswar → Cuttack → Kolkata"
  capacity: {
    payloadTonnes: number; // e.g. 19.0
    volumeM3: number; // e.g. 58
  };
  currentLoad: {
    weightTonnes: number;
    volumeM3: number;
  };
  assignedConsignmentIds: string[];
}

export interface MultiLegAllocation {
  id: string; // e.g. "leg-a1"
  truckId: string; // e.g. "truck-a"
  truckDisplayRef: string; // e.g. "Truck A"
  vehicleRegistration: string;
  legNumber: number; // 1, 2
  origin: string;
  destination: string;
  consignmentDisplayRefs: string[]; // e.g. ["C1", "C2"]
  consignmentIds: string[];
  allocatedCostMinor: number;
  formattedCost: string; // e.g. "₹6,200"
  costType: 'SHARED' | 'DIRECT';
}

export interface PoolingRejectionRecord {
  consignment: ConsignmentItem;
  targetTruckId: string;
  targetTruckDisplayRef: string;
  isEligible: boolean;
  weightEligible: boolean;
  volumeEligible: boolean;
  reasons: string[];
}

export interface PoolingScenario {
  id: string;
  title: string;
  description: string;
  trucks: PooledTruck[];
  consignments: ConsignmentItem[];
  legs: MultiLegAllocation[];
  rejectedCases: PoolingRejectionRecord[];
  totalAllocatedCostMinor: number;
  formattedTotalCost: string;
  updatedAt: ISODateString;
}
