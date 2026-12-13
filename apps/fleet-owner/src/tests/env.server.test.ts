// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createFleetServerEnv } from '@/env/server-schema';

describe('fleet server environment', () => {
  it('accepts local development without a proxy origin', () => {
    expect(createFleetServerEnv({}).VT_API_BASE_URL).toBeUndefined();
  });

  it('requires a proxy origin on Vercel', () => {
    expect(() => createFleetServerEnv({ VERCEL: '1' })).toThrow(
      'Hosted fleet proxy requires VT_API_BASE_URL.',
    );
  });

  it('rejects a malformed proxy origin', () => {
    expect(() =>
      createFleetServerEnv({ VT_API_BASE_URL: 'bad-url' }),
    ).toThrow();
  });
});
