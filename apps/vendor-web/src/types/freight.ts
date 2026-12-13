export interface ConsignmentRouteLeg {
  fromLocation: string;
  toLocation: string;
  distanceKm: number;
  allocatedFreightAmount: number;
}

export interface FreightEstimate {
  estimateId: string;
  isGuaranteedQuote: false; // Always indicative estimate in frontend
  calculatedAt: string;
  currency: "INR";
  aggregateFreightAmount: number;
  consignmentAllocations: {
    consignmentId: string;
    supplierId: string;
    allocatedFreightAmount: number;
    legs: ConsignmentRouteLeg[];
  }[];
  assumptions: string[];
}

