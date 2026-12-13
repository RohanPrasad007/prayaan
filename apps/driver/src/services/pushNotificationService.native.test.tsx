import AsyncStorage from '@react-native-async-storage/async-storage';
import { PushNotificationService } from './pushNotificationService';
import { PermissionService } from './permissionService';
import { mobileApi } from './api/apiClient';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('./api/apiClient', () => ({
  mobileApi: {
    put: jest.fn(),
    delete: jest.fn(),
    getSessionGeneration: () => 0,
    assertSessionGeneration: () => {},
  },
}));

const mockGetPermissionsAsync = jest.fn();
const mockRequestPermissionsAsync = jest.fn();
const mockGetExpoPushTokenAsync = jest.fn();
const mockSetNotificationHandler = jest.fn();
const mockSetNotificationChannelAsync = jest.fn();

jest.mock('expo-notifications', () => ({
  getPermissionsAsync: (...args: any[]) => mockGetPermissionsAsync(...args),
  requestPermissionsAsync: (...args: any[]) =>
    mockRequestPermissionsAsync(...args),
  getExpoPushTokenAsync: (...args: any[]) => mockGetExpoPushTokenAsync(...args),
  setNotificationHandler: (...args: any[]) =>
    mockSetNotificationHandler(...args),
  setNotificationChannelAsync: (...args: any[]) =>
    mockSetNotificationChannelAsync(...args),
  AndroidImportance: { HIGH: 4 },
}));

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
});

it('registers real Expo push token when notification permission is granted', async () => {
  mockGetPermissionsAsync.mockResolvedValueOnce({ status: 'granted' });
  mockGetExpoPushTokenAsync.mockResolvedValueOnce({
    data: 'ExponentPushToken[real-android-token]',
  });
  (mobileApi.put as jest.Mock).mockResolvedValueOnce({});

  const registered = await PushNotificationService.registerDevice();

  expect(registered).toBe(true);
  expect(mockSetNotificationHandler).toHaveBeenCalledTimes(1);
  expect(mobileApi.put).toHaveBeenCalledWith(
    expect.stringMatching(/^\/api\/v1\/driver\/push-devices\/.+$/),
    expect.objectContaining({
      expoPushToken: 'ExponentPushToken[real-android-token]',
    }),
  );
});

it('does not register a synthetic fallback token when notification permission is denied', async () => {
  mockGetPermissionsAsync.mockResolvedValueOnce({ status: 'undetermined' });
  mockRequestPermissionsAsync.mockResolvedValueOnce({ status: 'denied' });

  const registered = await PushNotificationService.registerDevice();

  expect(registered).toBe(false);
  expect(mockGetExpoPushTokenAsync).not.toHaveBeenCalled();
  expect(mobileApi.put).not.toHaveBeenCalled();
});

it('checks and requests real OS notification permissions via PermissionService', async () => {
  mockGetPermissionsAsync.mockResolvedValueOnce({ status: 'denied' });
  expect(await PermissionService.checkPermission('notifications')).toBe(
    'denied',
  );

  mockRequestPermissionsAsync.mockResolvedValueOnce({ status: 'granted' });
  expect(await PermissionService.requestPermission('notifications')).toEqual({
    success: true,
    data: 'granted',
  });
});
