import type { Result } from '@/src/models/common';
import type { SOSEvent } from '@/src/models/sos';
import type { LocationPoint } from '@/src/models/trip';

export interface ISOSRepository {
  triggerDemoSOS(params: {
    driverId: string;
    tripId?: string;
    location?: LocationPoint;
  }): Promise<Result<SOSEvent>>;

  cancelDemoSOS(sosId: string, reason: string): Promise<Result<SOSEvent>>;

  getLatestSOSEvent(): Promise<Result<SOSEvent | null>>;

  getAllSOSEvents(): Promise<Result<SOSEvent[]>>;
}

