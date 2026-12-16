import { expect, it } from 'vitest';
import { configSchema } from './config.js';
const base = {
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://postgres:test@127.0.0.1/prayaan_judge_test',
  RUNTIME_DATABASE_URL:
    'postgresql://prayaan_api:test@127.0.0.1/prayaan_judge_test',
  BETTER_AUTH_SECRET: 'judge-test-only-'.repeat(4),
  BETTER_AUTH_URL: 'http://localhost:4000',
  WEB_ORIGIN: 'http://localhost:3001',
  DRIVER_ACTIVATION_PEPPER: 'judge-test-only-'.repeat(4),
  EMAIL_OTP_MODE: 'disabled',
};
it('leaves judge access disabled by default and requires an installation when enabled', () => {
  expect(configSchema.parse(base).JUDGE_DEMO_ENABLED).toBe(false);
  expect(
    configSchema.safeParse({ ...base, JUDGE_DEMO_ENABLED: 'true' }).success,
  ).toBe(false);
  expect(
    configSchema.parse({
      ...base,
      JUDGE_DEMO_ENABLED: 'true',
      JUDGE_DEMO_INSTALLATION_ID: '11a899a0-7671-4f21-8b24-fddfa291ac51',
    }).JUDGE_DEMO_ENABLED,
  ).toBe(true);
});
it('retains the production SMTP requirement for ordinary environments', () => {
  const result = configSchema.safeParse({ ...base, NODE_ENV: 'production' });
  expect(result.success).toBe(false);
  if (!result.success)
    expect(
      result.error.issues.some((issue) => issue.path[0] === 'EMAIL_OTP_MODE'),
    ).toBe(true);
});
