import { useDriverLanguage } from '@/src/i18n/driverLanguage';
import {
  isPacketPdfPath,
  isPartyEwayFilePath,
  validateDocumentFile,
  DOCUMENT_MAX_BYTES,
} from '@vt/api-contract/document-file-policy';
import {
  clearCredentials,
  readCredentials,
  writeCookie,
  writeToken,
} from './credentialStorage';
import AsyncStorage from '@/src/storage/compatible-storage';
import { ACTIVE_DRIVER_KEY } from './sessionIdentity';
import { Platform } from 'react-native';

const API_BASE_URL =
  process.env.EXPO_PUBLIC_VT_API_BASE_URL?.replace(/\/+$/, '') ||
  'http://localhost:4000';

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface RequestOptions extends RequestInit {
  idempotencyKey?: string;
  params?: Record<string, string | number | boolean | undefined | null>;
  expectedDriverId?: string;
}

export class MobileHttpClient {
  private cookieCache: string | null = null;
  private tokenCache: string | null = null;
  private isInitialized = false;
  private generation = 0;
  private credentialWrites: Promise<unknown> = Promise.resolve();
  private verifiedDriverId: string | null = null;

  getSessionGeneration(): number {
    return this.generation;
  }
  getVerifiedDriverId(): string | null {
    return this.verifiedDriverId;
  }
  assertSessionGeneration(generation: number): void {
    if (generation !== this.generation)
      throw new ApiError(
        409,
        'DRIVER_SESSION_CHANGED',
        'Driver account changed. Reopen this screen.',
      );
  }
  private enqueueCredentialWrite(run: () => Promise<void>): Promise<void> {
    const pending = this.credentialWrites.then(run);
    this.credentialWrites = pending.catch(() => {});
    return pending;
  }
  async acceptDriverIdentity(driverId: string): Promise<void> {
    const generation = this.generation;
    await this.enqueueCredentialWrite(async () => {
      this.assertSessionGeneration(generation);
      await AsyncStorage.setItem(ACTIVE_DRIVER_KEY, driverId);
      this.assertSessionGeneration(generation);
      this.verifiedDriverId = driverId;
    });
    this.assertSessionGeneration(generation);
  }

  async invalidateDriverIdentity(expectedGeneration: number): Promise<void> {
    this.assertSessionGeneration(expectedGeneration);
    ++this.generation;
    this.verifiedDriverId = null;
    // Retire pending responses and hide the partition, retaining credentials
    // for retry and durable outbox rows for their original owner's next login.
    await this.enqueueCredentialWrite(() =>
      AsyncStorage.removeItem(ACTIVE_DRIVER_KEY),
    ).catch(() => {}); // In-memory verification remains revoked on storage failure.
  }

  async init(): Promise<void> {
    if (this.isInitialized) return;
    const generation = this.generation;
    try {
      // Reads can migrate legacy credentials. Serialize that migration with
      // logout so a delayed read cannot write old secrets after deletion.
      await this.enqueueCredentialWrite(async () => {
        this.assertSessionGeneration(generation);
        const creds = await readCredentials();
        this.assertSessionGeneration(generation);
        this.cookieCache = creds.cookie;
        this.tokenCache = creds.token;
        this.isInitialized = true;
      });
    } catch {
      this.assertSessionGeneration(generation);
      this.cookieCache = null;
      this.tokenCache = null;
      this.isInitialized = true;
    }
  }

  async saveToken(token: string | null): Promise<void> {
    if (!token) return;
    const cleanToken = token.trim();
    this.tokenCache = cleanToken;
    const generation = this.generation;
    try {
      await this.enqueueCredentialWrite(async () => {
        this.assertSessionGeneration(generation);
        await writeToken(cleanToken);
      });
    } catch {
      // In-memory cache continues to serve the session
    }
  }

  getToken(): string | null {
    return this.tokenCache;
  }

