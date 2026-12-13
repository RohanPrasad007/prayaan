import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { apiSchemaKeys } from './env-schema-keys.mjs';

test('finds current exported API schema keys without executing private config', () => {
  const keys = apiSchemaKeys(
    readFileSync(new URL('../apps/api/src/config.ts', import.meta.url), 'utf8'),
  );
  for (const key of [
    'DATABASE_URL',
    'RUNTIME_DATABASE_URL',
    'SMTP_PASSWORD',
    'BANK_DETAILS_ENCRYPTION_KEY',
    'TURNSTILE_SECRET_KEY',
    'SUPABASE_SERVICE_ROLE_KEY',
  ])
    assert.ok(keys?.has(key), `Critical schema key not found: ${key}`);
});

test('accepts original/exported declarations and multiline fluent calls', () => {
  for (const prefix of ['const schema', 'export const configSchema'])
    assert.deepEqual(
      apiSchemaKeys(
        `${prefix}=z.object({SMTP_PASSWORD:z.string()}).superRefine(()=>{});`,
      ),
      new Set(['SMTP_PASSWORD']),
    );
});

test('unknown, spread or computed schema does not silently claim coverage', () => {
  for (const source of [
    'const configSchema = arbitraryConfig;',
    'const configSchema=z.object({...external});',
    'const configSchema=z.object({[key]:z.string()});',
    'const configSchema=z.object({SMTP_PASSWORD: });',
  ])
    assert.equal(apiSchemaKeys(source), null);
});
