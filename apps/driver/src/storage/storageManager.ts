import AsyncStorage from '@/src/storage/compatible-storage';
import { APP_CONFIG } from '@/src/constants/config';

export const STORAGE_KEYS = {
  INITIALIZED: `${APP_CONFIG.STORAGE_KEY_PREFIX}initialized`,
  SESSION: `${APP_CONFIG.STORAGE_KEY_PREFIX}session`,
  DRIVERS: `${APP_CONFIG.STORAGE_KEY_PREFIX}drivers`,
  KYC_CASES: `${APP_CONFIG.STORAGE_KEY_PREFIX}kyc_cases`,
  SHIPMENTS: `${APP_CONFIG.STORAGE_KEY_PREFIX}shipments`,
  TRIPS: `${APP_CONFIG.STORAGE_KEY_PREFIX}trips`,
  TRIP_EVENTS: `${APP_CONFIG.STORAGE_KEY_PREFIX}trip_events`,
  CHECKLISTS: `${APP_CONFIG.STORAGE_KEY_PREFIX}checklists`,
  QUANTITIES: `${APP_CONFIG.STORAGE_KEY_PREFIX}quantities`,
  EVIDENCE: `${APP_CONFIG.STORAGE_KEY_PREFIX}evidence`,
  INCIDENTS: `${APP_CONFIG.STORAGE_KEY_PREFIX}incidents`,
  NOTIFICATIONS: `${APP_CONFIG.STORAGE_KEY_PREFIX}notifications`,
  SYNC_QUEUE: `${APP_CONFIG.STORAGE_KEY_PREFIX}sync_queue`,
  SOS_EVENTS: `${APP_CONFIG.STORAGE_KEY_PREFIX}sos_events`,
  SUPPORT_REQUESTS: `${APP_CONFIG.STORAGE_KEY_PREFIX}support_requests`,
} as const;

export class StorageManager {
  /**
   * Type-safe JSON retrieval
   */
  static async getItem<T>(key: string): Promise<T | null> {
    try {
      const item = await AsyncStorage.getItem(key);
      return item ? (JSON.parse(item) as T) : null;
    } catch (error) {
      console.error(`[StorageManager] Failed to get key ${key}:`, error);
      return null;
    }
  }

  /**
   * Type-safe JSON storage
   */
  static async setItem<T>(key: string, value: T): Promise<void> {
    try {
      await AsyncStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      console.error(`[StorageManager] Failed to set key ${key}:`, error);
      throw error;
    }
  }

  /**
   * Key deletion
   */
  static async removeItem(key: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(key);
    } catch (error) {
      console.error(`[StorageManager] Failed to remove key ${key}:`, error);
    }
  }

  /**
   * Helper to simulate network latency for observable UI states
   */
  static async simulateLatency(ms = 0): Promise<void> {
    if (ms > 0) {
      await new Promise((resolve) => setTimeout(resolve, ms));
    }
  }
}
