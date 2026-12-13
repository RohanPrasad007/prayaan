import { createEnv } from '@t3-oss/env-nextjs';
import { z } from 'zod';

interface FleetPublicEnvInput {
  NEXT_PUBLIC_VT_API_BASE_URL?: string;
  NEXT_PUBLIC_API_BASE_URL?: string;
  NEXT_PUBLIC_API_TIMEOUT_MS?: string;
  NEXT_PUBLIC_APP_NAME?: string;
  NEXT_PUBLIC_BRAND_SHORT_NAME?: string;
  NEXT_PUBLIC_SUPPORT_EMAIL?: string;
}

export function createFleetPublicEnv(runtimeEnv: FleetPublicEnvInput) {
  const env = createEnv({
    client: {
      NEXT_PUBLIC_VT_API_BASE_URL: z.url().optional(),
      NEXT_PUBLIC_API_BASE_URL: z.url().optional(),
      NEXT_PUBLIC_API_TIMEOUT_MS: z.coerce
        .number()
        .int()
        .min(1000)
        .max(120000)
        .default(15000),
      NEXT_PUBLIC_APP_NAME: z.string().min(1).default('VT'),
      NEXT_PUBLIC_BRAND_SHORT_NAME: z.string().min(1).default('VT'),
      NEXT_PUBLIC_SUPPORT_EMAIL: z.email().default('support@prayaan.in'),
    },
    runtimeEnv: {
      NEXT_PUBLIC_VT_API_BASE_URL: runtimeEnv.NEXT_PUBLIC_VT_API_BASE_URL,
      NEXT_PUBLIC_API_BASE_URL: runtimeEnv.NEXT_PUBLIC_API_BASE_URL,
      NEXT_PUBLIC_API_TIMEOUT_MS: runtimeEnv.NEXT_PUBLIC_API_TIMEOUT_MS,
      NEXT_PUBLIC_APP_NAME: runtimeEnv.NEXT_PUBLIC_APP_NAME,
      NEXT_PUBLIC_BRAND_SHORT_NAME: runtimeEnv.NEXT_PUBLIC_BRAND_SHORT_NAME,
      NEXT_PUBLIC_SUPPORT_EMAIL: runtimeEnv.NEXT_PUBLIC_SUPPORT_EMAIL,
    },
    emptyStringAsUndefined: true,
  });

  if (!env.NEXT_PUBLIC_VT_API_BASE_URL && !env.NEXT_PUBLIC_API_BASE_URL) {
    throw new Error('Fleet API mode requires NEXT_PUBLIC_VT_API_BASE_URL.');
  }

  return env;
}

export const fleetPublicEnv = createFleetPublicEnv({
  NEXT_PUBLIC_VT_API_BASE_URL: process.env.NEXT_PUBLIC_VT_API_BASE_URL,
  NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL,
  NEXT_PUBLIC_API_TIMEOUT_MS: process.env.NEXT_PUBLIC_API_TIMEOUT_MS,
  NEXT_PUBLIC_APP_NAME: process.env.NEXT_PUBLIC_APP_NAME,
  NEXT_PUBLIC_BRAND_SHORT_NAME: process.env.NEXT_PUBLIC_BRAND_SHORT_NAME,
  NEXT_PUBLIC_SUPPORT_EMAIL: process.env.NEXT_PUBLIC_SUPPORT_EMAIL,
});
