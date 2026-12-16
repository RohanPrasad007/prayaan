import React from 'react';
import { act, render, screen, fireEvent } from '@testing-library/react-native';
import Home from '../../app/(app)/(tabs)/index';
import SignIn from '../../app/(auth)/sign-in';
import { useDriverLanguage } from './driverLanguage';
import { driverRepository, authRepository } from '@/src/repositories';

const mockDriver = {
  driverId: 'driver-localized',
  fullName: 'Save Transport Name',
  kycStatus: 'pending',
  dutyStatus: 'active',
  fleetOwnerName: 'Mumbai Transport Records',
};
const mockRequest = jest.fn();
jest.mock(
  'lucide-react-native',
  () => new Proxy({}, { get: () => () => null }),
);
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
  useFocusEffect: (effect: () => void) =>
    jest.requireActual('react').useEffect(effect, [effect]),
}));
jest.mock('@/src/stores/useAuthStore', () => {
  const store = (select: any) =>
    select({ driver: mockDriver, updateDutyStatus: jest.fn() });
  store.getState = () => ({ driver: mockDriver, requestOTP: mockRequest });
  return { useAuthStore: store };
});
jest.mock('@/src/repositories', () => ({
  driverRepository: {
    getDriverProfile: jest.fn(async () => ({
      success: true,
      data: mockDriver,
    })),
  },
  tripRepository: {
    getActiveTrip: jest.fn(async () => ({ success: true, data: null })),
  },
  shipmentRepository: {
    getAssignedShipments: jest.fn(async () => ({ success: true, data: [] })),
  },
  notificationRepository: {
    getNotifications: jest.fn(async () => ({ success: true, data: [] })),
  },
  authRepository: { requestOTP: jest.fn() },
}));
jest.mock('@/src/components/layout/ScreenWrapper', () => ({
  ScreenWrapper: ({ children, header }: any) => {
    const { View } = jest.requireActual('react-native');
    return (
      <View>
        {header}
        {children}
      </View>
    );
  },
}));
jest.mock('@/src/components/ui/PrayaanBrand', () => ({
  PrayaanLogoMark: () => null,
}));
jest.mock('@/src/components', () => {
  const { View, Text, Pressable } = jest.requireActual('react-native');
  const Frame = ({
    children,
    header,
    title,
    subtitle,
    label,
    message,
  }: any) => (
    <View>
      {header}
      {[title, subtitle, label, message].filter(Boolean).map((v, i) => (
        <Text key={i}>{v}</Text>
      ))}
      {children}
    </View>
  );
  return {
    ScreenWrapper: Frame,
    Header: Frame,
    Card: Frame,
    Badge: Frame,
    ErrorState: Frame,
    LoadingIndicator: Frame,
    PrayaanLogoMark: () => null,
    AgriLandscapeBanner: () => null,
    Button: ({ title, onPress }: any) => (
      <Pressable onPress={onPress}>
        <Text>{title}</Text>
      </Pressable>
    ),
  };
});
beforeEach(() => {
  jest.clearAllMocks();
  useDriverLanguage.setState({
    language: 'en',
    hydrated: true,
    saveError: false,
  });
});
afterEach(() =>
  useDriverLanguage.setState({
    language: 'en',
    hydrated: true,
    saveError: false,
  }),
);
it('renders the actual dashboard greeting, KYC and standby in Hindi and switches back without reloading account data', async () => {
  await act(() => useDriverLanguage.setState({ language: 'hi' }));
  await render(<Home />);
  await screen.findByText('अभी कोई काम नहीं सौंपा गया');
  expect(screen.getByText('Save Transport Name')).toBeTruthy();
  expect(screen.getByText('Mumbai Transport Records')).toBeTruthy();
  expect(screen.getAllByText(/स्वीकृत ड्राइवर प्रोफ़ाइल/).length).toBeGreaterThan(0);
  expect(
    screen.getByText(/(?:सुप्रभात|नमस्कार|शुभ संध्या|रात्रि शिफ़्ट), Save/),
  ).toBeTruthy();
  expect(driverRepository.getDriverProfile).toHaveBeenCalledTimes(1);
  await act(() => useDriverLanguage.getState().setLanguage('en'));
  await screen.findByText('No Work Currently Assigned');
  expect(driverRepository.getDriverProfile).toHaveBeenCalledTimes(1);
});
it('offers language before login and preserves the email draft without sending an OTP on language selection', async () => {
  await render(<SignIn />);
  await fireEvent.changeText(
    screen.getByPlaceholderText('driver@example.com'),
    'controlled@example.test',
  );
  await fireEvent.press(screen.getByRole('radio', { name: 'हिन्दी' }));
  expect(screen.getByText('पंजीकृत ईमेल पता')).toBeTruthy();
  expect(screen.getByDisplayValue('controlled@example.test')).toBeTruthy();
  expect(screen.getByText('ईमेल कोड भेजें')).toBeTruthy();
  expect(authRepository.requestOTP).not.toHaveBeenCalled();
  expect(mockRequest).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('radio', { name: 'English' }));
  expect(screen.getByDisplayValue('controlled@example.test')).toBeTruthy();
  expect(screen.getByText('Registered Email Address')).toBeTruthy();
});
