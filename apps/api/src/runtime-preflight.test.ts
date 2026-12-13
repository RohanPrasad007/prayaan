import { expect, it, vi } from 'vitest';
import {
  runtimeReadiness,
  verifyRuntimeDatabase,
} from './runtime-preflight.js';

const valid = {
  role: 'prayaan_api',
  rolsuper: false,
  rolbypassrls: false,
  rolcreaterole: false,
  rolcreatedb: false,
  rolreplication: false,
  auth_access: false,
  app_access: true,
  document_access: true,
  entity_feedback_access: true,
  rfq_gate_access: true,
};

it('checks the executing role and required private function permission', async () => {
  await expect(
    verifyRuntimeDatabase({
      query: vi.fn().mockResolvedValue({ rows: [valid] }),
    }),
  ).resolves.toBeUndefined();
  for (const changes of [
    { role: 'vt_api' },
    { role: 'postgres' },
    { document_access: false },
    { entity_feedback_access: false },
    { rfq_gate_access: false },
    { app_access: false },
    { auth_access: true },
    { rolsuper: true },
    { rolbypassrls: true },
    { rolcreaterole: true },
    { rolcreatedb: true },
    { rolreplication: true },
  ]) {
    await expect(
      verifyRuntimeDatabase({
        query: vi.fn().mockResolvedValue({ rows: [{ ...valid, ...changes }] }),
      }),
    ).rejects.toThrow('preflight failed');
  }
  await expect(
    verifyRuntimeDatabase({ query: vi.fn().mockResolvedValue({ rows: [] }) }),
  ).rejects.toThrow('preflight failed');
});

it('coalesces cold requests, caches success, and retries failed probes after backoff without exposing errors', async () => {
  let time = 0;
  const check = vi
    .fn()
    .mockRejectedValueOnce(new Error('private connection details'))
    .mockResolvedValue(undefined);
  const ready = runtimeReadiness(check, () => time);
  const first = ready();
  expect(ready()).toBe(first);
  await expect(first).rejects.toThrow('Runtime database unavailable');
  await expect(ready()).rejects.not.toThrow('private connection');
  expect(check).toHaveBeenCalledTimes(1);
  time = 30_000;
  await ready();
  await ready();
  expect(check).toHaveBeenCalledTimes(2);
});

it('accepts the new pooler login and rejects legacy or owner runtime configuration', async () => {
  const { configSchema } = await import('./config.js');
  for (const role of ['prayaan_api', 'vt_api', 'postgres']) {
    const candidate = {
      ...process.env,
      RUNTIME_DATABASE_URL: `postgresql://${role}.aqziacloliklfqxvtzjj:fixture@aws-1-ap-south-1.pooler.supabase.com:6543/postgres`,
    };
    const parsed = configSchema.safeParse(candidate);
    const roleIssues = parsed.success
      ? []
      : parsed.error.issues.filter(
          (issue) => issue.path.join('.') === 'RUNTIME_DATABASE_URL',
        );
    expect(roleIssues.length).toBe(role === 'prayaan_api' ? 0 : 1);
  }
});
