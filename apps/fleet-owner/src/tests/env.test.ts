import { describe, expect, it } from 'vitest';
import { createFleetPublicEnv } from '@/env/client';

describe('fleet public environment', () => {
  it('requires an API origin unconditionally', () => {
    expect(() => createFleetPublicEnv({})).toThrow(
      'Fleet API mode requires NEXT_PUBLIC_VT_API_BASE_URL.',
    );
  });

  it('rejects malformed origins and timeouts before a request is sent', () => {
    expect(() =>
      createFleetPublicEnv({
        NEXT_PUBLIC_VT_API_BASE_URL: 'not a URL',
      }),
    ).toThrow();
    expect(() =>
      createFleetPublicEnv({
        NEXT_PUBLIC_VT_API_BASE_URL: 'https://fleet.example',
        NEXT_PUBLIC_API_TIMEOUT_MS: '0',
      }),
    ).toThrow();
  });
});

it('uses the configured name with VT as the unset/blank fallback', () => {
  expect(
    createFleetPublicEnv({
      NEXT_PUBLIC_VT_API_BASE_URL: 'http://localhost:4000',
    }).NEXT_PUBLIC_APP_NAME,
  ).toBe('VT');
  expect(
    createFleetPublicEnv({
      NEXT_PUBLIC_VT_API_BASE_URL: 'http://localhost:4000',
      NEXT_PUBLIC_APP_NAME: 'Prayaan',
    }).NEXT_PUBLIC_APP_NAME,
  ).toBe('Prayaan');
  expect(
    createFleetPublicEnv({
      NEXT_PUBLIC_VT_API_BASE_URL: 'http://localhost:4000',
      NEXT_PUBLIC_APP_NAME: '',
    }).NEXT_PUBLIC_APP_NAME,
  ).toBe('VT');
});
