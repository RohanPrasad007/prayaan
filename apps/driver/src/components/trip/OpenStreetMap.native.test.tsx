import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { OpenStreetMap } from './OpenStreetMap';
jest.mock('react-native-webview', () => ({
  WebView: (props: any) => {
    const { View } = require('react-native');
    return <View {...props} testID="gps-map" />;
  },
}));
it('a map tile failure leaves the genuine GPS observation available and retry does not upload GPS', async () => {
  const refresh = jest.fn();
  await render(
    <OpenStreetMap
      origin={{ city: 'Pickup' } as any}
      destination={{ city: 'Delivery' } as any}
      currentLocation={{
        tripId: 'trip',
        latitude: 21,
        longitude: 73,
        accuracyMeters: 5,
        capturedAt: '2026-12-14T10:00:00Z',
      }}
      onRefreshLocation={refresh}
    />,
  );
  await fireEvent(screen.getByTestId('gps-map'), 'message', {
    nativeEvent: { data: 'map-error' },
  });
  expect(screen.getByText(/Last GPS fix: 2026-12-14T10:00:00Z/)).toBeTruthy();
  expect(
    screen.getByText(/Map loading and GPS upload are separate/),
  ).toBeTruthy();
  await fireEvent.press(screen.getByText('Retry map'));
  expect(screen.getByTestId('gps-map')).toBeTruthy();
  expect(refresh).not.toHaveBeenCalled();
});
