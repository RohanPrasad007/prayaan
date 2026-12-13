import AsyncStorage from '@react-native-async-storage/async-storage';
import { MockLocalHelpRepository } from './MockLocalHelpRepository';
import { ACTIVE_DRIVER_KEY } from './SqliteSyncRepository';
import { STORAGE_KEYS } from '@/src/storage/storageManager';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const repository = new MockLocalHelpRepository();
const request = {
  category: 'general',
  subject: 'Loading gate issue',
  description: 'The loading gate cannot be reached.',
};

beforeEach(async () => {
  await AsyncStorage.clear();
});

it('never exposes device requests while signed out', async () => {
  const denied = await repository.submitSupportRequest(request);
  expect(denied.success).toBe(false);
  if (!denied.success)
    expect(denied.error.code).toBe('ERR_DRIVER_SESSION_REQUIRED');
  expect(await repository.getSupportRequests()).toEqual({
    success: true,
    data: [],
  });
});

it('scopes saved requests to the active driver across account switches', async () => {
  await AsyncStorage.setItem(ACTIVE_DRIVER_KEY, 'driver-a');
  const saved = await repository.submitSupportRequest({
    ...request,
    driverId: 'driver-a',
  });
  expect(saved.success).toBe(true);

  await AsyncStorage.setItem(ACTIVE_DRIVER_KEY, 'driver-b');
  const otherDriver = await repository.getSupportRequests();
  expect(otherDriver.success && otherDriver.data).toEqual([]);
  const staleForm = await repository.submitSupportRequest({
    ...request,
    driverId: 'driver-a',
  });
  expect(staleForm.success).toBe(false);
  if (!staleForm.success)
    expect(staleForm.error.code).toBe('ERR_DRIVER_MISMATCH');

  await AsyncStorage.setItem(ACTIVE_DRIVER_KEY, 'driver-a');
  const owner = await repository.getSupportRequests();
  expect(owner.success && owner.data).toHaveLength(1);
  if (owner.success) expect(owner.data[0].driverId).toBe('driver-a');

  await AsyncStorage.removeItem(ACTIVE_DRIVER_KEY);
  expect(await repository.getSupportRequests()).toEqual({
    success: true,
    data: [],
  });
});

it('uses the active account when resolving local fleet contacts', async () => {
  await AsyncStorage.setItem(
    STORAGE_KEYS.DRIVERS,
    JSON.stringify([
      { driverId: 'driver-a', fleetOwnerName: 'Fleet A' },
      { driverId: 'driver-b', fleetOwnerName: 'Fleet B' },
    ]),
  );
  await AsyncStorage.setItem(ACTIVE_DRIVER_KEY, 'driver-a');
  const first = await repository.getSupportContacts();
  expect(
    first.success &&
      first.data.find((contact) => contact.type === 'fleet_operator')?.subtitle,
  ).toBe('Fleet A');

  await AsyncStorage.setItem(ACTIVE_DRIVER_KEY, 'driver-b');
  const second = await repository.getSupportContacts();
  expect(
    second.success &&
      second.data.find((contact) => contact.type === 'fleet_operator')
        ?.subtitle,
  ).toBe('Fleet B');

  await AsyncStorage.removeItem(ACTIVE_DRIVER_KEY);
  const signedOut = await repository.getSupportContacts();
  expect(
    signedOut.success &&
      signedOut.data.some((contact) => contact.type === 'fleet_operator'),
  ).toBe(false);
});
