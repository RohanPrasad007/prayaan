import { vendorPublicEnv } from '@/env/client';

/**
 * Centralized Branding Configuration
 * Backed by environment variables with fallback to "VT".
 */
export const BRAND_CONFIG = {
  name: vendorPublicEnv.NEXT_PUBLIC_APP_NAME,
  shortName: vendorPublicEnv.NEXT_PUBLIC_BRAND_SHORT_NAME,
  fullName: `${vendorPublicEnv.NEXT_PUBLIC_APP_NAME} — B2B Wholesale Marketplace & Freight Coordination`,
  pooledFleetName: `${vendorPublicEnv.NEXT_PUBLIC_APP_NAME} Pooled Fleet`,
  supportEmail: vendorPublicEnv.NEXT_PUBLIC_SUPPORT_EMAIL,
  protocolName: `${vendorPublicEnv.NEXT_PUBLIC_APP_NAME} Mandi Contract Protocol`,
};
