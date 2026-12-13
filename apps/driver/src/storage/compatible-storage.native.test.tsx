import AsyncStorage from '@react-native-async-storage/async-storage';
import compatibleStorage from './compatible-storage';
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual(
    '@react-native-async-storage/async-storage/jest/async-storage-mock',
  ),
);
beforeEach(async () => {
  jest.restoreAllMocks();
  await AsyncStorage.clear();
});
it('preserves installed partition and queued data without changing payloads or keys', async () => {
  for (const [old, next, value] of [
    ['@vt:active_driver_id', '@prayaan:active_driver_id', 'driver-a'],
    [
      '@vt:v1:sync_queue',
      '@prayaan:v1:sync_queue',
      '[{"key":"original-idempotency","driverId":"driver-a"}]',
    ],
    [
      'vt_trip_checklist_trip-a_pickup',
      'prayaan_trip_checklist_trip-a_pickup',
      '{"checked":true}',
    ],
    ['vt_driver_device_uuid', 'prayaan_driver_device_uuid', 'existing-device'],
  ]) {
    await AsyncStorage.setItem(old, value);
    expect(await compatibleStorage.getItem(next)).toBe(value);
    expect(await AsyncStorage.getItem(next)).toBe(value);
    expect(await AsyncStorage.getItem(old)).toBeNull();
  }
});
it('does not overwrite current scope with legacy data and clears both to prevent resurrection', async () => {
  await AsyncStorage.setItem('@vt:active_driver_id', 'old');
  await AsyncStorage.setItem('@prayaan:active_driver_id', 'current');
  expect(await compatibleStorage.getItem('@prayaan:active_driver_id')).toBe(
    'current',
  );
  await compatibleStorage.removeItem('@prayaan:active_driver_id');
  expect(
    await compatibleStorage.getItem('@prayaan:active_driver_id'),
  ).toBeNull();
});
it('keeps the original queue when persistence fails', async () => {
  await AsyncStorage.setItem('@vt:v1:sync_queue', 'original');
  jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(Error('disk full'));
  await expect(
    compatibleStorage.getItem('@prayaan:v1:sync_queue'),
  ).resolves.toBe('original');
  expect(await AsyncStorage.getItem('@vt:v1:sync_queue')).toBe('original');
});

it('orders logout after an in-flight namespace copy so the old scope cannot resurrect', async () => {
  const key = '@prayaan:active_driver_id';
  await AsyncStorage.setItem('@vt:active_driver_id', 'driver-a');
  const persist = AsyncStorage.setItem.bind(AsyncStorage);
  let release!: () => void;
  let entered!: () => void;
  const started = new Promise<void>((resolve) => {
    entered = resolve;
  });
  const paused = new Promise<void>((resolve) => {
    release = resolve;
  });
  jest.spyOn(AsyncStorage, 'setItem').mockImplementationOnce(async (k, v) => {
    entered();
    await paused;
    return persist(k, v);
  });
  const migration = compatibleStorage.getItem(key);
  await started;
  const logout = compatibleStorage.removeItem(key);
  release();
  await migration;
  await logout;
  expect(await compatibleStorage.getItem(key)).toBeNull();
  expect(await AsyncStorage.getItem('@vt:active_driver_id')).toBeNull();
});

it('keeps a concurrent new partition write after the legacy read and retires its old alias', async () => {
  const key = '@prayaan:active_driver_id';
  await AsyncStorage.setItem('@vt:active_driver_id', 'driver-a');
  await Promise.all([
    compatibleStorage.getItem(key),
    compatibleStorage.setItem(key, 'driver-b'),
  ]);
  expect(await compatibleStorage.getItem(key)).toBe('driver-b');
  expect(await AsyncStorage.getItem('@vt:active_driver_id')).toBeNull();
});

it('attempts legacy cleanup when deleting the current namespace fails', async () => {
  await AsyncStorage.setItem('@vt:active_driver_id', 'driver-a');
  jest
    .spyOn(AsyncStorage, 'removeItem')
    .mockRejectedValueOnce(Error('one key failed'));
  await expect(
    compatibleStorage.removeItem('@prayaan:active_driver_id'),
  ).rejects.toThrow('one key failed');
  expect(await AsyncStorage.getItem('@vt:active_driver_id')).toBeNull();
});
