import { readWebPresentationLanguage } from '@vt/i18n';
import { createAuthClient } from 'better-auth/react';
import { emailOTPClient } from 'better-auth/client/plugins';
import { getApiBaseUrl } from './api-client';
import {
  SessionThrottleError,
  sessionRetrySeconds,
} from '@vt/ui/lib/session-refresh';
import {
  assertVendorSession,
  vendorSessionGeneration,
} from './session-boundary';

export const authClient = createAuthClient({
  baseURL: getApiBaseUrl(),
  basePath: '/api/auth/vendor',
  fetchOptions: {
    credentials: 'include',
    retry: 0,
    customFetchImpl: async (input, init) => {
      const generation = vendorSessionGeneration();
      const headers = new Headers(init?.headers);
      headers.set('X-VT-App', 'vendor');
      headers.set('X-VT-Language', readWebPresentationLanguage());
      const response = await fetch(input, {
        ...init,
        headers,
        credentials: 'include',
        cache: 'no-store',
      });
      assertVendorSession(generation);
      if (
        response.status === 429 &&
        new URL(String(input), getApiBaseUrl()).pathname.endsWith(
          '/get-session',
        )
      )
        throw new SessionThrottleError(sessionRetrySeconds(response.headers));
      return response;
    },
  },
  plugins: [emailOTPClient()],
});
