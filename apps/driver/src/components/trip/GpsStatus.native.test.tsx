import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { GpsStatus } from './GpsStatus';
import { useDriverLanguage } from '@/src/i18n/driverLanguage';
const point = {
  tripId: 'trip',
  latitude: 21,
  longitude: 73,
  accuracyMeters: 1800,
  capturedAt: '2026-12-14T10:00:00Z',
};
beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2026-12-14T10:06:00Z'));
  useDriverLanguage.setState({ language: 'en' });
});
afterEach(() => jest.useRealTimers());
it('separates a stale coarse observation from pending upload and preserves its capture time', async () => {
  await render(<GpsStatus point={point} phase="queued" permission />);
  expect(screen.getByText('Fix captured: 2026-12-14T10:00:00Z')).toBeTruthy();
  expect(screen.getByText('Fix age: 360 seconds')).toBeTruthy();
  expect(screen.getByText('Reported accuracy: ±1800 m')).toBeTruthy();
  expect(screen.getByText(/This observation is stale/)).toBeTruthy();
  expect(screen.queryByText('GPS uploaded to Fleet')).toBeNull();
});
it('permission alone is not a fix or upload confirmation', async () => {
  await render(<GpsStatus phase="acquiring" permission />);
  expect(screen.getByText('Waiting for a fresh device fix')).toBeTruthy();
  expect(screen.getByText(/No valid GPS observation/)).toBeTruthy();
  expect(screen.queryByText('GPS uploaded to Fleet')).toBeNull();
});
it('does not restore a success label during a failed retry', async () => {
  const view = await render(<GpsStatus point={point} phase="uploaded" />);
  expect(screen.getByText('GPS uploaded to Fleet')).toBeTruthy();
  await view.rerender(<GpsStatus point={point} phase="failed" />);
  expect(screen.queryByText('GPS uploaded to Fleet')).toBeNull();
  expect(screen.getByText('GPS update not confirmed')).toBeTruthy();
});
it.each(['en', 'hi', 'kn'] as const)(
  'keeps original capture values while translating %s state copy',
  async (language) => {
    useDriverLanguage.setState({ language });
    await render(
      <GpsStatus point={{ ...point, isSimulated: true }} phase="uploading" />,
    );
    expect(screen.getByText(/2026-12-14T10:00:00Z/)).toBeTruthy();
    expect(screen.getByText(/1800/)).toBeTruthy();
    if (language !== 'en')
      expect(screen.queryByText('GPS fix captured · uploading')).toBeNull();
  },
);
