'use client';
import { feedbackCopy } from '@vt/i18n';
import { useOptionalVtLanguage } from '@vt/i18n/react';
import { useNotificationPresentation } from '@/i18n/notification-presentation';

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
import { VendorLanguageControls } from '@/app/language-provider';
import { notificationService, cartService } from '@/services';
import { NotificationItem } from '@/types/notification';
import { useAuth } from '@/features/auth/auth-context';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { vendorQueryKeys } from '@/features/query/keys';
import { isValidUuid } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import {
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/orders', label: 'Orders & Freight', icon: Truck },
  { href: '/operations/address-changes', label: 'Gate reviews', icon: Truck },
  { href: '/negotiations', label: 'Trade Chat', icon: Handshake },
  { href: '/subscription', label: 'Subscription', icon: CreditCard },
];

export function AppHeader() {
  const feedbackText = feedbackCopy(useOptionalVtLanguage().language);
  const presentNotification = useNotificationPresentation();
  const workflowText = useWorkflowPresentation();

  const vt = useWorkflowMessages();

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

  // The public home page owns its own header. Auth routes keep language access
  // in a lightweight header without mounting the signed-in navigation controls.
  if (pathname === '/') return null;
  if (
    pathname.startsWith('/login') ||
    pathname.startsWith('/register') ||
    pathname.startsWith('/onboarding')
  ) {
    return (
      <header className="border-b border-[#104426] bg-[#165B33] text-white">
        <div className="container mx-auto flex min-h-16 items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="font-space text-lg font-bold text-white">
            {BRAND_CONFIG.name}
          </Link>
          <VendorLanguageControls />
        </div>
      </header>
    );
  }

  const handleMarkAsRead = async (id: string) => {
    if (markRead.isPending) return;
    try {
      await markRead.mutateAsync({ id, key: notificationsKey });
    } catch {
      toast.error(
        workflowText('Could not mark notification as read. Please try again.'),
      );
    }
  };

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-[#104426] bg-[#165B33] text-white shadow-sm">
        <div className="container mx-auto flex min-h-16 items-center justify-between gap-2 px-3 py-2 sm:gap-4 sm:px-6">
          {/* Logo & Mobile Menu Toggle */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-5">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label={vt('mef373a9f3656')}
              className="flex h-11 w-11 items-center justify-center rounded-lg text-white/90 transition-colors hover:bg-white/10 hover:text-white 2xl:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            <Link
              href="/"
              aria-label={BRAND_CONFIG.name}
              className="flex items-center gap-2.5"
            >
              <div className="font-space flex h-9 w-9 items-center justify-center rounded-lg border border-white/25 bg-white/15 text-xl font-bold text-white shadow-xs">
                {BRAND_CONFIG.name.charAt(0)}
              </div>
              <div className="hidden flex-col sm:flex">
                <span className="font-space text-lg leading-tight font-bold tracking-tight text-white">
                  {BRAND_CONFIG.name}
                </span>
                <span className="font-mono text-[10px] tracking-wider text-white/75 uppercase">
                  {vt('m5595ca842e4a')}
                </span>
              </div>
            </Link>
          </div>

          {/* Desktop Navigation Links with Catalogue Mega-Menu */}
          <nav
            aria-label={vt('meb355944b92d')}
            className="hidden items-center gap-1 text-sm font-medium 2xl:flex"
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
              <span>{vt('m67b696468610')}</span>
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
              <span>{vt('m103451395067')}</span>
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
                  <span>{workflowText(item.label)}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Action Icons: Cart, Notifications & Profile */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-3">
            <VendorLanguageControls />
            {/* Wholesale Cart Link */}
            <Link
              href="/cart"
              aria-label={vt('m8a58502f92f9', { v0: cartItemCount })}
              className="relative flex h-11 w-10 shrink-0 items-center justify-center rounded-lg text-white/90 transition-colors hover:bg-white/10 hover:text-white"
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
                      ? vt('m232f417a0bff')
                      : vt('mcd278bcc6af8', { v0: unreadCount ?? '?' })
                  }
                  className="relative flex h-11 w-10 shrink-0 items-center justify-center rounded-lg text-white/90 transition-colors hover:bg-white/10 hover:text-white"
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
                    {vt('mc6da93298946')}
                  </span>
                  <Link
                    href="/notifications"
                    className="font-mono text-[11px] font-bold text-primary hover:underline"
                  >
                    {vt('mff5573a6f287')}
                  </Link>
                </div>
                <div className="max-h-72 divide-y divide-border overflow-y-auto">
                  {notificationsQuery.isError ? (
                    <div className="p-4 text-center text-xs text-primary">
                      {vt('m839c17852607')}
                    </div>
                  ) : recentNotifications.length === 0 ? (
                    <div className="p-4 text-center text-xs text-muted-foreground">
                      {vt('m37ecf3603dbf')}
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
                              {presentNotification(n).title}
                            </p>
                          </div>
                          {!n.isRead && (
                            <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#16A34A]" />
                          )}
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground">
                          {presentNotification(n).body}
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
                    {vt('m65dc68fb3f15')}
                  </Link>
                </div>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Account Menu */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-transparent p-1 transition-colors hover:border-white/20 hover:bg-white/10 sm:pl-2"
                >
                  <span className="sr-only">{vt('m975a7668c7d1')}</span>
                  <div className="font-space flex h-8 w-8 items-center justify-center rounded-lg border border-white/25 bg-white/15 text-xs font-bold text-white">
                    {user?.businessName
                      ? user.businessName.slice(0, 2).toUpperCase()
                      : user?.contactPerson
                        ? user.contactPerson.slice(0, 2).toUpperCase()
                        : `${BRAND_CONFIG.name}`}
                  </div>
                  <div className="hidden flex-col text-left md:flex">
                    <span className="max-w-[140px] truncate text-xs leading-tight font-semibold text-white">
                      {vt('m4927a723a28f')}{' '}
                      {user?.businessName ||
                        user?.contactPerson ||
                        user?.email ||
                        vt('mb42406aa8285')}
                    </span>
                    <span className="font-mono text-[10px] text-white/75">
                      {user?.business
                        ? vt('mf8aa82b42d07')
                        : vt('m0b77be4b8eb4')}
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
                      {vt('m4927a723a28f')}{' '}
                      {user?.businessName ||
                        user?.contactPerson ||
                        vt('m991398f04af2', { v0: BRAND_CONFIG.name })}
                    </span>
                    <span className="truncate text-[11px] font-normal text-muted-foreground">
                      {user?.email || vt('m71ebf0d840b3')}
                    </span>
                    <div className="mt-2 flex items-center gap-1.5">
                      <Badge variant="secondary" className="text-[9px]">
                        {user?.business
                          ? vt('mf8aa82b42d07')
                          : vt('me705cca5a61b')}
                      </Badge>
                      {user?.isVerified && (
                        <Badge variant="success" className="text-[9px]">
                          {vt('m4f7838402f37')}
                        </Badge>
                      )}
                    </div>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator className="bg-border" />
                <DropdownMenuItem asChild>
                  <Link
                    href={`/feedback?from=${encodeURIComponent(pathname)}`}
                    className="flex min-h-11 items-center gap-2"
                  >
                    <Handshake className="h-4 w-4" aria-hidden="true" />
                    {feedbackText.title}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link
                    href="/profile"
                    className="flex cursor-pointer items-center gap-2 text-foreground hover:bg-muted"
                  >
                    <User className="h-4 w-4 text-muted-foreground" />
                    <span>{vt('m928a14627ab8')}</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link
                    href="/issues"
                    className="flex cursor-pointer items-center gap-2 text-foreground hover:bg-muted"
                  >
                    <ShieldAlert className="h-4 w-4 text-[#DC2626]" />
                    <span>{vt('m0e0b8e499b9e')}</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link
                    href="/subscription"
                    className="flex cursor-pointer items-center gap-2 text-foreground hover:bg-muted"
                  >
                    <CreditCard className="h-4 w-4 text-muted-foreground" />
                    <span>{vt('m297a95b03dbc')}</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link
                    href="/support"
                    className="flex cursor-pointer items-center gap-2 text-foreground hover:bg-muted"
                  >
                    <ShieldCheck className="h-4 w-4 text-muted-foreground" />
                    <span>{vt('m5fbd4cd0423c')}</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator className="bg-border" />
                <DropdownMenuItem
                  onClick={async () => {
                    try {
                      await signOut();
                    } catch {
                      toast.error(
                        workflowText('Sign out failed. Please try again.'),
                      );
                    }
                  }}
                  className="flex cursor-pointer items-center gap-2 text-[#DC2626] hover:bg-[#FEF2F2]"
                >
                  <LogOut className="h-4 w-4 text-[#DC2626]" />
                  <span className="font-bold">{vt('m0b184bc5d534')}</span>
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
