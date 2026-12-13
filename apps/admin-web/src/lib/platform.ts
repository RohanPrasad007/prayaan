import {
  adminGeneration,
  adminLogoutPending,
  assertAdminGeneration,
  retireAdminSession,
} from './admin-session';
export type Staff = {
  userId: string;
  email: string | null;
  role: 'SUPER_ADMIN' | 'ADMIN';
};
export type CaseRow = {
  kind: 'SUPPORT' | 'DISPUTE' | 'INCIDENT';
  id: string;
  status: string;
  title: string;
  created_at: string;
  business_id: string;
  business_ref: string;
  assigned_to: string | null;
};
export type CaseDetail = CaseRow & {
  internalState?: string;
  category: string;
  description: string;
  assignedTo: string | null;
  notes: { id: string; body: string; created_by: string; created_at: string }[];
  trip_id?: string;
  order_id?: string;
};
export class PlatformError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
  ) {
    super(message);
  }
}
export async function platformFetch<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  if (adminLogoutPending())
    throw new PlatformError(
      'Admin sign-out requires confirmation. Retry revocation or sign in again.',
      401,
    );
  const generation = adminGeneration();
  const response = await fetch(`/api/v1/platform${path}`, {
    credentials: 'include',
    cache: 'no-store',
    ...init,
    signal: AbortSignal.any([
      ...(init?.signal ? [init.signal] : []),
      AbortSignal.timeout(30000),
    ]),
    headers: {
      ...(init?.body ? { 'content-type': 'application/json' } : {}),
      ...init?.headers,
    },
  });
  const body = await response.json().catch(() => ({}));
  assertAdminGeneration(generation);
  if (!response.ok) {
    if (
      response.status === 401 ||
      body?.error?.code === 'PLATFORM_ACCESS_REQUIRED'
    )
      retireAdminSession('expired');
    throw new PlatformError(
      body?.error?.message || `Request failed (${response.status})`,
      response.status,
      typeof body?.error?.code === 'string' ? body.error.code : undefined,
    );
  }
  return body as T;
}
export function shortDate(value?: string | null) {
  return value
    ? new Intl.DateTimeFormat('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(value))
    : 'No update';
}
