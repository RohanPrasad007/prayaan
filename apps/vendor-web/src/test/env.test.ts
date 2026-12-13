import { describe, expect, it } from 'vitest';
import { createVendorPublicEnv } from '@/env/client';

describe('vendor public environment', () => {
  it('accepts a valid API origin and defaults brand fields', () => {
    const env = createVendorPublicEnv({
      NEXT_PUBLIC_VT_API_BASE_URL: 'http://localhost:4000',
    });
    expect(env.NEXT_PUBLIC_VT_API_BASE_URL).toBe('http://localhost:4000');
    expect(env.NEXT_PUBLIC_APP_NAME).toBe('VT');
  });

  it('requires an API origin', () => {
    expect(() => createVendorPublicEnv({})).toThrow(
      'Vendor API mode requires NEXT_PUBLIC_VT_API_BASE_URL.',
    );
  });

  it('rejects invalid origin and demo business ID', () => {
    expect(() =>
      createVendorPublicEnv({
        NEXT_PUBLIC_VT_API_BASE_URL: 'bad-url',
      }),
    ).toThrow();
    expect(() =>
      createVendorPublicEnv({
        NEXT_PUBLIC_VT_API_BASE_URL: 'http://localhost:4000',
        NEXT_PUBLIC_DEFAULT_FLEET_BUSINESS_ID: 'not-a-uuid',
      }),
    ).toThrow();
  });
});

it('uses the configured name with VT as the unset/blank fallback', () => {
  expect(
    createVendorPublicEnv({
      NEXT_PUBLIC_VT_API_BASE_URL: 'http://localhost:4000',
    }).NEXT_PUBLIC_APP_NAME,
  ).toBe('VT');
  expect(
    createVendorPublicEnv({
      NEXT_PUBLIC_VT_API_BASE_URL: 'http://localhost:4000',
      NEXT_PUBLIC_APP_NAME: 'Prayaan',
    }).NEXT_PUBLIC_APP_NAME,
  ).toBe('Prayaan');
  expect(
    createVendorPublicEnv({
      NEXT_PUBLIC_VT_API_BASE_URL: 'http://localhost:4000',
      NEXT_PUBLIC_APP_NAME: '',
    }).NEXT_PUBLIC_APP_NAME,
  ).toBe('VT');
});
