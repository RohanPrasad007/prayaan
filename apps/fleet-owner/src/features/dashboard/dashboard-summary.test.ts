import { it, expect, vi } from 'vitest';
import { AssignmentService } from '@/services/assignment.service';
import { VehicleService } from '@/services/vehicle.service';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import type { DriverAssignment } from '@/models';
it('counts authoritative statuses in disjoint buckets, not the mapper default ACTIVE category', async () => {
  const repo = { getAll: vi.fn() };
  const service = new AssignmentService(repo as any);
  const items = [
    'AWAITING_ACK',
    'ACK_OVERDUE',
    'ACKNOWLEDGED',
    'IN_PROGRESS',
    'DISCREPANCY',
    'COMPLETED',
    'CANCELLED',
    'REASSIGNED',
  ].map(
    (status, i) =>
      ({ id: String(i), status, category: 'ACTIVE' }) as DriverAssignment,
  );
  expect(await service.getAssignmentSummary(items)).toEqual({
    total: 8,
    awaitingAck: 1,
    exceptions: 2,
    active: 2,
    completed: 1,
  });
  expect(
    (await service.getAcknowledgementAttentionSummary(items)).overdueCount,
  ).toBe(1);
  expect(repo.getAll).not.toHaveBeenCalled();
});
it('reuses scoped assignments for conflict reconciliation and does not reserve a reassigned vehicle forever', async () => {
  vi.spyOn(apiOwnerRepository, 'getActiveBusinessId').mockReturnValue(
    'business',
  );
  const service = new VehicleService();
  vi.spyOn(service, 'listVehicles').mockResolvedValue([
    {
      id: 'v',
      registrationNumber: 'KA01',
      status: 'AVAILABLE',
      verificationStatus: 'PENDING_REVIEW',
    },
  ] as any);
  const assignments = [
    {
      vehicleId: 'v',
      vehicleRegistration: 'KA01',
      ownerBusinessId: 'business',
      status: 'REASSIGNED',
      category: 'ACTIVE',
    },
  ] as DriverAssignment[];
  expect(
    (await service.getLiveAvailabilitySummary(assignments)).available,
  ).toBe(1);
  assignments[0].status = 'ACKNOWLEDGED';
  expect(
    (await service.getLiveAvailabilitySummary(assignments)).available,
  ).toBe(0);
  vi.restoreAllMocks();
});
