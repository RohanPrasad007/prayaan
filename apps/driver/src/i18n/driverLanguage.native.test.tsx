import { createDriverLanguageStore } from './driverLanguage';
import { driverMessages } from './messages';
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn(), setItem: jest.fn() },
}));
function storage() {
  return {
    getItem: jest.fn(async () => 'hi'),
    setItem: jest.fn(async () => {}),
  };
}
it('restores a supported preference, sharing one hydration request', async () => {
  const disk = storage(),
    useStore = createDriverLanguageStore(disk);
  await Promise.all([
    useStore.getState().hydrate(),
    useStore.getState().hydrate(),
  ]);
  expect(useStore.getState().language).toBe('hi');
  expect(disk.getItem).toHaveBeenCalledTimes(1);
});
it('restores and persists Kannada using the same Driver storage contract without an extra hydration read', async () => {
  const disk = storage();
  disk.getItem.mockResolvedValue('kn');
  const useStore = createDriverLanguageStore(disk);
  await Promise.all([
    useStore.getState().hydrate(),
    useStore.getState().hydrate(),
  ]);
  expect(useStore.getState()).toMatchObject({ language: 'kn', hydrated: true });
  expect(disk.getItem).toHaveBeenCalledTimes(1);
  await useStore.getState().setLanguage('hi');
  await useStore.getState().setLanguage('kn');
  expect(disk.setItem).toHaveBeenLastCalledWith('vt_driver_language', 'kn');
});
it('ignores invalid or unreadable preferences without blocking the app', async () => {
  const disk = storage();
  disk.getItem.mockResolvedValue('invalid');
  const useStore = createDriverLanguageStore(disk);
  await useStore.getState().hydrate();
  expect(useStore.getState()).toMatchObject({ language: 'en', hydrated: true });
  disk.getItem.mockRejectedValue(new Error('Unavailable'));
  const second = createDriverLanguageStore(disk);
  await second.getState().hydrate();
  expect(second.getState()).toMatchObject({ language: 'en', hydrated: true });
});
it('does not overwrite a new selection with a slow hydration response', async () => {
  let resolve!: (value: string) => void;
  const disk = storage();
  disk.getItem.mockReturnValue(
    new Promise<string>((r) => {
      resolve = r;
    }),
  );
  const useStore = createDriverLanguageStore(disk);
  const pending = useStore.getState().hydrate();
  await useStore.getState().setLanguage('en');
  resolve('hi');
  await pending;
  expect(useStore.getState().language).toBe('en');
});
it('keeps an explicit selection made before hydration when saving it failed', async () => {
  const disk = storage(),
    useStore = createDriverLanguageStore(disk);
  disk.setItem.mockRejectedValueOnce(new Error('Storage unavailable'));
  await useStore.getState().setLanguage('en');
  expect(useStore.getState().saveError).toBe(true);
  await useStore.getState().hydrate();
  expect(useStore.getState()).toMatchObject({
    language: 'en',
    hydrated: true,
    saveError: true,
  });
  expect(disk.getItem).not.toHaveBeenCalled();
});
it('orders rapid writes and reports a failed save with a retry', async () => {
  const disk = storage(),
    useStore = createDriverLanguageStore(disk);
  await Promise.all([
    useStore.getState().setLanguage('hi'),
    useStore.getState().setLanguage('en'),
  ]);
  expect(disk.setItem.mock.calls).toEqual([
    ['vt_driver_language', 'hi'],
    ['vt_driver_language', 'en'],
  ]);
  disk.setItem.mockRejectedValueOnce(new Error('Full'));
  await useStore.getState().setLanguage('hi');
  expect(useStore.getState().saveError).toBe(true);
  await useStore.getState().setLanguage('hi');
  expect(useStore.getState().saveError).toBe(false);
});
it('has a Hindi equivalent for every queue and next-step message', () => {
  const en = driverMessages('en'),
    hi = driverMessages('hi');
  expect(Object.keys(hi)).toEqual(Object.keys(en));
  for (const value of Object.values(hi))
    expect(value.trim().length).toBeGreaterThan(0);
  expect(hi.pickupAction).not.toBe(en.pickupAction);
});
