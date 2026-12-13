/**
 * Centralized Hardware Permission Service (Version 5.3 - D03 & D22)
 * Manages Location, Camera, Photo Library, and Notification permissions
 * with graceful fallbacks and zero crash risk across all platforms.
 */
import { type Result, createSuccess, createError } from '@/src/models/common';

function getReactNative() {
  try {
    return require('react-native');
  } catch {
    return {
      Platform: { OS: 'web' },
      Linking: {
        openSettings: async () => {},
      },
    };
  }
}

export type AppPermissionType =
  'location' | 'camera' | 'media_library' | 'notifications';
export type PermissionState =
  'granted' | 'denied' | 'undetermined' | 'unavailable';

export interface PermissionPrimerInfo {
  type: AppPermissionType;
  title: string;
  purpose: string;
  whyNeeded: string;
  fallbackAdvice: string;
  iconName: string;
}

const PRIMER_METADATA: Record<AppPermissionType, PermissionPrimerInfo> = {
  location: {
    type: 'location',
    title: 'Corridor Highway GPS & Tracking',
    purpose:
      'Captures authentic highway telematics and arrival milestones at terminal checkposts.',
    whyNeeded:
      'Live location sharing requires device permission. The app never fabricates telemetry.',
    fallbackAdvice:
      'If denied, manual check-in and existing paper records remain available. Server readiness and evidence checks still apply.',
    iconName: 'Navigation',
  },
  camera: {
    type: 'camera',
    title: 'Camera Proof & Weighbridge Capture',
    purpose:
      'Allows in-cab photo capture of physical tare slips, bolt seal tags, and cargo damage.',
    whyNeeded:
      'Disputes and weighbridge tare validation require photographic documentation directly from the trailer.',
    fallbackAdvice:
      'If denied, required in-app photos remain blocked. Enable access or ask Fleet for the authorized recovery process.',
    iconName: 'Camera',
  },
  media_library: {
    type: 'media_library',
    title: 'Photo Library & Document Storage',
    purpose:
      'Permits selecting previously saved invoice scans and gate pass receipts from device storage.',
    whyNeeded:
      'Enables attaching pre-saved transit documentation to incident reports and dispute dossiers.',
    fallbackAdvice:
      'If denied, use permitted camera capture or contact Fleet; required evidence and server checks still apply.',
    iconName: 'Image',
  },
  notifications: {
    type: 'notifications',
    title: 'High-Priority Dispatch Alerts',
    purpose:
      'Allows enabled trip and dispatch notifications. Permission alone does not configure push delivery.',
    whyNeeded:
      'Ensures urgent operational adjustments reach the driver promptly during highway transit.',
    fallbackAdvice:
      'If denied, the driver must periodically review the in-cab Alerts tab for dispatch updates.',
    iconName: 'Bell',
  },
};

export class PermissionService {
  /**
   * Returns primer explanation metadata for a given capability.
   */
  static getPrimer(type: AppPermissionType): PermissionPrimerInfo {
    return PRIMER_METADATA[type];
  }

  /**
   * Checks current permission status without prompting the OS.
   */
  static async checkPermission(
    type: AppPermissionType,
  ): Promise<PermissionState> {
    try {
      if (type === 'location') {
        const Location = require('expo-location');
        if (!Location?.getForegroundPermissionsAsync) return 'unavailable';
        const res = await Location.getForegroundPermissionsAsync();
        return res.status === 'granted'
          ? 'granted'
          : res.status === 'denied'
            ? 'denied'
            : 'undetermined';
      }

      if (type === 'camera') {
        const ImagePicker = require('expo-image-picker');
        if (!ImagePicker?.getCameraPermissionsAsync) return 'unavailable';
        const res = await ImagePicker.getCameraPermissionsAsync();
        return res.status === 'granted'
          ? 'granted'
          : res.status === 'denied'
            ? 'denied'
            : 'undetermined';
      }

      if (type === 'media_library') {
        const ImagePicker = require('expo-image-picker');
        if (!ImagePicker?.getMediaLibraryPermissionsAsync) return 'unavailable';
        const res = await ImagePicker.getMediaLibraryPermissionsAsync();
        return res.status === 'granted'
          ? 'granted'
          : res.status === 'denied'
            ? 'denied'
            : 'undetermined';
      }

      if (type === 'notifications') {
        const Notifications = require('expo-notifications');
        if (!Notifications?.getPermissionsAsync) return 'unavailable';
        const res = await Notifications.getPermissionsAsync();
        return res.status === 'granted'
          ? 'granted'
          : res.status === 'denied'
            ? 'denied'
            : 'undetermined';
      }

      return 'undetermined';
    } catch {
      return 'unavailable';
    }
  }

