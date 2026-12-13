import AsyncStorage from '@react-native-async-storage/async-storage';
import { mobileApi } from './apiClient';
import { ApiHelpRepository } from './ApiHelpRepository';
import { ACTIVE_DRIVER_KEY } from '@/src/repositories/local/SqliteSyncRepository';
import type { IHelpRepository } from '@/src/repositories/interfaces/IHelpRepository';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-crypto', () => ({
  randomUUID: () => '11111111-1111-4111-8111-111111111111',
}));
jest.mock('./apiClient', () => ({
  mobileApi: { get: jest.fn(), post: jest.fn() },
  ApiError: class ApiError extends Error {},
}));

const api = mobileApi as jest.Mocked<typeof mobileApi>;
const content = {
  getHelpTopics: jest.fn(),
  getHelpTopicById: jest.fn(),
  getSupportContacts: jest.fn(),
} as unknown as IHelpRepository;
const request = {
  driverId: 'driver-a',
  category: 'general',
  subject: 'Loading gate issue',
  description: 'The loading gate cannot be reached.',
};
const record = {
  id: '22222222-2222-4222-8222-222222222222',
  client_request_id: '11111111-1111-4111-8111-111111111111',
  driver_id: 'driver-a',
  trip_id: null,
  category: 'general',
  subject: request.subject,
  description: request.description,
  status: 'OPEN',
  created_at: '2026-12-06T00:00:00Z',
  updated_at: '2026-12-06T00:00:00Z',
};

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  await AsyncStorage.setItem(ACTIVE_DRIVER_KEY, 'driver-a');
});

it('submits only a server-confirmed request and shows account-scoped history', async () => {
  api.post.mockResolvedValueOnce(record);
  api.get.mockResolvedValueOnce([record]);
  const repository = new ApiHelpRepository(content);
  const submitted = await repository.submitSupportRequest(request);
  expect(submitted.success && submitted.data).toMatchObject({
    requestId: record.id,
    syncStatus: 'confirmed',
    status: 'OPEN',
  });
  expect(api.post).toHaveBeenCalledWith(
    '/api/v1/driver/support-requests',
    expect.objectContaining({
      clientRequestId: record.client_request_id,
      subject: request.subject,
    }),
  );
  const history = await repository.getSupportRequests();
  expect(history.success && history.data).toHaveLength(1);
  await AsyncStorage.setItem(ACTIVE_DRIVER_KEY, 'driver-b');
  api.get.mockResolvedValueOnce([]);
  expect(await repository.getSupportRequests()).toEqual({
    success: true,
    data: [],
  });
  const stale = await repository.submitSupportRequest(request);
  expect(stale.success).toBe(false);
});

it('recovers a committed request after its response was lost', async () => {
  api.post.mockRejectedValueOnce(new Error('Response lost'));
  api.get.mockResolvedValueOnce([record]);
  const submitted = await new ApiHelpRepository(content).submitSupportRequest(
    request,
  );
  expect(submitted.success && submitted.data).toMatchObject({
    requestId: record.id,
    syncStatus: 'confirmed',
  });
});

it('retains the exact request key after an unconfirmed failure and retries without duplication', async () => {
  api.post
    .mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValueOnce(record);
  api.get.mockRejectedValueOnce(new Error('Offline'));
  const first = await new ApiHelpRepository(content).submitSupportRequest(
    request,
  );
  expect(first.success).toBe(false);
  const second = await new ApiHelpRepository(content).submitSupportRequest(
    request,
  );
  expect(second.success).toBe(true);
  expect(api.post.mock.calls[0]?.[1]).toEqual(api.post.mock.calls[1]?.[1]);
});

it('rejects a cross-account history response', async () => {
  api.get.mockResolvedValueOnce([{ ...record, driver_id: 'driver-b' }]);
  const history = await new ApiHelpRepository(content).getSupportRequests();
  expect(history.success).toBe(false);
});
