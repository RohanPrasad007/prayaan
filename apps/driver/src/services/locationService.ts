import { freshDevicePosition } from './freshDevicePosition';
import { validCoordinates } from './tripNavigation';
import { gpsObservation } from './gpsPresentation';
/**
 * Hardware Location & Telematics Service
 * Handles foreground GPS permissions, device position fixes, freshness indicators,
 * and external navigation app deep-links without ever fabricating telematics.
 */
import type { LocationPoint } from '@/src/models/trip';
import type { StopAddress } from '@/src/models/shipment';
import type { Result } from '@/src/models/common';
import { createSuccess, createError } from '@/src/models/common';

function getReactNative() {
  try {
    return require('react-native');
  } catch {
    return {
      Platform: { OS: 'web' },
      Linking: {
        canOpenURL: async () => true,
        openURL: async () => {},
      },
    };
  }
}

function getLocationModule() {
  try {
    return require('expo-location');
  } catch {
    return null;
  }
}

export type FreshnessCategory = 'FRESH' | 'RECENT' | 'STALE' | 'UNAVAILABLE';

export interface LocationFreshness {
  category: FreshnessCategory;
  label: string;
  ageSeconds: number | null;
  accuracyMeters?: number;
}

export class LocationService {
  /**
   * Request foreground location permissions from the OS.
   */
  static async requestForegroundPermission(): Promise<Result<boolean>> {
    try {
      const Location = getLocationModule();
      if (!Location) {
        return createError(
          'ERR_MODULE_UNAVAILABLE',
          'Location module unavailable.',
        );
      }
      const { status } = await Location.requestForegroundPermissionsAsync();
      const granted = status === 'granted';
      return createSuccess(granted);
    } catch (err: any) {
      return createError(
        'ERR_PERMISSION_FAILED',
        err?.message || 'Failed to request location permission.',
      );
    }
  }

  /**
   * Check if location permission is already granted.
   */
  static async checkPermission(): Promise<boolean> {
    try {
      const Location = getLocationModule();
      if (!Location) return false;
      const { status } = await Location.getForegroundPermissionsAsync();
      return status === 'granted';
    } catch {
      return false;
    }
  }

  /**
   * Check if location hardware services are enabled on the device.
   */
  static async isLocationServiceEnabled(): Promise<boolean> {
    try {
      const Location = getLocationModule();
      if (!Location) return true;
      return await Location.hasServicesEnabledAsync();
    } catch {
      return true; // Fallback for web/simulators
    }
  }

  /**
   * Capture a genuine device GPS position fix.
   * Truth in telematics: Never fabricates coordinates if permission is denied or hardware is off.
   */
  static async getCurrentPosition(
    tripId: string,
  ): Promise<Result<LocationPoint>> {
    try {
      const Location = getLocationModule();
      if (!Location) {
        return createError(
          'ERR_LOCATION_FAILED',
          'Location hardware unavailable in current environment.',
        );
      }

      const hasPermission = await this.checkPermission();
      if (!hasPermission) {
        return createError(
          'ERR_LOCATION_DENIED',
          'Location permission not granted. GPS telematics cannot be recorded.',
        );
      }

      const servicesEnabled = await this.isLocationServiceEnabled();
      if (!servicesEnabled) {
        return createError(
          'ERR_LOCATION_UNAVAILABLE',
          'Device GPS hardware is disabled. Please enable location services in device settings.',
        );
      }

      const position = await freshDevicePosition(Location);

      const locationPoint: LocationPoint = {
        tripId,
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracyMeters: Math.ceil(position.coords.accuracy!),
        capturedAt: new Date(position.timestamp).toISOString(),
        isSimulated: position.mocked === true,
      };

      return createSuccess(locationPoint);
    } catch (err: any) {
      return createError(
        'ERR_LOCATION_FAILED',
        err?.message || 'Failed to capture GPS position fix.',
      );
    }
  }

  /**
   * Calculate telematics freshness from the last captured timestamp.
   * FRESH (<60s) -> RECENT (1-5m) -> STALE (>5m) -> UNAVAILABLE
   */
  static calculateFreshness(lastLocation?: LocationPoint): LocationFreshness {
    if (!lastLocation || !lastLocation.capturedAt) {
      return {
        category: 'UNAVAILABLE',
        label: 'GPS UNAVAILABLE',
        ageSeconds: null,
      };
    }

    const capturedTime = new Date(lastLocation.capturedAt).getTime();
    if (isNaN(capturedTime)) {
      return {
        category: 'UNAVAILABLE',
        label: 'INVALID TIMESTAMP',
        ageSeconds: null,
      };
    }
    if (!gpsObservation(lastLocation)) {
      return {
        category: 'UNAVAILABLE',
        label: 'GPS UNAVAILABLE',
        ageSeconds: null,
      };
    }

    const ageSeconds = Math.max(
      0,
      Math.floor((Date.now() - capturedTime) / 1000),
    );
    const accuracy = lastLocation.accuracyMeters
      ? `±${lastLocation.accuracyMeters}m`
      : '';

    if (ageSeconds < 60) {
      return {
        category: 'FRESH',
        label: `LIVE (${ageSeconds}s ago${accuracy ? ', ' + accuracy : ''})`,
        ageSeconds,
        accuracyMeters: lastLocation.accuracyMeters,
      };
    }

    if (ageSeconds < 300) {
      const mins = Math.floor(ageSeconds / 60);
      return {
        category: 'RECENT',
        label: `RECENT (${mins}m ago${accuracy ? ', ' + accuracy : ''})`,
        ageSeconds,
        accuracyMeters: lastLocation.accuracyMeters,
      };
    }

    const mins = Math.floor(ageSeconds / 60);
    return {
      category: 'STALE',
      label: `STALE (${mins > 60 ? Math.floor(mins / 60) + 'h ago' : mins + 'm ago'})`,
      ageSeconds,
      accuracyMeters: lastLocation.accuracyMeters,
    };
  }

  /**
   * Open native external turn-by-turn navigation (Google Maps on Android/Web, Apple Maps on iOS).
   * Validates destination existence before launching.
   */
  static async openExternalNavigation(
    destination: StopAddress,
    currentLocation?: LocationPoint,
  ): Promise<Result<boolean>> {
    const { Linking, Platform } = getReactNative();
    const hasCoordinates = validCoordinates(
      destination.latitude,
      destination.longitude,
    );

    if (!hasCoordinates) {
      return createError(
        'ERR_INVALID_DESTINATION',
        'Cannot launch navigation: The current stop has no valid coordinate pair. Refresh the authorized trip; a city label cannot locate its gate.',
      );
    }

    let url = '';
    const destQuery = hasCoordinates
      ? `${destination.latitude},${destination.longitude}`
      : encodeURIComponent(`${destination.name}, ${destination.city}`);

    if (Platform.OS === 'ios') {
      url = `maps://?daddr=${destQuery}&q=${encodeURIComponent(destination.name)}`;
    } else {
      url = `https://www.google.com/maps/dir/?api=1&destination=${destQuery}&travelmode=driving`;
    }

    try {
      const canOpen = await Linking.canOpenURL(url);
      if (canOpen) {
        await Linking.openURL(url);
        return createSuccess(true);
      } else {
        // Fallback to universal web link
        const webUrl = `https://www.google.com/maps/dir/?api=1&destination=${destQuery}`;
        await Linking.openURL(webUrl);
        return createSuccess(true);
      }
    } catch (err: any) {
      return createError(
        'ERR_NAVIGATION_FAILED',
        err?.message || 'Failed to launch navigation app.',
      );
    }
  }
}
