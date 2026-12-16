import React from 'react';
import { Alert, Linking } from 'react-native';
import {
  render,
  screen,
  fireEvent,
  waitFor,
  act,
} from '@testing-library/react-native';
import SOS from '../../app/(app)/sos';
import Report from '../../app/(app)/incident/report';
import {
  tripRepository,
  incidentRepository,
  evidenceRepository,
} from '@/src/repositories';
import { mobileApi } from '@/src/services/api';
let mockParams = { tripId: 'trip' };
const mockRouter = { back: jest.fn(), push: jest.fn(), replace: jest.fn() };
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
}));
jest.mock(
  'lucide-react-native',
  () => new Proxy({}, { get: () => () => null }),
);
jest.mock('@/src/components/trip/TripLocationContext', () => ({
  TripLocationContext: () => null,
}));
jest.mock('@/src/stores/useAuthStore', () => {
  const state = {
    driver: { driverId: 'driver', fullName: 'QA Driver' },
    resolutionStatus: 'resolved',
  };
  const useAuthStore = (select: any) => select(state);
  useAuthStore.getState = () => state;
  return { useAuthStore };
});
jest.mock('@/src/services/api', () => ({
  mobileApi: { post: jest.fn() },
  generateIdempotencyKey: () => 'sos-retry-key',
}));
jest.mock('@/src/services/locationService', () => ({
  LocationService: { getCurrentPosition: async () => ({ success: false }) },
}));
jest.mock('expo-image-picker', () => ({
  requestMediaLibraryPermissionsAsync: async () => ({ granted: true }),
  launchImageLibraryAsync: async () => ({
    canceled: false,
    assets: [{ uri: 'file:///incident.jpg' }],
  }),
}));
jest.mock('@/src/repositories', () => ({
  tripRepository: {
    getTripById: jest.fn(),
    getActiveTrip: jest.fn(),
    getTripHistory: jest.fn(),
  },
  incidentRepository: { reportIncident: jest.fn() },
  evidenceRepository: { saveEvidencePhoto: jest.fn() },
}));
jest.mock('@/src/components', () => {
  const { View, Text, TouchableOpacity } = jest.requireActual('react-native');
  const Frame = ({ children, header, title, message, label }: any) => (
    <View>
      {header}
      <Text>{title || message || label}</Text>
      {children}
    </View>
  );
  return {
    ScreenWrapper: Frame,
    Header: Frame,
    Card: Frame,
    LoadingIndicator: Frame,
    ErrorState: Frame,
    Button: ({ title, onPress, disabled }: any) => (
      <TouchableOpacity onPress={onPress} disabled={disabled}>
        <Text>{title}</Text>
      </TouchableOpacity>
    ),
  };
});
beforeEach(() => {
  jest.clearAllMocks();
  mockParams = { tripId: 'trip' };
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  (tripRepository.getTripById as jest.Mock).mockResolvedValue({
    success: true,
    data: {
      tripId: 'trip',
      origin: { city: 'Sachin' },
      destination: { city: 'Vadodara' },
      vehicleId: 'vehicle',
      lastLocation: null,
    },
  });
  (incidentRepository.reportIncident as jest.Mock).mockResolvedValue({
    success: true,
    data: { incidentId: 'incident', syncStatus: 'confirmed' },
  });
});
it('opens only the dialer without sending a Fleet alert or promising dispatch', async () => {
  await render(<SOS />);
  await fireEvent.press(screen.getByText('OPEN DIALER FOR 112'));
  expect(Linking.openURL).toHaveBeenCalledWith('tel:112');
  expect(mobileApi.post).not.toHaveBeenCalled();
  expect(screen.getByText(/does not dispatch police/)).toBeTruthy();
});
async function confirmFleet() {
  const call = (Alert.alert as jest.Mock).mock.calls
    .filter(([title]) => title === 'Send urgent fleet alert?')
    .pop();
  expect(call).toBeTruthy();
  await act(async () => {
    await call[2][1].onPress();
  });
}
it('retains visible failure and retries the same alert key/body before claiming server receipt', async () => {
  (mobileApi.post as jest.Mock)
    .mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValue({
      recordedAt: '2026-12-14T12:00:00Z',
      recipientCount: 1,
    });
  await render(<SOS />);
  await waitFor(() => expect(tripRepository.getTripById).toHaveBeenCalled());
  await fireEvent.press(screen.getByText('SEND FLEET SOS ALERT'));
  await confirmFleet();
  await screen.findByText('Fleet alert not sent');
  expect(
    screen.getByText(
      'No fresh GPS. The alert can still be sent without a current position.',
    ),
  ).toBeTruthy();
  await fireEvent.press(screen.getByText('SEND FLEET SOS ALERT'));
  await confirmFleet();
  await screen.findByText(/Fleet inbox alert recorded/);
  const calls = (mobileApi.post as jest.Mock).mock.calls;
  expect(calls).toHaveLength(2);
  expect(calls[0]).toEqual(calls[1]);
  expect(calls[1][1]).toEqual({ tripId: 'trip', location: undefined });
  expect(screen.queryByText('SEND FLEET SOS ALERT')).toBeNull();
  expect(Linking.openURL).not.toHaveBeenCalled();
});
it('does not substitute another trip when the explicitly selected incident trip cannot load', async () => {
  (tripRepository.getTripById as jest.Mock).mockResolvedValue({
    success: false,
    error: { message: 'Denied' },
  });
  await render(<Report />);
  await screen.findByText(
    'Selected trip is unavailable. Refresh its details before reporting an incident.',
  );
  expect(tripRepository.getActiveTrip).not.toHaveBeenCalled();
  expect(tripRepository.getTripHistory).not.toHaveBeenCalled();
  expect(incidentRepository.reportIncident).not.toHaveBeenCalled();
});
it('retains incident input on pending photo upload and shows a saved receipt without another submit', async () => {
  (evidenceRepository.saveEvidencePhoto as jest.Mock)
    .mockResolvedValueOnce({
      success: true,
      data: { evidenceId: 'photo', syncStatus: 'local' },
    })
    .mockResolvedValue({
      success: true,
      data: { evidenceId: 'photo', syncStatus: 'confirmed' },
    });
  await render(<Report />);
  await fireEvent.changeText(
    await screen.findByLabelText('Incident description'),
    'QA tyre issue at booked gate',
  );
  await fireEvent.press(screen.getByText('GALLERY'));
  await fireEvent.press(screen.getByText('SUBMIT INCIDENT REPORT →'));
  await screen.findByText(
    'Attached photos must finish uploading before this report can be sent.',
  );
  expect(screen.getByLabelText('Incident description')).toHaveProp(
    'value',
    'QA tyre issue at booked gate',
  );
  expect(incidentRepository.reportIncident).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText('SUBMIT INCIDENT REPORT →'));
  await screen.findByText('View Incident Status');
  expect(incidentRepository.reportIncident).toHaveBeenCalledTimes(1);
  expect(screen.queryByText('SUBMIT INCIDENT REPORT →')).toBeNull();
  expect(incidentRepository.reportIncident).toHaveBeenCalledWith({
    tripId: 'trip',
    category: 'breakdown',
    description: 'QA tyre issue at booked gate',
    evidenceIds: ['photo'],
  });
});

it('clears the previous SOS receipt when a different trip is selected', async () => {
  (mobileApi.post as jest.Mock).mockResolvedValue({
    recordedAt: '2026-12-14T12:00:00Z',
    recipientCount: 1,
  });
  const view = await render(<SOS />);
  await fireEvent.press(screen.getByText('SEND FLEET SOS ALERT'));
  await confirmFleet();
  await screen.findByText(/Fleet inbox alert recorded/);
  mockParams = { tripId: 'next-trip' };
  (tripRepository.getTripById as jest.Mock).mockResolvedValue({
    success: true,
    data: { tripId: 'next-trip', origin: {}, destination: {} },
  });
  await view.rerender(<SOS />);
  await screen.findByText('SEND FLEET SOS ALERT');
  expect(screen.queryByText(/Fleet inbox alert recorded/)).toBeNull();
  expect(mobileApi.post).toHaveBeenCalledTimes(1);
});
