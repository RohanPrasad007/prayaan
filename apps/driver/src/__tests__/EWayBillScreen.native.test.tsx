import React from 'react';
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import EWayBillScreen from '../../app/(app)/trip/eway-bill';
import { loadTripEway, partyEvidenceUrl } from '@/src/services/partyEway';
import { Linking } from 'react-native';
const mockBack = jest.fn();
const mockDriver = { driverId: 'driver' };
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack }),
  useLocalSearchParams: () => ({ tripId: 'trip' }),
  useFocusEffect: (fn: any) => jest.requireActual('react').useEffect(fn, [fn]),
}));
jest.mock('@/src/stores/useAuthStore', () => {
  const useAuthStore = (s: any) => s({ driver: mockDriver });
  useAuthStore.getState = () => ({ driver: mockDriver });
  return { useAuthStore };
});
jest.mock('@/src/services/partyEway', () => ({
  loadTripEway: jest.fn(),
  partyEvidenceUrl: jest.fn(),
  ewayStatus: () => 'EWAY_REQUIRED — independent review required',
}));
jest.mock('@/src/components', () => {
  const { View, Text, TouchableOpacity } = jest.requireActual('react-native');
  const Frame = ({ children, header, title, subtitle }: any) => (
    <View>
      {header}
      <Text>{title}</Text>
      <Text>{subtitle}</Text>
      {children}
    </View>
  );
  return {
    ScreenWrapper: Frame,
    Header: Frame,
    Card: Frame,
    LoadingIndicator: () => null,
    Button: ({ title, onPress, disabled }: any) => (
      <TouchableOpacity
        accessibilityRole="button"
        disabled={disabled}
        onPress={onPress}
      >
        <Text>{title}</Text>
      </TouchableOpacity>
    ),
  };
});
const data = {
  tripId: 'trip',
  manualReviewReady: false,
  vehicleNumber: 'MH01AB1234',
  consignments: [
    {
      id: 'consignment',
      ref: 'CON-1',
      evidence: {
        decision: { applicability: 'REQUIRED', version: 1 },
        bills: [
          {
            id: 'bill',
            decision_version: 1,
            bill_number: '123456789012',
            vehicle_number: 'MH01AB1234',
            valid_until: '2099-01-01',
            status: 'PARTY_SUPPLIED',
          },
        ],
      },
    },
  ],
};
beforeEach(() => {
  jest.clearAllMocks();
  (loadTripEway as jest.Mock).mockResolvedValue(data);
});
it('shows party evidence, manual review guidance and opens a newly authorized private URL', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  (partyEvidenceUrl as jest.Mock).mockResolvedValue(
    'https://private.test/evidence',
  );
  await render(<EWayBillScreen />);
  await waitFor(() =>
    expect(screen.getByText('Consignment CON-1')).toBeTruthy(),
  );
  expect(screen.getByText(/not government verification/)).toBeTruthy();
  expect(screen.getByText(/MANUAL_DOCUMENT_REVIEW_REQUIRED/)).toBeTruthy();
  await fireEvent.press(screen.getByText('OPEN PARTY EVIDENCE CON-1'));
  await waitFor(() =>
    expect(open).toHaveBeenCalledWith('https://private.test/evidence'),
  );
  expect(partyEvidenceUrl).toHaveBeenCalledWith('trip', 'consignment', 'bill');
});
it('clears the previous evidence after offline refresh and allows retry', async () => {
  await render(<EWayBillScreen />);
  await waitFor(() =>
    expect(screen.getByText('Consignment CON-1')).toBeTruthy(),
  );
  (loadTripEway as jest.Mock).mockRejectedValueOnce(new TypeError('Offline'));
  await fireEvent.press(screen.getByText('REFRESH EVIDENCE'));
  await waitFor(() =>
    expect(screen.getByText('Evidence unavailable: Offline')).toBeTruthy(),
  );
  expect(screen.queryByText('Consignment CON-1')).toBeNull();
  await fireEvent.press(screen.getByText('REFRESH EVIDENCE'));
  await waitFor(() =>
    expect(screen.getByText('Consignment CON-1')).toBeTruthy(),
  );
});
