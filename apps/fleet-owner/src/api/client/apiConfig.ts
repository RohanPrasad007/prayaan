import { fleetPublicEnv } from '@/env/client';

export interface ApiConfiguration {
  apiBaseUrl: string;
  timeoutMs: number;
}

class ApiConfigManager {
  private config: ApiConfiguration;

  constructor() {
    const rawBaseUrl =
      fleetPublicEnv.NEXT_PUBLIC_VT_API_BASE_URL ||
      fleetPublicEnv.NEXT_PUBLIC_API_BASE_URL ||
      'http://localhost:4000';
    const envBaseUrl = String(rawBaseUrl).replace(/\/+$/, '');
    const envTimeoutMs = fleetPublicEnv.NEXT_PUBLIC_API_TIMEOUT_MS;

    this.config = {
      apiBaseUrl: envBaseUrl,
      timeoutMs: envTimeoutMs,
    };
  }

  getApiBaseUrl(): string {
    return this.config.apiBaseUrl;
  }

  setApiBaseUrl(url: string): void {
    this.config.apiBaseUrl = (url || '').replace(/\/+$/, '');
  }

  getTimeoutMs(): number {
    return this.config.timeoutMs;
  }
}

export const apiConfig = new ApiConfigManager();
