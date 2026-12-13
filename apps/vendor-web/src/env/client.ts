import { createEnv } from '@t3-oss/env-nextjs';
import { z } from 'zod';

interface VendorPublicEnvInput {
  NEXT_PUBLIC_APP_NAME?: string;
  NEXT_PUBLIC_BRAND_SHORT_NAME?: string;
  NEXT_PUBLIC_SUPPORT_EMAIL?: string;
  NEXT_PUBLIC_VT_API_BASE_URL?: string;
  NEXT_PUBLIC_DEFAULT_FLEET_BUSINESS_ID?: string;
}

export function createVendorPublicEnv(runtimeEnv: VendorPublicEnvInput) {
  const env = createEnv({
    client: {
      NEXT_PUBLIC_APP_NAME: z.string().min(1).default('VT'),
      NEXT_PUBLIC_BRAND_SHORT_NAME: z.string().min(1).default('VT'),
      NEXT_PUBLIC_SUPPORT_EMAIL: z.email().optional(),
      NEXT_PUBLIC_VT_API_BASE_URL: z.url().optional(),
      NEXT_PUBLIC_DEFAULT_FLEET_BUSINESS_ID: z.uuid().optional(),
    },
    runtimeEnv: {
      NEXT_PUBLIC_APP_NAME: runtimeEnv.NEXT_PUBLIC_APP_NAME,
      NEXT_PUBLIC_BRAND_SHORT_NAME: runtimeEnv.NEXT_PUBLIC_BRAND_SHORT_NAME,
      NEXT_PUBLIC_SUPPORT_EMAIL: runtimeEnv.NEXT_PUBLIC_SUPPORT_EMAIL,
      NEXT_PUBLIC_VT_API_BASE_URL: runtimeEnv.NEXT_PUBLIC_VT_API_BASE_URL,
      NEXT_PUBLIC_DEFAULT_FLEET_BUSINESS_ID:
        runtimeEnv.NEXT_PUBLIC_DEFAULT_FLEET_BUSINESS_ID,
    },
    emptyStringAsUndefined: true,
  });

  if (!env.NEXT_PUBLIC_VT_API_BASE_URL) {
    throw new Error('Vendor API mode requires NEXT_PUBLIC_VT_API_BASE_URL.');
  }
  return env;
}

export const vendorPublicEnv = createVendorPublicEnv({
  NEXT_PUBLIC_APP_NAME: process.env.NEXT_PUBLIC_APP_NAME,
  NEXT_PUBLIC_BRAND_SHORT_NAME: process.env.NEXT_PUBLIC_BRAND_SHORT_NAME,
  NEXT_PUBLIC_SUPPORT_EMAIL: process.env.NEXT_PUBLIC_SUPPORT_EMAIL,
  NEXT_PUBLIC_VT_API_BASE_URL: process.env.NEXT_PUBLIC_VT_API_BASE_URL,
  NEXT_PUBLIC_DEFAULT_FLEET_BUSINESS_ID:
    process.env.NEXT_PUBLIC_DEFAULT_FLEET_BUSINESS_ID,
});
