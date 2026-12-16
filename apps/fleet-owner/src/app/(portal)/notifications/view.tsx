import { useNotificationPresentation } from '@/i18n/notification-presentation';
import React, { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@/lib/navigation';
import { toast } from 'sonner';
import { notificationService } from '@/services/notification.service';
import { FleetNotification } from '@/models';
import { EmptyState } from '@/components/common/states';
import { PrayaanPageBanner } from '@/components/common/PrayaanBrand';
import { CheckCheck } from 'lucide-react';
import { getInternalPath } from '@/lib/internalPath';
import { useAuth } from '@/context/AuthContext';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { useVtNamespace } from '@vt/i18n/react';
import { indianLocales } from '@vt/i18n';
import { notificationKindKey } from '@/i18n/notifications';
import { useWorkflowPresentation } from '@/i18n/workflow-messages';

type InboxPage = Awaited<ReturnType<typeof notificationService.getInboxPage>>;

export const NotificationsPage: React.FC = () => {
  const presentNotification = useNotificationPresentation();
  const workflowText = useWorkflowPresentation();

  const { t, language } = useVtNamespace('vtFleetNotifications');
  const currentText = useRef({
    markedAll: t('markedAll'),
    markAllFailed: t('markAllFailed'),
  });
  useEffect(() => {
    currentText.current = {
      markedAll: t('markedAll'),
      markAllFailed: t('markAllFailed'),
    };
  }, [t]);
  const navigate = useNavigate();
  const { session } = useAuth();
  const userId = session?.user?.userId ?? session?.userId ?? '';
  const businessId = apiOwnerRepository.getActiveBusinessId();
  const enabled = Boolean(userId && businessId);
  const queryClient = useQueryClient();
  const scope = `${userId}:${businessId ?? ''}`;
  const currentScope = useRef(scope);
  useEffect(() => {
    currentScope.current = scope;
    return () => {
      currentScope.current = '';
    };
  }, [scope]);
  const [pageState, setPageState] = useState<{
    scope: string;
    cursor: string;
  } | null>(null);
  const cursor = pageState?.scope === scope ? pageState.cursor : undefined;
  const notificationKey = [
    'fleet',
    'notifications',
    userId,
    businessId,
    'page',
    cursor ?? '',
  ] as const;
  const [navigationError, setNavigationError] = useState<{
    scope: string;
    key: 'markOneFailed' | 'missingTarget' | 'invalidTarget';
  } | null>(null);
  const allReadPending = useRef(false);
  const oneReadPending = useRef(false);
  const notificationsQuery = useQuery({
    queryKey: notificationKey,
    queryFn: () =>
      notificationService.getInboxPage(businessId ?? undefined, cursor),
    enabled,
    refetchOnMount: 'always',
    refetchInterval: 10000,
    refetchIntervalInBackground: false,
  });
  const notifications = notificationsQuery.data?.items ?? [];
  const unreadCount = notificationsQuery.data?.unreadCount ?? null;
  const markAllMutation = useMutation({
    mutationFn: async (scopeKey: typeof notificationKey) => {
      await notificationService.markAllAsRead(scopeKey[3] ?? undefined);
      return scopeKey;
    },
    onSuccess: async (scopeKey) => {
      queryClient.setQueryData<InboxPage>(scopeKey, (page) =>
        page
          ? {
              ...page,
              unreadCount: 0,
              items: page.items.map((item) => ({ ...item, unread: false })),
            }
          : page,
      );
      await queryClient.invalidateQueries({ queryKey: scopeKey.slice(0, 4) });
    },
  });
  const markReadMutation = useMutation({
    mutationFn: async ({
      id,
      scopeKey,
    }: {
      id: string;
      scopeKey: typeof notificationKey;
    }) => ({
      record: await notificationService.markAsRead(
        id,
        scopeKey[3] ?? undefined,
      ),
      scopeKey,
    }),
    onSuccess: ({ record, scopeKey }) => {
      queryClient.setQueryData<InboxPage>(scopeKey, (page) =>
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
                          (item) => item.id === record.id && item.unread,
                        )
                          ? 1
                          : 0),
                    ),
              items: page.items.map((item) =>
                item.id === record.id ? record : item,
              ),
            }
          : page,
      );
      void queryClient.invalidateQueries({ queryKey: scopeKey.slice(0, 4) });
    },
  });

  const handleMarkAllRead = async () => {
    if (allReadPending.current) return;
    allReadPending.current = true;
    const startedScope = scope;
    try {
      await markAllMutation.mutateAsync(notificationKey);
      if (currentScope.current === startedScope)
        toast.success(workflowText(currentText.current.markedAll));
    } catch {
      if (currentScope.current === startedScope)
        toast.error(workflowText(currentText.current.markAllFailed));
    } finally {
      allReadPending.current = false;
    }
  };

  const handleNotificationClick = async (n: FleetNotification) => {
    if (oneReadPending.current) return;
    const startedScope = scope;
    setNavigationError(null);
    if (n.unread) {
      oneReadPending.current = true;
      try {
        await markReadMutation.mutateAsync({
          id: n.id,
          scopeKey: notificationKey,
        });
      } catch {
        if (currentScope.current !== startedScope) return;
        setNavigationError({ scope: startedScope, key: 'markOneFailed' });
        return;
      } finally {
        oneReadPending.current = false;
      }
    }

    if (currentScope.current !== startedScope) return;
    if (!n.linkUrl) {
      setNavigationError({ scope: startedScope, key: 'missingTarget' });
      return;
    }

    const target = getInternalPath(n.linkUrl);
    if (!target) {
      setNavigationError({ scope: startedScope, key: 'invalidTarget' });
      return;
    }
    navigate(target);
  };

  if (!enabled) {
    return (
      <p role="alert" lang={indianLocales[language]}>
        {t('scopeRequired')}
      </p>
    );
  }
  if (
    notificationsQuery.isPending &&
    notificationsQuery.fetchStatus === 'paused'
  ) {
    return (
      <section lang={indianLocales[language]} aria-label={t('title')}>
        <EmptyState
          title={t('unavailable')}
          description={t('offline')}
          badgeText={t('pageBadge')}
        />
        <button
          type="button"
          disabled={notificationsQuery.isFetching}
          onClick={() => void notificationsQuery.refetch()}
        >
          {t('retry')}
        </button>
      </section>
    );
  }
  if (notificationsQuery.isPending) {
    return (
      <div
        data-testid="notifications-loading"
        role="status"
        lang={indianLocales[language]}
        className="py-12 text-center font-mono text-sm text-ink-muted"
      >
        {t('loading')}
      </div>
    );
  }

  if (notificationsQuery.isError && !notificationsQuery.data) {
    return (
      <section lang={indianLocales[language]} aria-label={t('title')}>
        <EmptyState
          title={t('unavailable')}
          description={t('loadFailed')}
          badgeText={t('pageBadge')}
        />
        <code>FLEET_NOTIFICATIONS_UNAVAILABLE</code>
        <button
          type="button"
          disabled={notificationsQuery.isFetching}
          onClick={() => void notificationsQuery.refetch()}
        >
          {notificationsQuery.isFetching ? t('retrying') : t('retry')}
        </button>
      </section>
    );
  }

  return (
    <div
      data-testid="notifications-page"
      lang={indianLocales[language]}
      className="space-y-5"
    >
      {notificationsQuery.isError && (
        <p role="alert">
          {t('stale')} <code>FLEET_NOTIFICATIONS_UNAVAILABLE</code>{' '}
          <button
            type="button"
            disabled={notificationsQuery.isFetching}
            onClick={() => void notificationsQuery.refetch()}
          >
            {notificationsQuery.isFetching ? t('retrying') : t('retry')}
          </button>
        </p>
      )}
      {/* ── Page Header Row ── */}
      <PrayaanPageBanner
        eyebrow={t('eyebrow')}
        title={t('title')}
        subtitle={
          unreadCount === null
            ? t('unreadUnknown')
            : t('unread', {
                count: unreadCount,
                total: new Intl.NumberFormat(indianLocales[language]).format(
                  unreadCount,
                ),
              })
        }
        action={
          notifications.length > 0 || unreadCount !== 0 ? (
            <button
              type="button"
              data-testid="mark-all-read-btn"
              onClick={handleMarkAllRead}
              disabled={unreadCount === 0 || markAllMutation.isPending}
              className="inline-flex min-h-10 max-w-full cursor-pointer items-center gap-1.5 rounded-btn bg-white px-4 py-2 font-archivo text-[13px] font-bold text-[#165B33] shadow-sm transition-colors hover:bg-[#F0F6F2] disabled:opacity-50"
            >
              <CheckCheck size={15} />
              <span>
                {markAllMutation.isPending ? t('markingAll') : t('markAll')}
              </span>
            </button>
          ) : undefined
        }
      />
      <p className="text-sm text-ink-muted">{t('sourceNotice')}</p>
      <span data-testid="unread-count" className="sr-only">
        {unreadCount ?? '?'}
      </span>

      {navigationError?.scope === scope && (
        <div
          data-testid="notification-nav-error"
          role="alert"
          className="rounded-btn border border-red-interlock/40 bg-alert-red p-3 font-archivo text-xs text-chip-error-text"
        >
          {t(navigationError.key)}
        </div>
      )}

      {/* ── Notifications List or Empty State (PRD 5.9) ── */}
      {notifications.length === 0 ? (
        <EmptyState
          title={t('noNotifications')}
          description={cursor ? t('noMore') : t('empty')}
          badgeText={t('pageBadge')}
        />
      ) : (
        <div data-testid="notifications-list" className="space-y-3">
          {notifications.map((n) => {
            const isUnread = n.unread;
            return (
              <button
                type="button"
                key={n.id}
                data-testid={`notification-item-${n.id}`}
                onClick={() => handleNotificationClick(n)}
                disabled={markReadMutation.isPending}
                className={`flex w-full cursor-pointer flex-wrap items-center gap-3 rounded-card border px-5 py-4 text-left shadow-sm transition-all duration-150 disabled:opacity-60 ${
                  isUnread
                    ? 'border-rust/40 bg-white hover:border-rust hover:shadow-md'
                    : 'border-line bg-surface-subtle/60 hover:border-ink-muted/50'
                }`}
              >
                {/* Unread dot indicator */}
                <span
                  data-testid={`unread-dot-${n.id}`}
                  className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${
                    isUnread ? 'animate-pulse bg-rust' : 'bg-transparent'
                  }`}
                />

                {/* Type badge */}
                <span
                  className={`inline-flex shrink-0 items-center rounded-chip border px-2.5 py-0.5 font-mono text-[10.5px] font-semibold tracking-[0.06em] uppercase ${
                    n.kind === 'DRIVER_SOS'
                      ? 'border-red-interlock/40 bg-alert-red text-chip-error-text'
                      : n.kind === 'ACK_OVERDUE'
                        ? 'border-red-interlock/40 bg-alert-red text-chip-error-text'
                        : n.kind === 'DISCREPANCY'
                          ? 'border-amber-delay/40 bg-alert-amber text-[#854D0E]'
                          : n.kind === 'NEW_REQUEST'
                            ? 'border-sage/30 bg-chip-success-bg text-chip-success-text'
                            : n.kind === 'DOCUMENT_REVIEW'
                              ? 'border-sage/30 bg-chip-success-bg text-chip-success-text'
                              : 'border-line bg-surface-subtle text-ink'
                  }`}
                >
                  {notificationKindKey(n.kind)
                    ? t(`kinds.${notificationKindKey(n.kind)!}`)
                    : t('otherKind')}
                </span>

                {/* Text description */}
                <span className="min-w-0 flex-1 basis-40 [overflow-wrap:anywhere] break-words">
                  <span
                    className={`block text-[14px] text-ink ${
                      isUnread
                        ? 'font-archivo font-extrabold'
                        : 'font-archivo font-medium text-ink/80'
                    }`}
                  >
                    {presentNotification(n).title}
                  </span>
                  <span className="block font-archivo text-xs text-ink-muted">
                    {presentNotification(n).body}
                  </span>
                </span>

                {/* Timestamp */}
                <time
                  dateTime={
                    Number.isFinite(Date.parse(n.createdAt))
                      ? n.createdAt
                      : undefined
                  }
                  className="max-w-full font-mono text-[12.5px] font-bold [overflow-wrap:anywhere] text-ink-muted"
                >
                  {Number.isFinite(Date.parse(n.createdAt))
                    ? new Intl.DateTimeFormat(indianLocales[language], {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                        timeZone: 'Asia/Kolkata',
                      }).format(new Date(n.createdAt))
                    : t('timeUnavailable')}
                </time>

                {/* View button */}
                <span className="font-mono text-xs font-bold tracking-wider text-rust uppercase hover:underline">
                  {markReadMutation.isPending &&
                  markReadMutation.variables?.id === n.id
                    ? t('opening')
                    : t('open')}
                </span>
              </button>
            );
          })}
        </div>
      )}
      <nav aria-label={t('pages')} className="flex flex-wrap gap-3">
        {cursor && (
          <button type="button" onClick={() => setPageState(null)}>
            {t('newest')}
          </button>
        )}
        {notificationsQuery.data?.nextCursor && (
          <button
            type="button"
            disabled={notificationsQuery.isFetching}
            onClick={() =>
              setPageState({
                scope,
                cursor: notificationsQuery.data!.nextCursor!,
              })
            }
          >
            {t('older')}
          </button>
        )}
      </nav>
    </div>
  );
};

export default NotificationsPage;
