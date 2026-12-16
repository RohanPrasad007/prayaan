import { readWebPresentationLanguage } from '@vt/i18n';
import { apiConfig } from './apiConfig';
import { ApiError } from './apiError';
import { fleetSessionGeneration, assertFleetSession } from './sessionBoundary';

export interface RequestOptions extends RequestInit {
  params?: Record<string, string | number | boolean | undefined | null>;
  idempotencyKey?: string;
  preserveEnvelope?: boolean;
  timeoutMs?: number;
  responseType?: 'json' | 'blob';
}

export class HttpClient {
  private buildUrl(path: string, params?: RequestOptions['params']): string {
    const baseUrl = apiConfig.getApiBaseUrl().replace(/\/+$/, '');
    const cleanPath = path.startsWith('/') ? path : `/${path}`;

    let fullUrl =
      path.startsWith('http://') || path.startsWith('https://')
        ? path
        : `${baseUrl}${cleanPath}`;

    if (!params) return fullUrl;

    const query = new URLSearchParams();

    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '') {
        query.append(key, String(val));
      }
    });

    const queryString = query.toString();

    return queryString
      ? `${fullUrl}${fullUrl.includes('?') ? '&' : '?'}${queryString}`
      : fullUrl;
  }

  async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const generation = fleetSessionGeneration();
    const { preserveEnvelope, responseType, timeoutMs, ...requestOptions } =
      options;
    const url = this.buildUrl(path, options.params);
    const headers = new Headers(options.headers || {});
    headers.set('X-VT-App', 'fleet');
    headers.set('X-VT-Language', readWebPresentationLanguage());

    if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
      headers.set('Content-Type', 'application/json');
    }

    headers.set(
      'Accept',
      responseType === 'blob' ? 'application/pdf' : 'application/json',
    );

    if (options.idempotencyKey) {
      headers.set('Idempotency-Key', options.idempotencyKey);
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(
      () => controller.abort(),
      timeoutMs ?? apiConfig.getTimeoutMs(),
    );

    try {
      const response = await fetch(url, {
        ...requestOptions,
        headers,
        credentials: 'include',
        cache: 'no-store',
        signal:
          typeof AbortSignal !== 'undefined' &&
          controller.signal instanceof AbortSignal
            ? controller.signal
            : undefined,
      });
      assertFleetSession(generation);

      if (response.status === 204) {
        return {} as T;
      }

      if (response.ok && responseType === 'blob') {
        const blob = await response.blob();
        assertFleetSession(generation);
        return blob as T;
      }

      let json: any = null;

      try {
        json = await response.json();
      } catch {
        json = {
          error: {
            message: response.statusText || `HTTP ${response.status}`,
          },
        };
      }

      if (!response.ok) {
        assertFleetSession(generation);
        throw ApiError.fromResponse(
          response.status,
          json,
          response.headers?.get
            ? response.headers.get('X-Request-ID') || undefined
            : undefined,
        );
      }

      assertFleetSession(generation);

      // Backend returns application data wrapped in { data: ... }
      if (
        !preserveEnvelope &&
        json &&
        typeof json === 'object' &&
        'data' in json
      ) {
        return json.data as T;
      }

      return json as T;
    } catch (err: any) {
      assertFleetSession(generation);
      if (err instanceof ApiError) {
        throw err;
      }

      if (err?.name === 'AbortError') {
        throw new ApiError({
          message: `Request timed out after ${apiConfig.getTimeoutMs() / 1000} seconds.`,
          status: 408,
          code: 'NETWORK_ERROR',
          isNetworkError: true,
        });
      }

      throw ApiError.networkError(err?.message || 'Network request failed.');
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async get<T>(path: string, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, { ...options, method: 'GET' });
  }

  async post<T>(
    path: string,
    body?: any,
    options?: RequestOptions,
  ): Promise<T> {
    return this.request<T>(path, {
      ...options,
      method: 'POST',
      body:
        body instanceof FormData
          ? body
          : body == null
            ? undefined
            : JSON.stringify(body),
    });
  }

  async put<T>(path: string, body?: any, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, {
      ...options,
      method: 'PUT',
      body:
        body instanceof FormData
          ? body
          : body == null
            ? undefined
            : JSON.stringify(body),
    });
  }

  async patch<T>(
    path: string,
    body?: any,
    options?: RequestOptions,
  ): Promise<T> {
    return this.request<T>(path, {
      ...options,
      method: 'PATCH',
      body:
        body instanceof FormData
          ? body
          : body == null
            ? undefined
            : JSON.stringify(body),
    });
  }

  async delete<T>(path: string, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, { ...options, method: 'DELETE' });
  }
}

export const httpClient = new HttpClient();

export function generateIdempotencyKey(prefix = 'flt'): string {
  return `${prefix}-${crypto.randomUUID()}`;
}