  async saveCookie(cookieHeader: string | null): Promise<void> {
    if (!cookieHeader) return;
    const found = cookieHeader.match(
      /(?:^|,\s*)((?:__Secure-)?vt-driver\.session_token=[^;,\s]+)/,
    );
    const match = found?.[1];
    if (match) {
      this.cookieCache = match;
      const generation = this.generation;
      try {
        await this.enqueueCredentialWrite(async () => {
          this.assertSessionGeneration(generation);
          await writeCookie(match);
        });
      } catch {
        // In-memory cache continues to serve the session
      }
    }
  }

  async clearCookie(): Promise<void> {
    this.generation++;
    this.isInitialized = true;
    this.verifiedDriverId = null;
    this.cookieCache = null;
    this.tokenCache = null;
    try {
      await this.enqueueCredentialWrite(clearCredentials);
    } catch {
      // Ignored
    }
  }

  getCookie(): string | null {
    return this.cookieCache;
  }

  private buildUrl(path: string, params?: RequestOptions['params']): string {
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    let url = `${API_BASE_URL}${cleanPath}`;

    if (params) {
      const searchParams = new URLSearchParams();
      Object.entries(params).forEach(([key, val]) => {
        if (val !== undefined && val !== null) {
          searchParams.append(key, String(val));
        }
      });
      const query = searchParams.toString();
      if (query) url += (url.includes('?') ? '&' : '?') + query;
    }

    return url;
  }

  async getDocumentFile(path: string) {
    const generation = this.generation;
    if (!isPacketPdfPath(path) && !isPartyEwayFilePath(path))
      throw new Error('Untrusted document path.');
    if (!this.isInitialized) await this.init();
    this.assertSessionGeneration(generation);
    const headers = new Headers({
      Accept: isPartyEwayFilePath(path)
        ? 'application/pdf,image/png,image/jpeg'
        : 'application/pdf',
      'X-VT-App': 'driver',
      'X-VT-Language': useDriverLanguage.getState().language,
    });
    if (this.tokenCache)
      headers.set('Authorization', `Bearer ${this.tokenCache}`);
    if (
      this.cookieCache &&
      /^(?:__Secure-)?vt-driver\.session_token=/.test(this.cookieCache)
    )
      headers.set('Cookie', this.cookieCache);
    const response = await fetch(this.buildUrl(path), {
      headers,
      credentials: Platform.OS === 'web' ? 'include' : 'omit',
      redirect: 'error',
    });
    this.assertSessionGeneration(generation);
    if (!response.ok)
      throw new ApiError(
        response.status,
        'DOCUMENT_DOWNLOAD_FAILED',
        'Could not download authorized document. Refresh the packet.',
      );
    const mime = (response.headers.get('content-type') ?? '')
      .split(';')[0]
      .trim()
      .toLowerCase();
    if (
      ![
        'application/pdf',
        ...(isPartyEwayFilePath(path) ? ['image/png', 'image/jpeg'] : []),
      ].includes(mime)
    )
      throw Error('Invalid document response.');
    if (
      Number(response.headers.get('content-length') || 0) > DOCUMENT_MAX_BYTES
    )
      throw Error('Invalid or oversized document response.');
    const bytes = new Uint8Array(await response.arrayBuffer());
    this.assertSessionGeneration(generation);
    return {
      bytes,
      ...validateDocumentFile(
        bytes,
        response.headers.get('content-type'),
        isPartyEwayFilePath(path),
      ),
    };
  }
  async getPdfBytes(path: string): Promise<Uint8Array> {
    if (!isPacketPdfPath(path)) throw Error('Untrusted document path.');
    return (await this.getDocumentFile(path)).bytes;
  }

  async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const generation = this.generation;
    if (!this.isInitialized) {
      await this.init();
    }
    this.assertSessionGeneration(generation);
    if (
      options.expectedDriverId &&
      options.expectedDriverId !== this.verifiedDriverId
    )
      throw new ApiError(
        409,
        'DRIVER_SESSION_CHANGED',
        'Restore the verified Driver session before replaying this action.',
      );

    const url = this.buildUrl(path, options.params);
    const headers = new Headers(options.headers || {});

