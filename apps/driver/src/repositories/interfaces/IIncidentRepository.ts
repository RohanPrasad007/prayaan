import type { Result } from '@/src/models/common';
import type { IncidentReport } from '@/src/models/incident';

export interface IIncidentRepository {
  reportIncident(
    report: Omit<IncidentReport, 'incidentId' | 'status' | 'reportedAt' | 'triageDeadline' | 'syncStatus'>
  ): Promise<Result<IncidentReport>>;
  getIncidentsByTrip(tripId: string): Promise<Result<IncidentReport[]>>;
  getIncidentById(incidentId: string): Promise<Result<IncidentReport>>;
}

