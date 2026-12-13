import { AppConfig } from '@/models';
import { BRAND_CONFIG } from '@/config/brand';

export const STORAGE_KEYS = {
  APP_CONFIG: 'fleetown_config',
  AUTH_SESSION: 'fleetown_auth_session',
  AUTH_PHONE: 'fleetown_auth_phone',
  OWNER_BUSINESS: 'fleetown_owner_business',
  OWNER_PROFILE: 'fleetown_owner_profile',
  TRANSPORT_REQUESTS: 'fleetown_transport_requests',
  VEHICLES: 'fleetown_vehicles',
  DRIVERS: 'fleetown_drivers',
  ASSIGNMENTS: 'fleetown_assignments',
  DOCUMENTS: 'fleetown_documents',
  NOTIFICATIONS: 'fleetown_notifications',
  SUBSCRIPTION: 'fleetown_subscription',
  TRANSACTIONS: 'fleetown_transactions',
  POOLING: 'fleetown_pooling',
} as const;

export const DEFAULT_APP_CONFIG: AppConfig = {
  id: 'app-default',
  name: BRAND_CONFIG.name,
  version: '0.1.0',
  status: 'Ready',
  createdAt: '2026-10-31T00:00:00Z',
  updatedAt: '2026-10-31T00:00:00Z',
};
