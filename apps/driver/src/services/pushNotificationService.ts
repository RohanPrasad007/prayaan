import AsyncStorage from '@/src/storage/compatible-storage';
import { mobileApi } from './api/apiClient';

const STORAGE_KEY_DEVICE_ID = 'prayaan_driver_device_uuid';
const DEFAULT_EAS_PROJECT_ID = '8c33a3ea-db96-4233-b618-6110e81cd7c3';

function isNodeEnvironment(): boolean {
  return (
    typeof process !== 'undefined' &&
    Boolean(process.versions?.node) &&
    !process.env.JEST_WORKER_ID
  );
}

function resolvePlatform(): 'IOS' | 'ANDROID' | 'EXPO' {
  try {
    // Dynamic require so node / test runners without React Native bundle don't fail
    const rn = require('react-native');
    if (rn?.Platform?.OS === 'ios') return 'IOS';
    if (rn?.Platform?.OS === 'android') return 'ANDROID';
  } catch {
    // fallback
  }
  return 'EXPO';
}

function generateUuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export class PushNotificationService {
  private static async getOrCreateDeviceId(): Promise<string> {
    try {
      let id = await AsyncStorage.getItem(STORAGE_KEY_DEVICE_ID);
      if (!id) {
        id = generateUuid();
        await AsyncStorage.setItem(STORAGE_KEY_DEVICE_ID, id);
      }
      return id;
    } catch {
      return generateUuid();
    }
  }

  /**
   * Configures foreground notification presentation and Android channel.
   */
  static async configureForegroundHandler(): Promise<void> {
    try {
      const Notifications = require('expo-notifications');
      if (Notifications?.setNotificationHandler) {
        Notifications.setNotificationHandler({
          handleNotification: async () => ({
            shouldShowBanner: true,
            shouldShowList: true,
            shouldPlaySound: true,
            shouldSetBadge: true,
          }),
        });
      }
      if (
        resolvePlatform() === 'ANDROID' &&
        Notifications?.setNotificationChannelAsync
      ) {
        await Notifications.setNotificationChannelAsync('default', {
          name: 'Default',
          importance: Notifications.AndroidImportance?.HIGH ?? 4,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#165B33',
        });
      }
    } catch {
      // Ignore in environments without native notifications module
    }
  }

  private static async resolveExpoPushToken(): Promise<string | null> {
    const Notifications = require('expo-notifications');
    if (
      !Notifications?.getPermissionsAsync ||
      !Notifications?.requestPermissionsAsync ||
      !Notifications?.getExpoPushTokenAsync
    ) {
      return null;
    }

    await this.configureForegroundHandler();

    const existing = await Notifications.getPermissionsAsync();
    let finalStatus = existing?.status;
    if (finalStatus !== 'granted') {
      const requested = await Notifications.requestPermissionsAsync();
      finalStatus = requested?.status;
    }
    if (finalStatus !== 'granted') {
      return null;
    }

    let projectId = DEFAULT_EAS_PROJECT_ID;
    try {
      const Constants = require('expo-constants')?.default;
      projectId =
        Constants?.expoConfig?.extra?.eas?.projectId ??
        Constants?.easConfig?.projectId ??
        DEFAULT_EAS_PROJECT_ID;
    } catch {
      // Use fallback EAS project ID from app.json
    }

    const tokenRes = await Notifications.getExpoPushTokenAsync({ projectId });
    return typeof tokenRes?.data === 'string' && tokenRes.data.length > 0
      ? tokenRes.data
      : null;
  }

  /**
   * Registers the driver's device and real Expo push token with the backend.
   * Matches PUT /api/v1/driver/push-devices/:deviceId
   */
  static async registerDevice(token?: string): Promise<boolean> {
    const generation = mobileApi.getSessionGeneration();
    try {
      if (isNodeEnvironment()) {
        return false;
      }
      const expoPushToken = token || (await this.resolveExpoPushToken());
      if (!expoPushToken) {
        return false;
      }
      const deviceId = await this.getOrCreateDeviceId();
      const platform = resolvePlatform();
      mobileApi.assertSessionGeneration(generation);

      await mobileApi.put(`/api/v1/driver/push-devices/${deviceId}`, {
        expoPushToken,
        platform,
      });
      return true;
    } catch {
      // Non-blocking notification registration
      return false;
    }
  }

  /**
   * Revokes the driver's device registration on logout.
   * Matches DELETE /api/v1/driver/push-devices/:deviceId
   */
  static async unregisterDevice(): Promise<void> {
    const generation = mobileApi.getSessionGeneration();
    try {
      if (isNodeEnvironment()) {
        return;
      }
      const deviceId = await AsyncStorage.getItem(STORAGE_KEY_DEVICE_ID);
      if (deviceId) {
        mobileApi.assertSessionGeneration(generation);
        await mobileApi.delete(`/api/v1/driver/push-devices/${deviceId}`);
      }
    } catch {
      // Best-effort cleanup
    }
  }
}
