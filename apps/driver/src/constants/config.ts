/**
 * Application Configuration
 */

export const APP_CONFIG = {
  APP_NAME: process.env.EXPO_PUBLIC_APP_NAME?.trim() || 'VT Driver',
  BRAND_NAME: process.env.EXPO_PUBLIC_BRAND_NAME?.trim() || 'VT',
  APP_VERSION: '1.0.0',
  STORAGE_KEY_PREFIX: '@prayaan:v1:',
} as const;

export type AppConfig = typeof APP_CONFIG;
