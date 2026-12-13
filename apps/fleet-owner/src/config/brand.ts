import { fleetPublicEnv } from '@/env/client';

/**
 * Centralized Branding Configuration for Fleet Owner Portal
 * Backed by Next.js public environment variables with fallback to "VT".
 */
export const BRAND_CONFIG = {
  name: fleetPublicEnv.NEXT_PUBLIC_APP_NAME,
  shortName: fleetPublicEnv.NEXT_PUBLIC_BRAND_SHORT_NAME,
  portalTitle: `${fleetPublicEnv.NEXT_PUBLIC_APP_NAME} Fleet Owner`,
  systemName: `${fleetPublicEnv.NEXT_PUBLIC_APP_NAME.toUpperCase()}_SYS`,
  systemTitle: `${fleetPublicEnv.NEXT_PUBLIC_APP_NAME} Freight Interlock System`,
  supportEmail: fleetPublicEnv.NEXT_PUBLIC_SUPPORT_EMAIL,
};
