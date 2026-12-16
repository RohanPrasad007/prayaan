'use client';

import { toast } from 'sonner';
import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import {
  X,
  LayoutDashboard,
  PackageSearch,
  Boxes,
  Truck,
  Handshake,
  CreditCard,
  Bell,
  User,
  Headphones,
  ShieldCheck,
  ShieldAlert,
  ChevronRight,
  ShoppingCart,
  LogOut,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { BRAND_CONFIG } from '@/config/brand';
import { cn } from '@/lib/utils';
import { useAuth } from '@/features/auth/auth-context';
import {
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

interface MobileNavProps {
  isOpen: boolean;
  onClose: () => void;
  unreadCount?: number;
}

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/catalogue', label: 'Catalogue', icon: PackageSearch },
  { href: '/cart', label: 'Wholesale Cart', icon: ShoppingCart },
  { href: '/orders', label: 'Orders & Freight', icon: Truck },
  { href: '/operations/address-changes', label: 'Gate reviews', icon: Truck },
  { href: '/negotiations', label: 'Trade Chat', icon: Handshake },
  { href: '/subscription', label: 'Subscription', icon: CreditCard },
  { href: '/notifications', label: 'Notifications', icon: Bell },
  { href: '/issues', label: 'Disputes & Issues', icon: ShieldAlert },
  { href: '/profile', label: 'Profile & Settings', icon: User },
  { href: '/support', label: 'Help & Support', icon: Headphones },
];

export function MobileNav({
  isOpen,
  onClose,
  unreadCount = 0,
}: MobileNavProps) {
  const workflowText = useWorkflowPresentation();

  const vt = useWorkflowMessages();

  const pathname = usePathname();
  const { user, signOut } = useAuth();
  const accountName =
    user?.businessName ||
    user?.business?.name ||
    user?.contactPerson ||
    user?.email ||
    vt('m3f65c0eebb70');
  const initials =
    accountName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part: string) => part[0]?.toUpperCase())
      .join('') || 'V';

  return (
    <DialogPrimitive.Root
      open={isOpen}
      onOpenChange={(open) => !open && onClose()}
    >
      <DialogPrimitive.Portal>
        {/* Backdrop */}
        <DialogPrimitive.Overlay className="data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 fixed inset-0 z-50 bg-[#112218]/50 backdrop-blur-xs" />

        {/* Slide-out Sheet */}
        <DialogPrimitive.Content className="shadow-earth-lg data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:slide-out-to-left data-[state=open]:slide-in-from-left fixed inset-y-0 left-0 z-50 flex w-full max-w-xs flex-col justify-between border-r border-border bg-card p-5 duration-300">
          <div className="space-y-5">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-border pb-3.5">
              <Link
                href="/"
                onClick={onClose}
                className="flex items-center gap-2.5"
              >
                <div className="font-space shadow-stamp-sm flex h-8 w-8 items-center justify-center rounded-lg border border-primary/80 bg-primary text-lg font-bold text-white">
                  {BRAND_CONFIG.name.charAt(0)}
                </div>
                <div className="flex flex-col">
                  <span className="font-space text-base leading-tight font-bold text-foreground">
                    {BRAND_CONFIG.name}
                  </span>
                  <span className="font-mono text-[10px] text-muted-foreground uppercase">
                    {vt('m5940a109dee6')}
                  </span>
                </div>
              </Link>

              <DialogPrimitive.Close className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
                <X className="h-5 w-5" />
                <span className="sr-only">{vt('m99904db30de4')}</span>
              </DialogPrimitive.Close>
            </div>

            {/* Vendor Profile Pill */}
            <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/60 p-3">
              <div className="font-space flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-primary/25 bg-accent text-sm font-bold text-primary">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="font-space truncate text-xs font-bold text-foreground">
                  {vt('m4927a723a28f')} {accountName}
                </h4>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <Badge variant="secondary" className="px-1 py-0 text-[9px]">
                    {vt('mf8aa82b42d07')}
                  </Badge>
                  {user?.isVerified && (
                    <span className="flex items-center font-mono text-[10px] font-bold text-[#15803D]">
                      <ShieldCheck className="mr-0.5 h-3 w-3" />{' '}
                      {vt('m4f7838402f37')}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Navigation links */}
            <nav className="space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive =
                  pathname === item.href ||
                  (item.href !== '/' && pathname.startsWith(item.href));

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onClose}
                    className={cn(
                      'flex items-center justify-between rounded px-3 py-2.5 font-sans text-sm font-medium transition-colors',
                      isActive
                        ? 'border-l-4 border-primary bg-accent font-semibold text-primary'
                        : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <Icon
                        className={cn(
                          'h-4 w-4',
                          isActive ? 'text-primary' : 'text-muted-foreground',
                        )}
                      />
                      <span>{workflowText(item.label)}</span>
                    </div>

                    {item.label === 'Notifications' && unreadCount > 0 ? (
                      <span className="rounded-full bg-primary px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                        {unreadCount}
                      </span>
                    ) : (
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    )}
                  </Link>
                );
              })}
            </nav>

            {/* Mobile Sign Out Action */}
            <div className="border-t border-border pt-2">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await signOut();
                    onClose();
                  } catch {
                    toast.error(
                      workflowText('Sign out failed. Please try again.'),
                    );
                  }
                }}
                className="flex w-full cursor-pointer items-center gap-3 rounded px-3 py-2 text-sm font-bold text-[#DC2626] transition-colors hover:bg-[#FEF2F2]"
              >
                <LogOut className="h-4 w-4 text-[#DC2626]" />
                <span>{vt('m0b184bc5d534')}</span>
              </button>
            </div>
          </div>

          {/* Footer Demo Disclaimer */}
          <div className="space-y-2 border-t border-border pt-4 text-center">
            <Badge variant="demo" className="text-[10px]">
              {vt('m860643e6512a')}
            </Badge>
            <p className="font-mono text-[10px] text-muted-foreground">
              {BRAND_CONFIG.name} {vt('m23dc8f56a689')}
            </p>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
