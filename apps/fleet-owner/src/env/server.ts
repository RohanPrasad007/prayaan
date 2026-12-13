import 'server-only';

import { createFleetServerEnv } from './server-schema';

export const fleetServerEnv = createFleetServerEnv({
  VT_API_BASE_URL: process.env.VT_API_BASE_URL,
  VT_API_BYPASS_SECRET: process.env.VT_API_BYPASS_SECRET,
  VERCEL: process.env.VERCEL,
});
