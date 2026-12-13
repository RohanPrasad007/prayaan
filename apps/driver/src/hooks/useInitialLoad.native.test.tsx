import { act, renderHook } from '@testing-library/react-native';
import { useInitialLoad } from './useInitialLoad';

afterEach(() => {
  jest.useRealTimers();
});

it('starts loading after commit and cancels a pending load on unmount', async () => {
  jest.useFakeTimers();
  const load = jest.fn();
  const first = await renderHook(() => useInitialLoad(load));
  expect(load).not.toHaveBeenCalled();
  await act(async () => {
    jest.runOnlyPendingTimers();
  });
  expect(load).toHaveBeenCalledTimes(1);
  await first.unmount();

  const secondLoad = jest.fn();
  const second = await renderHook(() => useInitialLoad(secondLoad));
  await second.unmount();
  await act(async () => {
    jest.runOnlyPendingTimers();
  });
  expect(secondLoad).not.toHaveBeenCalled();
});

it('runs only the latest load when screen parameters change before startup', async () => {
  jest.useFakeTimers();
  const oldLoad = jest.fn();
  const newLoad = jest.fn();
  const screen = await renderHook<void, { load: () => void }>(
    ({ load }) => useInitialLoad(load),
    {
      initialProps: { load: oldLoad },
    },
  );
  await screen.rerender({ load: newLoad });
  await act(async () => {
    jest.runOnlyPendingTimers();
  });
  expect(oldLoad).not.toHaveBeenCalled();
  expect(newLoad).toHaveBeenCalledTimes(1);
  await screen.unmount();
});
