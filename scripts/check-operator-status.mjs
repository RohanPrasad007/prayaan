import { config as loadEnv } from 'dotenv';

loadEnv({ path: 'apps/api/.env', quiet: true });
const secret = process.env.CRON_SECRET;
if (!secret) throw new Error('CRON_SECRET is required');
const base = process.env.STATUS_BASE_URL ?? 'http://localhost:4000';
const response = await fetch(new URL('/internal/status', base), {
  headers: { authorization: `Bearer ${secret}` },
  signal: AbortSignal.timeout(10000),
});
if (!response.ok) throw new Error(`Operator status HTTP ${response.status}`);
const { data } = await response.json();
console.log(JSON.stringify(data, null, 2));
if (data.status !== 'ok' || data.alerts.length) process.exitCode = 1;
