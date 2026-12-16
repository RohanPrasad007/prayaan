'use client';
import { useNotificationPresentation } from '@/i18n/notification-presentation';

import React, { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Bell,
  CheckCheck,
  Truck,
  Handshake,
  FileText,
  CreditCard,
  Tag,
  ExternalLink,
  ShieldCheck,
  Clock,
  ArrowRight,
  Filter,
} from 'lucide-react';
import { NotificationItem, NotificationCategory } from '@/types/notification';
import { notificationService } from '@/services';
import { useAuth } from '@/features/auth/auth-context';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { vendorQueryKeys } from '@/features/query/keys';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@vt/ui/components/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import {
  useWorkflowLocale,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

export default function NotificationsPage() {
  const presentNotification = useNotificationPresentation();
  const workflowLocale = useWorkflowLocale();

  const vt = useWorkflowMessages();

  const router = useRouter();
  const { user, status } = useAuth();
  const { activeBusinessId } = useWorkspace();
  const queryClient = useQueryClient();
  const activeId = activeBusinessId || user?.business?.id || user?.id || '';
  const notificationBaseKey = vendorQueryKeys.notifications(
    user?.id ?? '',
    activeId,
  );

  const scope = `${user?.id ?? ''}:${activeId}`;
  const currentScope = useRef(scope);
  useEffect(() => {
    currentScope.current = scope;
  }, [scope]);
  const [pageState, setPageState] = useState<{
    scope: string;
    cursor: string;
  } | null>(null);
  const cursor = pageState?.scope === scope ? pageState.cursor : undefined;
  const notificationsKey = [
    ...notificationBaseKey,
    'page',
    cursor ?? '',
  ] as const;
  const notificationsQuery = useQuery({
    queryKey: notificationsKey,
    queryFn: () => notificationService.getInboxPage(activeId, cursor),
    enabled: status === 'authenticated' && Boolean(user?.id),
    refetchOnMount: 'always',
  });
  const notifications: NotificationItem[] =
    notificationsQuery.data?.items ?? [];
  const loading = notificationsQuery.isPending && notificationsQuery.isFetching;
  const [actionError, setActionError] = useState<string | null>(null);
  const [filterCategory, setFilterCategory] = useState<
    | 'all'
    | 'unread'
    | 'inbound'
    | 'outbound'
    | 'order_update'
    | 'negotiation'
    | 'price_rule'
  >('all');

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
  const markAllRead = useMutation({
    mutationFn: ({
      businessId,
    }: {
      businessId: string;
      key: typeof notificationsKey;
    }) => notificationService.markAllAsRead(businessId),
    onSuccess: (_result, { key }) => {
      queryClient.setQueryData<
        Awaited<ReturnType<typeof notificationService.getInboxPage>>
      >(key, (page) =>
        page
          ? {
              ...page,
              unreadCount: 0,
              items: page.items.map((item) => ({ ...item, isRead: true })),
            }
          : page,
      );
      void queryClient.invalidateQueries({ queryKey: key.slice(0, 4) });
    },
  });

  const handleMarkAsRead = async (id: string, deepLink?: string) => {
    if (markRead.isPending || markAllRead.isPending) return;
    const startedScope = scope;
    setActionError(null);
    try {
      await markRead.mutateAsync({ id, key: notificationsKey });
    } catch {
      if (currentScope.current !== startedScope) return;
      setActionError(
        'Could not mark this notification as read. Please try again.',
      );
    } finally {
      if (deepLink && currentScope.current === startedScope)
        router.push(deepLink);
    }
  };

  const handleMarkAllAsRead = async () => {
    if (markRead.isPending || markAllRead.isPending) return;
    setActionError(null);
    try {
      await markAllRead.mutateAsync({
        businessId: activeId,
        key: notificationsKey,
      });
    } catch {
      setActionError('Could not mark notifications as read. Please try again.');
    }
  };

  const unreadCount = notificationsQuery.data?.unreadCount ?? null;
  const inboundCount = notifications.filter(
    (n) => n.context === 'INBOUND_PROCUREMENT',
  ).length;
  const outboundCount = notifications.filter(
    (n) => n.context === 'OUTBOUND_SALE',
  ).length;
  const orderCount = notifications.filter(
    (n) => n.category === 'order_update',
  ).length;
  const negotiationCount = notifications.filter(
    (n) => n.category === 'negotiation_offer' || n.category === 'rfq_bid',
  ).length;
  const priceCount = notifications.filter(
    (n) => n.category === 'price_rule',
  ).length;

  const filteredNotifications = notifications.filter((n) => {
    if (filterCategory === 'unread') return !n.isRead;
    if (filterCategory === 'inbound')
      return n.context === 'INBOUND_PROCUREMENT';
    if (filterCategory === 'outbound') return n.context === 'OUTBOUND_SALE';
    if (filterCategory === 'order_update') return n.category === 'order_update';
    if (filterCategory === 'negotiation')
      return n.category === 'negotiation_offer' || n.category === 'rfq_bid';
    if (filterCategory === 'price_rule') return n.category === 'price_rule';
    return true;
  });

  const getCategoryIcon = (cat: NotificationCategory) => {
    switch (cat) {
      case 'order_update':
        return <Truck className="h-4 w-4 text-[#165B33]" />;
      case 'negotiation_offer':
        return <Handshake className="h-4 w-4 text-[#15803D]" />;
      case 'rfq_bid':
        return <FileText className="h-4 w-4 text-[#165B33]" />;
      case 'price_rule':
        return <Tag className="h-4 w-4 text-[#D97706]" />;
      case 'subscription':
        return <CreditCard className="h-4 w-4 text-[#15803D]" />;
      default:
        return <Bell className="h-4 w-4 text-[#526A5B]" />;
    }
  };

  return (
    <div className="container mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      {/* Breadcrumb Navigation */}
      <div className="space-y-2">
        <nav
          aria-label={vt('m2bd873d6c734')}
          className="flex items-center gap-2 font-mono text-xs text-[#526A5B]"
        >
          <Link href="/" className="transition-colors hover:text-[#104426]">
            {vt('m67b696468610')}
          </Link>
          <span>/</span>
          <span className="font-bold text-[#112218]">
            {vt('m5bf7a0e50bba')}
          </span>
        </nav>

        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-space flex items-center gap-2.5 text-2xl font-bold tracking-tight text-[#112218] sm:text-3xl">
              <Bell className="h-7 w-7 text-[#165B33]" />
              {vt('m7ce42f6886ba')}
            </h1>
            <p className="mt-1 font-sans text-sm text-[#475D50]">
              {vt('m6ae369b2cb5c')}
            </p>
          </div>

          {unreadCount !== 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleMarkAllAsRead}
              disabled={markRead.isPending || markAllRead.isPending}
              className="h-8 shrink-0 self-start border border-[#D7E4DC] font-mono text-xs font-bold sm:self-auto"
            >
              <CheckCheck className="mr-1 h-3.5 w-3.5" />
              {vt('m824cf25f55fc')}
              {unreadCount ?? '?'})
            </Button>
          )}
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="shadow-earth-sm space-y-1 rounded-lg border border-[#D7E4DC] bg-white p-4 font-mono">
          <span className="block text-[10px] text-[#526A5B] uppercase">
            {vt('m43ac1c2b6422')}
          </span>
          <div className="font-space num-tabular text-2xl font-bold text-[#112218]">
            {notifications.length}
          </div>
          <span className="text-[11px] text-[#475D50]">
            {vt('m1b899dc3781a')}
          </span>
        </div>

        <div className="shadow-earth-sm space-y-1 rounded-lg border border-[#D7E4DC] bg-white p-4 font-mono">
          <span className="block text-[10px] text-[#526A5B] uppercase">
            {vt('mc94f248cf828')}
          </span>
          <div className="font-space num-tabular text-2xl font-bold text-[#165B33]">
            {unreadCount ?? '?'}
          </div>
          <span className="text-[11px] font-bold text-[#165B33]">
            {vt('mc9c6c4bf0295')}
          </span>
        </div>

        <div className="shadow-earth-sm space-y-1 rounded-lg border border-[#D7E4DC] bg-white p-4 font-mono">
          <span className="block text-[10px] text-[#526A5B] uppercase">
            {vt('m7440b1bc6d8d')}
          </span>
          <div className="font-space num-tabular text-2xl font-bold text-[#15803D]">
            {orderCount}
          </div>
          <span className="text-[11px] text-[#526A5B]">
            {vt('mfa5686fbb9a6')}
          </span>
        </div>

        <div className="shadow-earth-sm space-y-1 rounded-lg border border-[#D7E4DC] bg-white p-4 font-mono">
          <span className="block text-[10px] text-[#526A5B] uppercase">
            {vt('mb45984d1f099')}
          </span>
          <div className="font-space num-tabular text-2xl font-bold text-[#104426]">
            {negotiationCount}
          </div>
          <span className="text-[11px] text-[#526A5B]">
            {vt('m0930cd0a3247')}
          </span>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2 overflow-x-auto border-b-2 border-[#D7E4DC] pb-1">
        <button
          type="button"
          onClick={() => setFilterCategory('all')}
          className={`flex items-center gap-1.5 border-b-2 px-3 pb-2.5 font-mono text-xs font-bold whitespace-nowrap transition-all ${
            filterCategory === 'all'
              ? 'border-[#165B33] text-[#165B33]'
              : 'border-transparent text-[#526A5B] hover:text-[#112218]'
          }`}
        >
          {vt('m6ddbebadc070')}
          {notifications.length})
        </button>

        <button
          type="button"
          onClick={() => setFilterCategory('unread')}
          className={`flex items-center gap-1.5 border-b-2 px-3 pb-2.5 font-mono text-xs font-bold whitespace-nowrap transition-all ${
            filterCategory === 'unread'
              ? 'border-[#165B33] text-[#165B33]'
              : 'border-transparent text-[#526A5B] hover:text-[#112218]'
          }`}
        >
          {vt('m96ef1e5846b5')}
          {unreadCount ?? '?'})
        </button>

        <button
          type="button"
          onClick={() => setFilterCategory('inbound')}
          className={`flex items-center gap-1.5 border-b-2 px-3 pb-2.5 font-mono text-xs font-bold whitespace-nowrap transition-all ${
            filterCategory === 'inbound'
              ? 'border-[#15803D] text-[#15803D]'
              : 'border-transparent text-[#526A5B] hover:text-[#112218]'
          }`}
        >
          {vt('m286b9a0cfcab')}
          {inboundCount})
        </button>

        <button
          type="button"
          onClick={() => setFilterCategory('outbound')}
          className={`flex items-center gap-1.5 border-b-2 px-3 pb-2.5 font-mono text-xs font-bold whitespace-nowrap transition-all ${
            filterCategory === 'outbound'
              ? 'border-[#165B33] text-[#165B33]'
              : 'border-transparent text-[#526A5B] hover:text-[#112218]'
          }`}
        >
          {vt('m27fa5c96cba8')}
          {outboundCount})
        </button>

        <button
          type="button"
          onClick={() => setFilterCategory('order_update')}
          className={`flex items-center gap-1.5 border-b-2 px-3 pb-2.5 font-mono text-xs font-bold whitespace-nowrap transition-all ${
            filterCategory === 'order_update'
              ? 'border-[#165B33] text-[#165B33]'
              : 'border-transparent text-[#526A5B] hover:text-[#112218]'
          }`}
        >
          {vt('m630c8aea16aa')}
          {orderCount})
        </button>

        <button
          type="button"
          onClick={() => setFilterCategory('negotiation')}
          className={`flex items-center gap-1.5 border-b-2 px-3 pb-2.5 font-mono text-xs font-bold whitespace-nowrap transition-all ${
            filterCategory === 'negotiation'
              ? 'border-[#165B33] text-[#165B33]'
              : 'border-transparent text-[#526A5B] hover:text-[#112218]'
          }`}
        >
          {vt('m562401f2281c')}
          {negotiationCount})
        </button>

        <button
          type="button"
          onClick={() => setFilterCategory('price_rule')}
          className={`flex items-center gap-1.5 border-b-2 px-3 pb-2.5 font-mono text-xs font-bold whitespace-nowrap transition-all ${
            filterCategory === 'price_rule'
              ? 'border-[#165B33] text-[#165B33]'
              : 'border-transparent text-[#526A5B] hover:text-[#112218]'
          }`}
        >
          {vt('ma850554998c0')}
          {priceCount})
        </button>
      </div>

      {/* Notifications List */}
      {notificationsQuery.isError && (
        <div
          role="alert"
          className="rounded-md border border-red-700 bg-red-50 p-4 text-sm text-red-900"
        >
          {vt('m7cff07b5d772')}
          <Button
            variant="outline"
            size="sm"
            className="ml-3"
            onClick={() => void notificationsQuery.refetch()}
          >
            {vt('m8ef4ecf95b5c')}
          </Button>
        </div>
      )}
      {actionError && (
        <p role="alert" className="text-sm text-red-900">
          {actionError}
        </p>
      )}
      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : notificationsQuery.isError ? null : filteredNotifications.length ===
        0 ? (
        <div className="py-12">
          <EmptyState
            icon={Bell}
            title={vt('m75d1d81d3e01')}
            description={vt('mcc5b5755fb95')}
            action={
              <Button asChild className="shadow-stamp font-bold">
                <Link href="/">{vt('m97ba1d394fab')}</Link>
              </Button>
            }
          />
        </div>
      ) : (
        <div className="space-y-3">
          {filteredNotifications.map((n) => (
            <Card
              key={n.id}
              onClick={() => handleMarkAsRead(n.id, n.deepLink)}
              className={`cursor-pointer border transition-colors ${
                !n.isRead
                  ? 'shadow-earth-sm border-[#165B33] bg-[#F6F9F7] hover:bg-[#E6F4EC]'
                  : 'border-[#D7E4DC] bg-white hover:border-[#165B33]'
              }`}
            >
              <CardContent className="flex items-start justify-between gap-3 p-4">
                <div className="flex min-w-0 items-start gap-3">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded border border-[#D7E4DC] bg-white shadow-sm">
                    {getCategoryIcon(n.category)}
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {n.badgeLabel && (
                        <Badge
                          className={
                            n.context === 'INBOUND_PROCUREMENT'
                              ? 'bg-[#15803D] font-mono text-[10px] font-bold text-white'
                              : 'bg-[#165B33] font-mono text-[10px] font-bold text-white'
                          }
                        >
                          {n.badgeLabel}
                        </Badge>
                      )}
                      <strong className="font-space text-sm font-bold text-[#112218]">
                        {presentNotification(n).title}
                      </strong>
                      {!n.isRead && (
                        <span className="h-2 w-2 shrink-0 rounded-full bg-[#165B33]" />
                      )}
                      <Badge
                        variant="outline"
                        className="border-[#D7E4DC] font-mono text-[9px] text-[#526A5B] uppercase"
                      >
                        {n.category.replace(/_/g, ' ')}
                      </Badge>
                    </div>

                    <p className="font-mono text-xs leading-relaxed text-[#475D50]">
                      {presentNotification(n).body}
                    </p>

                    <span className="block pt-0.5 font-mono text-[10px] text-[#526A5B]">
                      {new Date(n.timestamp).toLocaleString(workflowLocale, {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </span>
                  </div>
                </div>

                {n.deepLink && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="hidden h-8 shrink-0 border-[#D7E4DC] font-mono text-xs sm:inline-flex"
                  >
                    {vt('med077f3d8125')}{' '}
                    <ArrowRight className="ml-1 h-3.5 w-3.5" />
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      <nav aria-label={vt('md22e22a17f56')} className="flex gap-3">
        {cursor && (
          <Button variant="outline" onClick={() => setPageState(null)}>
            {vt('m8bfb3e336f9f')}
          </Button>
        )}
        {notificationsQuery.data?.nextCursor && (
          <Button
            variant="outline"
            disabled={notificationsQuery.isFetching}
            onClick={() =>
              setPageState({
                scope,
                cursor: notificationsQuery.data!.nextCursor!,
              })
            }
          >
            {vt('ma503a8160702')}
          </Button>
        )}
      </nav>
      <p className="text-xs">{vt('m375dc331bb51')}</p>
    </div>
  );
}
