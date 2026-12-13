'use client';

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useMemo,
} from 'react';
import { MerchantProfile } from '@/types/b2b-platform';
import { useAuth } from '@/features/auth/auth-context';
import { usePathname, useSearchParams, useRouter } from 'next/navigation';
import {
  readVendorMode,
  saveVendorMode,
  requestedVendorMode,
} from './workspace-preference';

export const DEFAULT_MERCHANT_PROFILE: MerchantProfile = {
  userId: '',
  vendorId: '',
  companyName: 'Merchant Account',
  contactPerson: 'Merchant',
  gstin: '',
  phone: '',
  activeWorkspace: 'BUYER',

  profile: {
    auth_user_id: '',
    display_name: 'Merchant',
    status: 'ACTIVE',
    created_at: '',
  },
  business: undefined,
  membership: {
    id: '',
    business_id: '',
    auth_user_id: '',
    role: 'OWNER',
    status: 'ACTIVE',
    created_at: '',
  },
  capabilities: [],
};

interface WorkspaceContextType {
  currentUser: MerchantProfile;
  activeWorkspace: 'BUYER' | 'SELLER';
  activeBusinessId: string;
  setActiveWorkspace: (mode: 'BUYER' | 'SELLER' | 'buyer' | 'supplier') => void;
  switchWorkspace: (mode: 'BUYER' | 'SELLER') => void;
  toggleWorkspace: () => void;
  hasCapability: (cap: 'BUYER' | 'SELLER' | 'FLEET_OPERATOR') => boolean;
  workspaceLabel: string;
}

const WorkspaceContext = createContext<WorkspaceContextType | undefined>(
  undefined,
);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const { user, status, verificationPaused } = useAuth();
  // Keep the same mounted draft scope while the AuthProvider hides/inerts it.
  // This is retention only, never restored authority or a session fallback.
  const ready =
    (status === 'authenticated' || verificationPaused) && user?.business?.id;
  return (
    <ScopedWorkspace
      key={ready ? `${user.id}:${user.business!.id}` : 'guest'}
      user={ready ? user : null}
    >
      {children}
    </ScopedWorkspace>
  );
}
function ScopedWorkspace({
  user,
  children,
}: {
  user: import('@/types/vendor').VendorProfile | null;
  children: React.ReactNode;
}) {
  const capabilities =
    user?.capabilities?.filter(
      (c) =>
        c.status === 'ACTIVE' &&
        (c.capability === 'BUYER' || c.capability === 'SELLER'),
    ) ?? [];
  const businessId = user?.business?.id ?? '';
  const buyerPermitted = capabilities.some((c) => c.capability === 'BUYER'),
    sellerPermitted = capabilities.some((c) => c.capability === 'SELLER');
  const firstPermitted = buyerPermitted
    ? 'BUYER'
    : sellerPermitted
      ? 'SELLER'
      : 'BUYER';
  const userId = user?.id ?? '';
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const requestedMode = requestedVendorMode(pathname, searchParams.get('tab'));
  const allowed = useMemo(
    () => [
      ...(buyerPermitted ? ['BUYER' as const] : []),
      ...(sellerPermitted ? ['SELLER' as const] : []),
    ],
    [buyerPermitted, sellerPermitted],
  );
  const [mode, setMode] = useState<'BUYER' | 'SELLER'>(() =>
    readVendorMode(userId, businessId, allowed),
  );
  useEffect(() => {
    if (!userId || !businessId) return;
    if (requestedMode && allowed.includes(requestedMode)) {
      setMode(requestedMode);
      saveVendorMode(userId, businessId, requestedMode, allowed);
    } else
      setMode((current) =>
        allowed.includes(current) ? current : firstPermitted,
      );
  }, [userId, businessId, requestedMode, allowed, firstPermitted]);
  const hasCapability = (cap: 'BUYER' | 'SELLER' | 'FLEET_OPERATOR') =>
    capabilities.some((c) => c.capability === cap);
  const activeWorkspace =
    requestedMode && allowed.includes(requestedMode)
      ? requestedMode
      : hasCapability(mode)
        ? mode
        : firstPermitted;
  const setActiveWorkspace = (
    next: 'BUYER' | 'SELLER' | 'buyer' | 'supplier',
  ) => {
    const selected =
      next === 'SELLER' || next === 'supplier' ? 'SELLER' : 'BUYER';
    if (!hasCapability(selected)) return;
    setMode(selected);
    if (requestedMode && selected !== requestedMode) {
      const params = new URLSearchParams(searchParams.toString());
      params.set('tab', selected === 'SELLER' ? 'selling' : 'buying');
      router.push(`/dashboard?${params.toString()}`);
    }
    saveVendorMode(
      userId,
      businessId,
      selected,
      capabilities.map((c) => c.capability as 'BUYER' | 'SELLER'),
    );
  };
  const currentUser: MerchantProfile =
    user && user.business
      ? {
          ...DEFAULT_MERCHANT_PROFILE,
          userId: user.id,
          vendorId: businessId,
          companyName: user.businessName,
          contactPerson: user.contactPerson,
          gstin: user.gstin ?? '',
          phone: user.phone,
          activeWorkspace,
          profile: {
            auth_user_id: user.id,
            display_name: user.contactPerson,
            status: 'ACTIVE',
            created_at: '',
          },
          business: {
            ...user.business,
            status: 'ACTIVE',
            city: user.business.city ?? '',
            state: user.business.state ?? '',
          },
          membership: {
            id: '',
            business_id: businessId,
            auth_user_id: user.id,
            role: 'MEMBER',
            status: 'ACTIVE',
            created_at: '',
          },
          capabilities: capabilities.map((c) => ({
            business_id: businessId,
            capability: c.capability as 'BUYER' | 'SELLER',
            status: 'ACTIVE',
          })),
        }
      : { ...DEFAULT_MERCHANT_PROFILE, activeWorkspace };
  return (
    <WorkspaceContext.Provider
      value={{
        currentUser,
        activeWorkspace,
        activeBusinessId: businessId,
        setActiveWorkspace,
        switchWorkspace: setActiveWorkspace,
        toggleWorkspace: () =>
          setActiveWorkspace(activeWorkspace === 'BUYER' ? 'SELLER' : 'BUYER'),
        hasCapability,
        workspaceLabel:
          activeWorkspace === 'BUYER'
            ? 'Procurement Desk (Buying)'
            : 'Supplier Hub (Selling)',
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) {
    throw new Error('useWorkspace must be used within a WorkspaceProvider');
  }
  return context;
}
