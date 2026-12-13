import { createRepositoryProxy } from './base.repository';
import { apiAuthRepository } from '@/api/repositories/apiAuth.repository';
import { OwnerProfile, OwnerBusiness } from '@/models';
import type { FleetContext } from '@/api/fleet-context';

export interface AuthUser {
  userId: string;
  email?: string | null;
  phoneNumber?: string | null;
  profile?: OwnerProfile | null;
  businesses?:
    | (OwnerBusiness | { id?: string; businessId?: string; name?: string })[]
    | null;
}

export interface AuthSession {
  fleetContext?: FleetContext;
  phone: string;
  email?: string;
  userId?: string;
  token: string;
  active: boolean;
  signedInAt: string;
  expiresAt?: string;
  user?: AuthUser;
}

export const DEFAULT_SESSION_TTL_HOURS = 24;

export type AuthRepository = typeof apiAuthRepository;
export const authRepository = createRepositoryProxy(() => apiAuthRepository);
