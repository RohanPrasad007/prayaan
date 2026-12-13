import { createEnv } from '@t3-oss/env-nextjs';
import { z } from 'zod';

interface VendorServerEnvInput {
  VT_API_BASE_URL?: string;
  VT_API_BYPASS_SECRET?: string;
  VERCEL?: string;
}

export function createVendorServerEnv(runtimeEnv: VendorServerEnvInput) {
  const env = createEnv({
    server: {
      VT_API_BASE_URL: z.url().optional(),
      VT_API_BYPASS_SECRET: z.string().optional(),
      VERCEL: z.string().optional(),
    },
    runtimeEnv: {
      VT_API_BASE_URL: runtimeEnv.VT_API_BASE_URL,
      VT_API_BYPASS_SECRET: runtimeEnv.VT_API_BYPASS_SECRET,
      VERCEL: runtimeEnv.VERCEL,
    },
    emptyStringAsUndefined: true,
  });
  if (env.VERCEL && !env.VT_API_BASE_URL) {
    throw new Error('Hosted vendor proxy requires VT_API_BASE_URL.');
  }
  return env;
}
