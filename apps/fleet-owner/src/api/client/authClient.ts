import { readWebPresentationLanguage } from '@vt/i18n';
import { createAuthClient } from 'better-auth/react';
import { emailOTPClient } from 'better-auth/client/plugins';
import { apiConfig } from './apiConfig';
import {
  SessionThrottleError,
  sessionRetrySeconds,
} from '@vt/ui/lib/session-refresh';
import { fleetSessionGeneration, assertFleetSession } from './sessionBoundary';

let current: ReturnType<typeof createClient> | null = null;
let currentBaseUrl = '';

function createClient(baseURL: string) {
  return createAuthClient({
    baseURL,
    basePath: '/api/auth/fleet',
    fetchOptions: {
      credentials: 'include',
      retry: 0,
      customFetchImpl: async (input, init) => {
        const generation = fleetSessionGeneration();
        const headers = new Headers(init?.headers);
        headers.set('X-VT-App', 'fleet');
        headers.set('X-VT-Language', readWebPresentationLanguage());
        const response = await fetch(input, {
          ...init,
          headers,
          credentials: 'include',
          cache: 'no-store',
          signal: AbortSignal.any([
            ...(init?.signal ? [init.signal] : []),
            AbortSignal.timeout(apiConfig.getTimeoutMs()),
          ]),
        });
        assertFleetSession(generation);
        if (
          response.status === 429 &&
          new URL(String(input), baseURL).pathname.endsWith('/get-session')
        )
          throw new SessionThrottleError(sessionRetrySeconds(response.headers));
        return response;
      },
    },
    plugins: [emailOTPClient()],
  });
}

export function getFleetAuthClient() {
  const baseUrl = apiConfig.getApiBaseUrl();
  if (!current || currentBaseUrl !== baseUrl) {
    current = createClient(baseUrl);
    currentBaseUrl = baseUrl;
  }
  return current;
}
