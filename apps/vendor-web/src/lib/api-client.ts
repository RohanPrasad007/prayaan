import { readWebPresentationLanguage } from '@vt/i18n';
import { readAppValue, removeAppValue } from '@/lib/compatible-storage';
import { vendorPublicEnv } from '@/env/client';
import {
  assertVendorSession,
  vendorSessionGeneration,
  validatedVendorScope,
  notifyVendorSessionLost,
} from './session-boundary';

export function getApiBaseUrl(): string {
  return (
    vendorPublicEnv.NEXT_PUBLIC_VT_API_BASE_URL || 'http://localhost:4000'
  ).replace(/\/+$/, '');
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
    public requestId?: string | null,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface ApiResponse<T> {
  data: T;
  unreadCount?: number;
  pageInfo?: { nextCursor: string | null };
  page?: number;
  hasMore?: boolean;
}

export interface RequestOptions extends RequestInit {
  idempotencyKey?: string;
  params?: Record<string, string | number | boolean | undefined>;
}

export async function vtFetch<T>(
  endpoint: string,
  options: RequestOptions = {},
): Promise<ApiResponse<T>> {
  const generation = vendorSessionGeneration();
  const {
    idempotencyKey,
    params,
    headers: customHeaders,
    body,
    ...restInit
  } = options;

  const baseUrl = getApiBaseUrl();
  let url = `${baseUrl}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;

  if (params) {
    const searchParams = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') {
        searchParams.append(key, String(value));
      }
    }
    const query = searchParams.toString();
    if (query) {
      url += (url.includes('?') ? '&' : '?') + query;
    }
  }

  const headers = new Headers(customHeaders);
  headers.set('Accept', 'application/json');
  headers.set('X-VT-App', 'vendor');
  headers.set('X-VT-Language', readWebPresentationLanguage());
  headers.delete('Authorization');

  if (body !== undefined && !(body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  // Idempotency support for mutations
  if (idempotencyKey) {
    headers.set('Idempotency-Key', idempotencyKey);
  }

  // Session cookies must be forwarded
  const response = await fetch(url, {
    ...restInit,
    body,
    headers,
    credentials: 'include',
    cache: 'no-store',
  });
  assertVendorSession(generation);

  const requestId = response.headers.get('X-Request-ID');

  if (response.status === 204) {
    return { data: {} as T };
  }

  let json: any;
  try {
    json = await response.json();
  } catch {
    assertVendorSession(generation);
    throw new ApiError(
      response.status,
      'INVALID_RESPONSE',
      `HTTP ${response.status}: Failed to parse JSON response`,
      undefined,
      requestId,
    );
  }
  assertVendorSession(generation);

  if (!response.ok) {
    if (response.status === 401) notifyVendorSessionLost(generation);
    const errorPayload = json?.error || {};
    throw new ApiError(
      response.status,
      errorPayload.code || 'REQUEST_FAILED',
      errorPayload.message || `Request failed with status ${response.status}`,
      errorPayload.details,
      requestId,
    );
  }

  // Support both wrapped { data: T } and direct responses
  if (json && typeof json === 'object' && 'data' in json) {
    return json as ApiResponse<T>;
  }

  return { data: json as T };
}

/**
 * Generates an 8 to 120 character stable Idempotency-Key
 */
export function generateIdempotencyKey(prefix = 'act'): string {
  const randomPart =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().replace(/-/g, '')
      : Math.random().toString(36).substring(2) + Date.now().toString(36);
  return `${prefix}_${randomPart}`.slice(0, 64);
}

export function isValidUuid(id?: string | null): boolean {
  if (!id) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    id,
  );
}

const ACTIVE_BUSINESS_STORAGE_KEY = 'prayaan_active_business_id';
const AUTH_TOKEN_STORAGE_KEY = 'prayaan_auth_token';
const AUTH_USER_STORAGE_KEY = 'prayaan_auth_user';

export function setAuthUser(user: any): void {
  if (typeof window !== 'undefined' && user) {
    localStorage.setItem(AUTH_USER_STORAGE_KEY, JSON.stringify(user));
  }
}

export function getAuthUser<T = any>(): T | null {
  if (typeof window !== 'undefined') {
    try {
      const stored = readAppValue(AUTH_USER_STORAGE_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  }
  return null;
}

export function clearAuthUser(): void {
  if (typeof window !== 'undefined') {
    removeAppValue(AUTH_USER_STORAGE_KEY);
  }
}

export function clearAuthToken(): void {
  if (typeof window !== 'undefined') {
    removeAppValue(AUTH_TOKEN_STORAGE_KEY);
    removeAppValue(AUTH_USER_STORAGE_KEY);
    removeAppValue(ACTIVE_BUSINESS_STORAGE_KEY);
  }
}

export function setActiveBusinessId(businessId?: string | null): void {
  if (typeof window !== 'undefined') {
    if (businessId && isValidUuid(businessId)) {
      localStorage.setItem(ACTIVE_BUSINESS_STORAGE_KEY, businessId);
    } else {
      removeAppValue(ACTIVE_BUSINESS_STORAGE_KEY);
    }
  }
}

/** Only a resolved in-memory Vendor context authorizes service defaults. */
export function getActiveBusinessId(): string {
  return validatedVendorScope()?.businessId ?? '';
}