    if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
      headers.set('Content-Type', 'application/json');
    }
    headers.set('Accept', 'application/json');
    headers.set('X-VT-App', 'driver');
    headers.set('X-VT-Language', useDriverLanguage.getState().language);

    // Always attach Origin header so Better Auth CSRF validation succeeds
    if (!headers.has('Origin')) {
      try {
        headers.set('Origin', new URL(url).origin);
      } catch {
        // Fallback
      }
    }

    // Inject persisted Better Auth session credentials for business API requests
    // Avoid sending old credentials on login/send-otp challenges
    const isAuthChallenge =
      path === '/api/auth/driver/email-otp/send-verification-otp' ||
      path.startsWith('/api/auth/driver/sign-in') ||
      path === '/api/auth/driver/judge-sign-in';
    if (!isAuthChallenge) {
      if (this.tokenCache && !headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${this.tokenCache}`);
      }
      if (this.cookieCache && !headers.has('Cookie')) {
        if (/^(?:__Secure-)?vt-driver\.session_token=/.test(this.cookieCache))
          headers.set('Cookie', this.cookieCache);
      }
    }

    // Support Idempotency-Key on mutations
    if (options.idempotencyKey) {
      headers.set('Idempotency-Key', options.idempotencyKey);
    }

    if (__DEV__) {
      console.log(`🌐 [API REQUEST] ${options.method || 'GET'} ${url}`);
    }

    let response: Response;
    try {
      response = await fetch(url, {
        ...options,
        credentials: Platform.OS === 'web' ? 'include' : 'omit',
        headers,
      });
    } catch (fetchErr: any) {
      if (__DEV__) {
        console.error(
          `❌ [API NETWORK ERROR] ${options.method || 'GET'} ${url}:`,
          fetchErr?.message || fetchErr,
        );
      }
      throw fetchErr;
    }
    this.assertSessionGeneration(generation);

    // Capture Set-Cookie returned by auth endpoints
    const setCookie = response.headers.get('set-cookie');
    if (response.ok && setCookie && path.startsWith('/api/auth/driver/')) {
      await this.saveCookie(setCookie);
      this.assertSessionGeneration(generation);
    }
    this.assertSessionGeneration(generation);

    if (response.status === 204) {
      if (__DEV__) {
        console.log(`📥 [API RESPONSE] 204 (No Content) ${url}`);
      }
      return {} as T;
    }

    let json: any = null;
    try {
      json = await response.json();
    } catch {
      json = {
        error: { message: response.statusText || `HTTP ${response.status}` },
      };
    }
    this.assertSessionGeneration(generation);

    if (__DEV__) {
      console.log(`📥 [API RESPONSE] ${response.status} ${url}`);
    }

    // Capture token if returned by Better Auth sign-in payload
    if (
      response.ok &&
      (path.startsWith('/api/auth/driver/sign-in') ||
        path === '/api/auth/driver/judge-sign-in') &&
      json &&
      typeof json === 'object'
    ) {
      const returnedToken = json.token || json.session?.token;
      if (typeof returnedToken === 'string' && returnedToken) {
        await this.saveToken(returnedToken);
        this.assertSessionGeneration(generation);
      }
    }

    if (!response.ok) {
      const errorPayload = json.error || json || {};
      throw new ApiError(
        response.status,
        errorPayload.code || 'REQUEST_FAILED',
        errorPayload.message || `HTTP ${response.status}`,
        errorPayload.details,
      );
    }

    // Backend returns standard envelope: { data: T } or raw object
    if (json && typeof json === 'object' && 'data' in json) {
      return json.data as T;
    }
    return json as T;
  }

  get<T>(path: string, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, { ...options, method: 'GET' });
  }

  post<T>(path: string, body?: any, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, {
      ...options,
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  put<T>(path: string, body?: any, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, {
      ...options,
      method: 'PUT',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  patch<T>(path: string, body?: any, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, {
      ...options,
      method: 'PATCH',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  delete<T>(path: string, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, { ...options, method: 'DELETE' });
  }
}

export const mobileApi = new MobileHttpClient();

export function generateIdempotencyKey(prefix = 'drv'): string {
  return `${prefix}_${Math.random().toString(36).substring(2)}_${Date.now()}`.slice(
    0,
    64,
  );
}
