// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createVendorServerEnv } from '@/env/server-schema';

describe('vendor server environment', () => {
  it('allows a local proxy without a configured upstream', () => {
    expect(createVendorServerEnv({}).VT_API_BASE_URL).toBeUndefined();
  });

  it('requires the upstream on Vercel', () => {
    expect(() => createVendorServerEnv({ VERCEL: '1' })).toThrow(
      'Hosted vendor proxy requires VT_API_BASE_URL.',
    );
  });

  it('accepts a configured upstream on Vercel', () => {
    expect(
      createVendorServerEnv({
        VERCEL: '1',
        VT_API_BASE_URL: 'https://api.prayaan.in',
      }).VT_API_BASE_URL,
    ).toBe('https://api.prayaan.in');
  });
});
