import React, { useState, useEffect, useRef } from 'react';
import { feedbackCopy } from '@vt/i18n';
import { useVtNamespace } from '@vt/i18n/react';
import { indianLocales } from '@vt/i18n';
import { NavLink, useLocation } from '@/lib/navigation';
import { ROUTES } from '@/routes/paths';
import { useAppStore } from '@/stores';
import { subscriptionService } from '@/services/subscription.service';
import { notificationService } from '@/services/notification.service';
import { toast } from 'sonner';
import { BRAND_CONFIG } from '@/config/brand';
import { useAuth } from '@/context/AuthContext';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { PrayaanLeafLogo } from '@/components/common/PrayaanBrand';
import {
  LayoutDashboard,
  ClipboardList,
  Receipt,
  Route,
  Truck,
  Users,
  Bell,
  CreditCard,
  User,
  Lock,
  Sprout,
  X,
} from 'lucide-react';

export interface SidebarProps {
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  mobileOpen = false,
  onMobileClose,
}) => {
  const { t, language } = useVtNamespace('vtFleetNavigation');
  const emergencyTitle = useRef(t('emergency'));
  useEffect(() => {
    emergencyTitle.current = t('emergency');
  }, [t]);
  const location = useLocation();
  const { session } = useAuth();
  const userId = session?.user?.userId ?? session?.userId ?? '';
  const businessId = apiOwnerRepository.getActiveBusinessId();
  const [hasActiveSub, setHasActiveSub] = useState<boolean>(true);
  const [unreadNotifications, setUnreadNotifications] = useState<number | null>(
    null,
  );
  const seenAlerts = useRef<Set<string> | null>(null);
  const { isLocked = false, unreadRequests = 0 } = useAppStore() as any;

  useEffect(() => {
    let active = true;
    seenAlerts.current = null;
    setUnreadNotifications(null);
    if (!userId || !businessId) return;
    const refreshAlerts = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const page = await notificationService.getInboxPage(businessId);
        const notices = page.items;
        if (!active) return;
        setUnreadNotifications(page.unreadCount);
        const current = new Set(
          notices
            .filter((notice) => notice.kind === 'DRIVER_SOS' && notice.unread)
            .map((notice) => notice.id),
        );
        if (seenAlerts.current) {
          const newAlert = notices.find(
            (notice) =>
              notice.kind === 'DRIVER_SOS' &&
              notice.unread &&
              !seenAlerts.current?.has(notice.id),
          );
          if (newAlert)
            toast.error(emergencyTitle.current, {
              description: newAlert.message,
              duration: 20000,
            });
        }
        seenAlerts.current = current;
      } catch {
        // Preserve the last known count until the next poll.
      }
    };
    void refreshAlerts();
    const timer = window.setInterval(() => void refreshAlerts(), 10000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [businessId, userId]);

  useEffect(() => {
    let isMounted = true;
    subscriptionService
      .getCurrentSubscription()
      .then((sub) => {
        if (isMounted) {
          setHasActiveSub(sub?.status === 'ACTIVE');
        }
      })
      .catch(() => {
        if (isMounted) {
          setHasActiveSub(false);
        }
      });
    return () => {
      isMounted = false;
    };
  }, [location.pathname]);

  const isSubscriptionRoute =
    location.pathname.startsWith(ROUTES.SUBSCRIPTION) ||
    location.pathname.startsWith('/subscriptions');
  const shouldShowLocked = isLocked || !hasActiveSub;

  const NAV_ITEMS = [
    {
      name: t('dashboard'),
      path: ROUTES.DASHBOARD,
      icon: LayoutDashboard,
      count: 0,
    },
    {
      name: t('transportRequests'),
      path: ROUTES.TRANSPORT_REQUESTS,
      icon: ClipboardList,
      count: unreadRequests,
    },
    {
      name: t('quotes'),
      path: ROUTES.QUOTES,
      icon: Receipt,
      count: 0,
    },
    {
      name: t('assignments'),
      path: ROUTES.ASSIGNMENTS,
      icon: Route,
      count: 0,
    },
    {
      name: t('payments'),
      path: ROUTES.FREIGHT_PAYMENTS,
      icon: CreditCard,
      count: 0,
    },
    { name: t('vehicles'), path: ROUTES.VEHICLES, icon: Truck, count: 0 },
    { name: t('areas'), path: '/service-areas', icon: Route, count: 0 },
    {
      name: t('gates'),
      path: '/operations/address-changes',
      icon: Route,
      count: 0,
    },
    { name: t('drivers'), path: ROUTES.DRIVERS, icon: Users, count: 0 },
    {
      name: t('notifications'),
      path: ROUTES.NOTIFICATIONS,
      icon: Bell,
      count: unreadNotifications,
    },
    {
      name: feedbackCopy(language).title,
      path: '/feedback',
      icon: ClipboardList,
      count: 0,
    },
  ];

  const sidebarContent = (
    <aside
      lang={indianLocales[language]}
      className="flex h-full w-[min(256px,calc(100vw-32px))] shrink-0 flex-col overflow-y-auto bg-[#165B33] p-4 text-white"
    >
      {/* Brand Header */}
      <div className="mb-6 flex items-center justify-between px-1 pt-1">
        <div className="flex items-center gap-2.5">
          <PrayaanLeafLogo size={34} />
          <div>
            <div className="font-archivo text-[17px] leading-tight font-extrabold tracking-tight text-white">
              {BRAND_CONFIG.name}
            </div>
            <div className="font-mono text-[10px] font-medium tracking-[0.06em] text-[#BBF7D0]">
              {t('portal')}
            </div>
          </div>
        </div>
        {onMobileClose && (
          <button
            type="button"
            onClick={onMobileClose}
            aria-label={t('closeMenu')}
            className="rounded-lg p-1.5 text-white/80 hover:bg-white/10 hover:text-white lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Primary Navigation List */}
      <nav aria-label={t('navigation')} className="flex flex-1 flex-col">
        <div className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            if (
              shouldShowLocked &&
              item.path !== ROUTES.NOTIFICATIONS &&
              item.path !== '/feedback'
            ) {
              return (
                <div
                  key={item.path}
                  title={t('subscriptionRequired')}
                  className="flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 font-archivo text-[13.5px] font-medium text-white/50"
                  aria-disabled="true"
                >
                  <Icon className="h-4 w-4 shrink-0 text-white/40" />
                  <span className="min-w-0 break-words">{item.name}</span>
                  <Lock
                    className="ml-auto h-3.5 w-3.5 shrink-0 text-white/40"
                    aria-label={t('locked')}
                  />
                </div>
              );
            }

            const isItemActive =
              item.path === ROUTES.DASHBOARD
                ? location.pathname === ROUTES.DASHBOARD
                : location.pathname.startsWith(item.path);

            return (
              <NavLink
                key={item.path}
                to={
                  item.path === '/feedback'
                    ? `/feedback?from=${encodeURIComponent(location.pathname)}`
                    : item.path
                }
                onClick={onMobileClose}
                className={`flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 font-archivo text-[13.5px] transition-colors ${
                  isItemActive
                    ? 'bg-[#16A34A] font-semibold text-white shadow-sm'
                    : 'font-medium text-white/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="min-w-0 break-words">{item.name}</span>
                {item.count !== null && item.count > 0 && (
                  <span
                    className={`ml-auto rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                      item.path === ROUTES.NOTIFICATIONS
                        ? 'bg-[#EF4444] text-white'
                        : 'bg-white/20 text-white'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </NavLink>
            );
          })}
        </div>

        <div className="flex-1" />

        {/* Agri Fleet Card */}
        <div className="my-4 rounded-xl border border-white/10 bg-[#104426]/80 p-3.5">
          <div className="mb-1 flex items-center gap-2 text-xs font-bold text-[#BBF7D0]">
            <Sprout className="h-4 w-4 text-[#4ADE80]" />
            <span>{t('grow')}</span>
          </div>
          <p className="m-0 font-archivo text-[11.5px] leading-relaxed text-white/75">
            {t('compliance')}
          </p>
        </div>

        {/* Separator */}
        <div className="mb-3 border-t border-white/10" />

        {/* Bottom Nav */}
        <div className="space-y-1">
          <NavLink
            to={
              hasActiveSub ? ROUTES.SUBSCRIPTION_BILLING : ROUTES.SUBSCRIPTION
            }
            onClick={onMobileClose}
            className={`flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 font-archivo text-[13.5px] transition-colors ${
              isSubscriptionRoute
                ? 'bg-[#16A34A] font-semibold text-white'
                : 'font-medium text-white/80 hover:bg-white/10 hover:text-white'
            }`}
          >
            <CreditCard className="h-4 w-4 shrink-0" />
            <span>{t('subscription')}</span>
          </NavLink>

          <NavLink
            to={ROUTES.PROFILE}
            onClick={onMobileClose}
            className={({ isActive }) =>
              `flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 font-archivo text-[13.5px] transition-colors ${
                isActive && !isSubscriptionRoute
                  ? 'bg-[#16A34A] font-semibold text-white'
                  : 'font-medium text-white/80 hover:bg-white/10 hover:text-white'
              }`
            }
          >
            <User className="h-4 w-4 shrink-0" />
            <span>{t('profileSignOut')}</span>
          </NavLink>
        </div>
      </nav>
    </aside>
  );

  return (
    <>
      {/* Desktop Static Sidebar */}
      <div className="sticky top-0 hidden h-screen shrink-0 lg:flex">
        {sidebarContent}
      </div>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={t('mobileNavigation')}
        >
          <div
            className="fixed inset-0 bg-[#112218]/50 backdrop-blur-xs"
            onClick={onMobileClose}
          />
          <div className="relative z-10 flex h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};
