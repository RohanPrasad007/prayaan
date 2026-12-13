'use client';

import { toast } from 'sonner';
import React, { useState, useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Boxes,
  PackageSearch,
  Truck,
  Handshake,
  CreditCard,
  Bell,
  User,
  LayoutDashboard,
  Menu,
  ShieldCheck,
  ShieldAlert,
  LogOut,
  ShoppingCart,
  ChevronDown,
  ArrowRight,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { BRAND_CONFIG } from '@/config/brand';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { MobileNav } from './mobile-nav';
import { notificationService, cartService } from '@/services';
import { NotificationItem } from '@/types/notification';
import { useAuth } from '@/features/auth/auth-context';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { vendorQueryKeys } from '@/features/query/keys';
import { isValidUuid } from '@/lib/api-client';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/orders', label: 'Orders & Freight', icon: Truck },
  { href: '/operations/address-changes', label: 'Gate reviews', icon: Truck },
  { href: '/negotiations', label: 'Trade Chat', icon: Handshake },
  { href: '/subscription', label: 'Subscription', icon: CreditCard },
];

export function AppHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, status, signOut } = useAuth();
  const { activeBusinessId } = useWorkspace();
  const queryClient = useQueryClient();
  const notificationBusinessId =
    activeBusinessId || user?.business?.id || user?.id || '';
  const notificationBaseKey = vendorQueryKeys.notifications(
    user?.id ?? '',
    notificationBusinessId,
  );

  const notificationsKey = [...notificationBaseKey, 'page', ''] as const;
  const previousPathname = useRef(pathname);
  const notificationsQuery = useQuery({
    queryKey: notificationsKey,
    queryFn: () => notificationService.getInboxPage(notificationBusinessId),
    enabled: status === 'authenticated' && Boolean(user?.id),
  });
  const recentNotifications: NotificationItem[] = (
    notificationsQuery.data?.items ?? []
  ).slice(0, 4);
  const unreadCount = notificationsQuery.data?.unreadCount ?? null;
  const markRead = useMutation({
    mutationFn: ({ id }: { id: string; key: typeof notificationsKey }) =>
      notificationService.markAsRead(id),
    onSuccess: (_result, { id, key }) => {
      queryClient.setQueryData<
        Awaited<ReturnType<typeof notificationService.getInboxPage>>
      >(key, (page) =>
        page
          ? {
              ...page,
              unreadCount:
                page.unreadCount === null
                  ? null
                  : Math.max(
                      0,
                      page.unreadCount -
                        (page.items.some(
                          (item) => item.id === id && !item.isRead,
                        )
                          ? 1
                          : 0),
                    ),
              items: page.items.map((item) =>
                item.id === id ? { ...item, isRead: true } : item,
              ),
            }
          : page,
      );
      void queryClient.invalidateQueries({ queryKey: key.slice(0, 4) });
    },
  });
  useEffect(() => {
    if (previousPathname.current === pathname) return;
    previousPathname.current = pathname;
    if (status === 'authenticated' && user?.id) {
      void queryClient.invalidateQueries({
        queryKey: vendorQueryKeys.notifications(
          user.id,
          notificationBusinessId,
        ),
      });
    }
  }, [pathname, status, user?.id, notificationBusinessId, queryClient]);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [megaMenuOpen, setMegaMenuOpen] = useState(false);
  const [cartItemCount, setCartItemCount] = useState(0);

  useEffect(() => {
    if (status !== 'authenticated') {
      setCartItemCount(0);
      return;
    }

    const businessId = user?.business?.id;
    if (businessId && isValidUuid(businessId)) {
      cartService
        .getCart()
        .then((c) => setCartItemCount(c.itemCount))
        .catch(() => {});
    } else {
      setCartItemCount(0);
    }
  }, [pathname, status, user?.business?.id]);

  // Hide on public home screen or auth screens
  if (
    pathname === '/' ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/register') ||
    pathname.startsWith('/onboarding')
  ) {
    return null;
  }

  const handleMarkAsRead = async (id: string) => {
    if (markRead.isPending) return;
    try {
      await markRead.mutateAsync({ id, key: notificationsKey });
    } catch {
      toast.error('Could not mark notification as read. Please try again.');
    }
  };

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-[#104426] bg-[#165B33] text-white shadow-sm">
        <div className="container mx-auto flex h-16 items-center justify-between px-3 sm:px-6">
          {/* Logo & Mobile Menu Toggle */}
          <div className="flex items-center gap-2.5 sm:gap-5">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-2 text-white/90 transition-colors hover:bg-white/10 hover:text-white lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            <Link href="/" className="flex items-center gap-2.5">
              <div className="font-space flex h-9 w-9 items-center justify-center rounded-lg border border-white/25 bg-white/15 text-xl font-bold text-white shadow-xs">
                {BRAND_CONFIG.name.charAt(0)}
              </div>
              <div className="flex flex-col">
                <span className="font-space text-lg leading-tight font-bold tracking-tight text-white">
                  {BRAND_CONFIG.name}
                </span>
                <span className="font-mono text-[10px] tracking-wider text-white/75 uppercase">
                  Universal B2B Trade
                </span>
              </div>
            </Link>
          </div>

          {/* Desktop Navigation Links with Catalogue Mega-Menu */}
          <nav
            aria-label="Main navigation"
            className="hidden items-center gap-1 text-sm font-medium lg:flex"
          >
            <Link
              href="/dashboard"
              className={cn(
                'flex items-center gap-1.5 rounded px-3 py-2 font-sans transition-colors',
                pathname.startsWith('/dashboard')
                  ? 'rounded-full bg-white/15 font-semibold text-white'
                  : 'rounded-full text-white/85 hover:bg-white/10 hover:text-white',
              )}
            >
              <LayoutDashboard
                className={cn(
                  'h-4 w-4',
                  pathname.startsWith('/dashboard')
                    ? 'text-[#86EFAC]'
                    : 'text-white/85',
                )}
              />
              <span>Dashboard</span>
            </Link>

            <Link
              href="/catalogue"
              className={cn(
                'flex items-center gap-1.5 rounded-full px-3 py-2 font-sans transition-colors',
                pathname.startsWith('/catalogue')
                  ? 'bg-white/15 font-semibold text-white'
                  : 'text-white/85 hover:bg-white/10 hover:text-white',
              )}
            >
              <PackageSearch
                className={cn(
                  'h-4 w-4',
                  pathname.startsWith('/catalogue')
                    ? 'text-[#86EFAC]'
                    : 'text-white/75',
                )}
              />
              <span>Catalogue</span>
            </Link>

            {NAV_ITEMS.slice(1).map((item) => {
              const Icon = item.icon;
              const isActive = pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'flex items-center gap-1.5 rounded px-3 py-2 font-sans transition-colors',
                    isActive
                      ? 'rounded-full bg-white/15 font-semibold text-white'
                      : 'rounded-full text-white/85 hover:bg-white/10 hover:text-white',
                  )}
                >
                  <Icon
                    className={cn(
                      'h-4 w-4',
                      isActive ? 'text-[#86EFAC]' : 'text-white/75',
                    )}
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Action Icons: Cart, Notifications & Profile */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Wholesale Cart Link */}
            <Link
              href="/cart"
              aria-label={`Wholesale Cart, ${cartItemCount} lots`}
              className="relative rounded-lg p-2 text-white/90 transition-colors hover:bg-white/10 hover:text-white"
            >
              <ShoppingCart className="h-5 w-5" />
              {cartItemCount > 0 && (
                <span className="absolute top-1.5 right-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#16A34A] px-1 font-mono text-[10px] font-bold text-white ring-2 ring-[#165B33]">
                  {cartItemCount}
                </span>
              )}
            </Link>

            {/* Notifications Dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label={
                    unreadCount === null
                      ? 'Notifications, unread count unavailable'
                      : `Notifications, ${unreadCount ?? '?'} unread`
                  }
                  className="relative rounded-lg p-2 text-white/90 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <Bell className="h-5 w-5" />
                  {(unreadCount ?? 0) > 0 && (
                    <span className="absolute top-1.5 right-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#16A34A] px-1 font-mono text-[10px] font-bold text-white ring-2 ring-[#165B33]">
                      {unreadCount ?? '?'}
                    </span>
                  )}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="shadow-earth w-80 rounded-xl border border-border bg-card p-0"
              >
                <div className="flex items-center justify-between border-b border-border bg-muted/60 p-3">
                  <span className="font-space text-xs font-bold text-foreground">
                    Recent Notifications
                  </span>
                  <Link
                    href="/notifications"
                    className="font-mono text-[11px] font-bold text-primary hover:underline"
                  >
                    View All
                  </Link>
                </div>
                <div className="max-h-72 divide-y divide-border overflow-y-auto">
                  {notificationsQuery.isError ? (
                    <div className="p-4 text-center text-xs text-primary">
                      Notifications unavailable. Open the Notification Center to
                      retry.
                    </div>
                  ) : recentNotifications.length === 0 ? (
                    <div className="p-4 text-center text-xs text-muted-foreground">
                      No notifications yet
                    </div>
                  ) : (
                    recentNotifications.map((n) => (
                      <button
                        type="button"
                        key={n.id}
                        onClick={() => {
                          router.push(n.deepLink || '/notifications');
                          if (!n.isRead) void handleMarkAsRead(n.id);
                        }}
                        className={cn(
                          'w-full cursor-pointer p-3 text-left text-xs transition-colors hover:bg-muted/60',
                          !n.isRead && 'bg-accent/50',
                        )}
                      >
                        <div className="flex items-start justify-between gap-1">
                          <div className="space-y-0.5">
                            {n.badgeLabel && (
                              <span
                                className={cn(
                                  'py-0.2 mr-1 inline-block rounded-md border px-1.5 font-mono text-[9px] font-bold',
                                  n.context === 'INBOUND_PROCUREMENT'
                                    ? 'border-[#15803D]/30 bg-[#DCFCE7] text-[#15803D]'
                                    : 'border-primary/30 bg-accent text-primary',
                                )}
                              >
                                {n.badgeLabel}
                              </span>
                            )}
                            <p className="inline font-semibold text-foreground">
                              {n.title}
                            </p>
                          </div>
                          {!n.isRead && (
                            <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#16A34A]" />
                          )}
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground">
                          {n.message}
                        </p>
                      </button>
                    ))
                  )}
                </div>
                <div className="border-t border-border bg-muted/60 p-2 text-center">
                  <Link
                    href="/notifications"
                    className="block text-xs font-semibold text-primary hover:underline"
                  >
                    Open Notification Center
                  </Link>
                </div>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Account Menu */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="flex cursor-pointer items-center gap-2 rounded-lg border border-transparent p-1 pl-2 transition-colors hover:border-white/20 hover:bg-white/10"
                >
                  <span className="sr-only">User account menu</span>
                  <div className="font-space flex h-8 w-8 items-center justify-center rounded-lg border border-white/25 bg-white/15 text-xs font-bold text-white">
                    {user?.businessName
                      ? user.businessName.slice(0, 2).toUpperCase()
                      : user?.contactPerson
                        ? user.contactPerson.slice(0, 2).toUpperCase()
                        : `${BRAND_CONFIG.name}`}
                  </div>
                  <div className="hidden flex-col text-left md:flex">
                    <span className="max-w-[140px] truncate text-xs leading-tight font-semibold text-white">
                      Vendor ·{' '}
                      {user?.businessName ||
                        user?.contactPerson ||
                        user?.email ||
                        'Merchant Account'}
                    </span>
                    <span className="font-mono text-[10px] text-white/75">
                      {user?.business ? 'Vendor' : 'Unregistered Merchant'}
                    </span>
                  </div>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="shadow-earth w-60 rounded-xl border border-border bg-card p-1"
              >
                <DropdownMenuLabel className="p-2.5">
                  <div className="flex flex-col">
                    <span className="font-space truncate text-sm font-bold text-foreground">
                      Vendor ·{' '}
                      {user?.businessName ||
                        user?.contactPerson ||
                        `${BRAND_CONFIG.name} Merchant`}
                    </span>
                    <span className="truncate text-[11px] font-normal text-muted-foreground">
                      {user?.email || 'Active Session'}
                    </span>
                    <div className="mt-2 flex items-center gap-1.5">
                      <Badge variant="secondary" className="text-[9px]">
                        {user?.business ? 'Vendor' : 'Personal Profile'}
                      </Badge>
                      {user?.isVerified && (
                        <Badge variant="success" className="text-[9px]">
                          Verified
                        </Badge>
                      )}
                    </div>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator className="bg-border" />
                <DropdownMenuItem asChild>
                  <Link
                    href="/profile"
                    className="flex cursor-pointer items-center gap-2 text-foreground hover:bg-muted"
                  >
                    <User className="h-4 w-4 text-muted-foreground" />
                    <span>Company Profile &amp; KYC</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link
                    href="/issues"
                    className="flex cursor-pointer items-center gap-2 text-foreground hover:bg-muted"
                  >
                    <ShieldAlert className="h-4 w-4 text-[#DC2626]" />
                    <span>Disputes &amp; Trade Claims</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link
                    href="/subscription"
                    className="flex cursor-pointer items-center gap-2 text-foreground hover:bg-muted"
                  >
                    <CreditCard className="h-4 w-4 text-muted-foreground" />
                    <span>Trade Credit &amp; Subscription</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link
                    href="/support"
                    className="flex cursor-pointer items-center gap-2 text-foreground hover:bg-muted"
                  >
                    <ShieldCheck className="h-4 w-4 text-muted-foreground" />
                    <span>Enterprise Support Desk</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator className="bg-border" />
                <DropdownMenuItem
                  onClick={async () => {
                    try {
                      await signOut();
                    } catch {
                      toast.error('Sign out failed. Please try again.');
                    }
                  }}
                  className="flex cursor-pointer items-center gap-2 text-[#DC2626] hover:bg-[#FEF2F2]"
                >
                  <LogOut className="h-4 w-4 text-[#DC2626]" />
                  <span className="font-bold">Sign Out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      {/* Mobile Drawer */}
      <MobileNav
        isOpen={mobileNavOpen}
        onClose={() => setMobileNavOpen(false)}
        unreadCount={unreadCount ?? undefined}
      />
    </>
  );
}
