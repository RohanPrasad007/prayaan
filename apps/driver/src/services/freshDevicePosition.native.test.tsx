import { freshDevicePosition, GPS_FIX_TIMEOUT_MS } from './freshDevicePosition';
const fix = (
  latitude = 21.077878,
  longitude = 72.874464,
  timestamp = Date.now(),
) => ({ coords: { latitude, longitude, accuracy: 5.2 }, timestamp });
let callback: (point: any) => void, fail: (message: string) => void;
let remove: jest.Mock, watch: jest.Mock;
beforeEach(() => {
  jest.useFakeTimers();
  remove = jest.fn();
  watch = jest.fn(async (_options, onFix, onError) => {
    callback = onFix;
    fail = onError;
    return { remove };
  });
});
afterEach(() => jest.useRealTimers());
const start = () =>
  freshDevicePosition({
    Accuracy: { High: 4 },
    watchPositionAsync: watch,
  } as any);
it('activates high accuracy and returns the newly injected emulator position', async () => {
  const pending = start();
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  expect(watch).toHaveBeenCalledWith(
    expect.objectContaining({ accuracy: 4, distanceInterval: 0 }),
    expect.any(Function),
    expect.any(Function),
  );
  const position = fix();
  callback(position);
  expect(await pending).toBe(position);
  expect(remove).toHaveBeenCalledTimes(1);
});
it('ignores an old Bhiwandi fix, invalid accuracy and future timestamps until fresh Surat arrives', async () => {
  const pending = start();
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  callback(fix(19.302555, 73.058807, Date.now() - 30 * 60_000));
  callback(fix(19.302555, 73.058807, Date.now() - 1000));
  callback({ ...fix(), coords: { ...fix().coords, accuracy: null } });
  callback(fix(19, 73, Date.now() + 60_000));
  expect(remove).not.toHaveBeenCalled();
  const current = fix();
  callback(current);
  expect(await pending).toBe(current);
  expect(remove).toHaveBeenCalledTimes(1);
});
it('times out without returning stale location and cleans up the watch', async () => {
  const pending = start();
  const rejected = expect(pending).rejects.toThrow('no fresh GPS fix');
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  callback(fix(19, 73, Date.now() - 60_000));
  await jest.advanceTimersByTimeAsync(GPS_FIX_TIMEOUT_MS);
  await rejected;
  expect(remove).toHaveBeenCalledTimes(1);
});
it('removes late native registration after timeout', async () => {
  let register!: (value: any) => void;
  watch.mockImplementation(
    () =>
      new Promise((resolve) => {
        register = resolve;
      }),
  );
  const pending = start();
  const rejected = expect(pending).rejects.toThrow('no fresh GPS fix');
  await Promise.resolve();
  await jest.advanceTimersByTimeAsync(GPS_FIX_TIMEOUT_MS);
  await rejected;
  register({ remove });
  await Promise.resolve();
  await Promise.resolve();
  expect(remove).toHaveBeenCalledTimes(1);
});
it('handles a fix delivered before watch registration resolves', async () => {
  watch.mockImplementation(async (_options, onFix) => {
    onFix(fix());
    return { remove };
  });
  await start();
  await jest.advanceTimersByTimeAsync(0);
  expect(remove).toHaveBeenCalledTimes(1);
});
it('cleans up provider failures without reporting permission as disabled', async () => {
  const pending = start();
  const rejected = expect(pending).rejects.toThrow('Location is on');
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  fail('unavailable');
  await rejected;
  expect(remove).toHaveBeenCalledTimes(1);
});
