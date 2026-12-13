import { ApiIncidentRepository } from './ApiIncidentRepository';
import { mobileApi, generateIdempotencyKey } from './apiClient';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));

jest.mock('./apiClient', () => ({
  mobileApi: { get: jest.fn(), post: jest.fn() },
  generateIdempotencyKey: jest.fn(() => 'incident-test-key'),
  ApiError: class ApiError extends Error {
    status = 500;
  },
}));

const api = mobileApi as unknown as { get: jest.Mock; post: jest.Mock };
const tripId = '550e8400-e29b-41d4-a716-446655440000';
const report = {
  tripId,
  category: 'other' as const,
  description: 'Loading bay blocked',
  evidenceIds: [],
};

beforeEach(() => {
  jest.resetAllMocks();
  (generateIdempotencyKey as jest.Mock).mockReturnValue('incident-test-key');
});

it('requires a server incident ID before reporting success', async () => {
  const repository = new ApiIncidentRepository();
  api.post.mockResolvedValueOnce({ id: 'incident-1', status: 'SUBMITTED' });
  const confirmed = await repository.reportIncident(report);
  expect(confirmed.success && confirmed.data.incidentId).toBe('incident-1');

  api.post.mockResolvedValueOnce({ status: 'SUBMITTED' });
  const missingId = await repository.reportIncident(report);
  expect(missingId.success).toBe(false);
});

it('sends uploaded evidence IDs and requires the API to confirm their linkage', async () => {
  const repository = new ApiIncidentRepository();
  const evidenceIds = ['550e8400-e29b-41d4-a716-446655440002'];
  api.post.mockResolvedValueOnce({
    id: 'incident-1',
    status: 'OPEN',
    evidence_ids: evidenceIds,
  });
  const confirmed = await repository.reportIncident({ ...report, evidenceIds });
  expect(confirmed.success && confirmed.data.evidenceIds).toEqual(evidenceIds);
  expect(api.post).toHaveBeenCalledWith(
    `/api/v1/driver/trips/${tripId}/incidents`,
    { category: 'other', description: 'Loading bay blocked', evidenceIds },
    { idempotencyKey: 'incident-test-key' },
  );

  api.post.mockResolvedValueOnce({ id: 'incident-2', status: 'OPEN' });
  const missingLink = await repository.reportIncident({
    ...report,
    evidenceIds,
  });
  expect(missingLink.success).toBe(false);
});

it('reads incident evidence links from the server', async () => {
  const repository = new ApiIncidentRepository();
  const evidenceIds = ['550e8400-e29b-41d4-a716-446655440002'];
  api.get.mockResolvedValueOnce([
    { id: 'incident-1', trip_id: tripId, evidence_ids: evidenceIds },
  ]);
  const list = await repository.getIncidentsByTrip(tripId);
  expect(list.success && list.data[0].evidenceIds).toEqual(evidenceIds);
  api.get.mockResolvedValueOnce({
    id: 'incident-1',
    trip_id: tripId,
    evidence_ids: evidenceIds,
  });
  const detail = await repository.getIncidentById('incident-1');
  expect(detail.success && detail.data.evidenceIds).toEqual(evidenceIds);
});

it('returns a retryable error when an incident list cannot be read', async () => {
  const repository = new ApiIncidentRepository();
  api.get.mockRejectedValueOnce(
    Object.assign(new Error('API unavailable'), { code: 'OFFLINE' }),
  );
  const failed = await repository.getIncidentsByTrip(tripId);
  expect(failed.success).toBe(false);
  if (!failed.success) {
    expect(failed.error.code).toBe('OFFLINE');
    expect(failed.error.retryable).toBe(true);
  }

  api.get.mockResolvedValueOnce({ data: [] });
  expect((await repository.getIncidentsByTrip(tripId)).success).toBe(false);
  api.get.mockResolvedValueOnce([]);
  const empty = await repository.getIncidentsByTrip(tripId);
  expect(empty.success && empty.data).toEqual([]);
});