  /**
   * Requests OS permission with fail-safe error handling.
   */
  static async requestPermission(
    type: AppPermissionType,
  ): Promise<Result<PermissionState>> {
    try {
      if (type === 'location') {
        const Location = require('expo-location');
        if (!Location?.requestForegroundPermissionsAsync) {
          return createError(
            'ERR_MODULE_UNAVAILABLE',
            'Location module unavailable.',
          );
        }
        const res = await Location.requestForegroundPermissionsAsync();
        const state: PermissionState =
          res.status === 'granted' ? 'granted' : 'denied';
        return createSuccess(state);
      }

      if (type === 'camera') {
        const ImagePicker = require('expo-image-picker');
        if (!ImagePicker?.requestCameraPermissionsAsync) {
          return createError(
            'ERR_MODULE_UNAVAILABLE',
            'Camera module unavailable.',
          );
        }
        const res = await ImagePicker.requestCameraPermissionsAsync();
        const state: PermissionState =
          res.status === 'granted' ? 'granted' : 'denied';
        return createSuccess(state);
      }

      if (type === 'media_library') {
        const ImagePicker = require('expo-image-picker');
        if (!ImagePicker?.requestMediaLibraryPermissionsAsync) {
          return createError(
            'ERR_MODULE_UNAVAILABLE',
            'Media library module unavailable.',
          );
        }
        const res = await ImagePicker.requestMediaLibraryPermissionsAsync();
        const state: PermissionState =
          res.status === 'granted' ? 'granted' : 'denied';
        return createSuccess(state);
      }

      if (type === 'notifications') {
        const Notifications = require('expo-notifications');
        if (!Notifications?.requestPermissionsAsync) {
          return createError(
            'ERR_MODULE_UNAVAILABLE',
            'Notifications module unavailable.',
          );
        }
        const res = await Notifications.requestPermissionsAsync();
        const state: PermissionState =
          res.status === 'granted' ? 'granted' : 'denied';
        return createSuccess(state);
      }

      return createSuccess('undetermined');
    } catch (err: any) {
      return createError(
        'ERR_PERMISSION_REQUEST_FAILED',
        err?.message || 'Failed to request permission.',
      );
    }
  }

  /**
   * Evaluates all 4 capabilities in parallel.
   */
  static async getAllStatuses(): Promise<
    Record<AppPermissionType, PermissionState>
  > {
    const [location, camera, media_library, notifications] = await Promise.all([
      this.checkPermission('location'),
      this.checkPermission('camera'),
      this.checkPermission('media_library'),
      this.checkPermission('notifications'),
    ]);

    return {
      location,
      camera,
      media_library,
      notifications,
    };
  }

  /**
   * Safely opens system settings on device without crashing on unsupported platforms.
   */
  static async openAppSettings(): Promise<Result<boolean>> {
    try {
      const { Platform, Linking } = getReactNative();
      if (Platform.OS === 'web') {
        return createSuccess(false);
      }
      if (Linking?.openSettings) {
        await Linking.openSettings();
        return createSuccess(true);
      }
      return createSuccess(false);
    } catch (err: any) {
      return createError(
        'ERR_SETTINGS_FAILED',
        err?.message || 'Could not launch settings.',
      );
    }
  }
}
