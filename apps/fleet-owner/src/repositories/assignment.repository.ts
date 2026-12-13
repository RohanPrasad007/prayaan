import { TripMilestone } from '../models';
import { createRepositoryProxy } from './base.repository';
import { apiAssignmentRepository } from '@/api/repositories/apiAssignment.repository';

export function createDefaultMilestones(
  tripId: string,
  assignedAt: string = new Date().toISOString(),
): TripMilestone[] {
  return [
    {
      id: `${tripId}-m1`,
      tripId,
      kind: 'ASSIGNED',
      title: 'Vehicle & driver assigned',
      status: 'COMPLETED',
      actualAt: assignedAt,
      createdAt: assignedAt,
    },
    {
      id: `${tripId}-m2`,
      tripId,
      kind: 'ACKNOWLEDGED',
      title: 'Driver acknowledgement',
      status: 'PENDING',
      createdAt: assignedAt,
    },
    {
      id: `${tripId}-m3`,
      tripId,
      kind: 'ARRIVED_PICKUP',
      title: 'Arrived at pickup location',
      status: 'PENDING',
      createdAt: assignedAt,
    },
    {
      id: `${tripId}-m4`,
      tripId,
      kind: 'LOADING_COMPLETED',
      title: 'Loading completed',
      status: 'PENDING',
      createdAt: assignedAt,
    },
    {
      id: `${tripId}-m5`,
      tripId,
      kind: 'IN_TRANSIT',
      title: 'In transit',
      status: 'PENDING',
      createdAt: assignedAt,
    },
    {
      id: `${tripId}-m6`,
      tripId,
      kind: 'COMPLETED',
      title: 'Delivered · Proof of delivery',
      status: 'PENDING',
      createdAt: assignedAt,
    },
  ];
}

export type AssignmentRepository = typeof apiAssignmentRepository;
export const assignmentRepository = createRepositoryProxy(
  () => apiAssignmentRepository,
);
