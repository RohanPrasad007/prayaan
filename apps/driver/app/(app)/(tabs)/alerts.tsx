import {
  driverLabel,
  driverLocale,
  driverError,
  driverCopy,
  useAppLanguage,
} from '@/src/i18n/copy';
import { notificationPresentation } from '@/src/i18n/notificationPresentation';
import { Text } from '@/src/i18n/NativeText';

import React, { useState, useCallback } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import {
  Bell,
  Truck,
  FileText,
  AlertTriangle,
  CreditCard,
  CheckCheck,
  Clock,
} from 'lucide-react-native';
import {
  ScreenWrapper,
  Header,
  Badge,
  EmptyState,
  ErrorState,
  LoadingIndicator,
} from '@/src/components';
import { notificationRepository } from '@/src/repositories';
import { notificationRoute } from '@/src/services/notificationTarget';
import { useAuthStore } from '@/src/stores/useAuthStore';
import type {
  InAppNotification,
  NotificationPriority,
  NotificationType,
} from '@/src/models/notification';

function formatDateTime(isoString: string): string {
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;
    return d.toLocaleDateString(driverLocale(), {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return isoString;
  }
}

function getPriorityBadge(priority: NotificationPriority) {
  switch (priority) {
    case 'urgent':
      return { label: driverCopy('URGENT'), variant: 'blocked' as const };
    case 'high':
      return { label: driverCopy('HIGH'), variant: 'pending' as const };
    case 'normal':
      return { label: driverCopy('DISPATCH'), variant: 'assigned' as const };
    case 'low':
      return { label: driverCopy('INFO'), variant: 'confirmed' as const };
    default:
      return { label: driverCopy('NORMAL'), variant: 'neutral' as const };
  }
}

function getTypeIcon(type: NotificationType) {
  switch (type) {
    case 'trip':
      return <Truck size={16} color="#165B33" />;
    case 'document':
      return <FileText size={16} color="#D97706" />;
    case 'fastag':
      return <CreditCard size={16} color="#15803D" />;
    case 'emergency':
      return <AlertTriangle size={16} color="#BA1A1A" />;
    default:
      return <Bell size={16} color="#4B6355" />;
  }
}

export default function AlertsTabScreen() {
  const driverId = useAuthStore((state) => state.driver?.driverId);
  return <AlertsTabScreenContent key={driverId || 'signed-out'} />;
}
function AlertsTabScreenContent() {
  useAppLanguage();

  const router = useRouter();
  const [notifications, setNotifications] = useState<InAppNotification[]>([]);
  const [filter, setFilter] = useState<'ALL' | 'UNREAD'>('ALL');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    setError(null);
    try {
      const res = await notificationRepository.getNotifications();
      if (res.success) {
        // Sort notifications: unread first, then newest first
        const sorted = [...res.data].sort((a, b) => {
          if (!a.readAt && b.readAt) return -1;
          if (a.readAt && !b.readAt) return 1;
          return (
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
        });
        setNotifications(sorted);
      } else {
        setError(res.error.message || 'Failed to retrieve notification feed.');
      }
    } catch (err: any) {
      setError(err?.message || 'Could not load local notifications.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadNotifications();
    }, [loadNotifications]),
  );

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await loadNotifications();
  };

  const handleMarkAsRead = async (notification: InAppNotification) => {
    const driverId = useAuthStore.getState().driver?.driverId;
    if (!driverId) return;
    if (!notification.readAt) {
      const result = await notificationRepository.markAsRead(
        notification.notificationId,
      );
      if (driverId !== useAuthStore.getState().driver?.driverId) return;
      if (!result.success) {
        Alert.alert(
          driverCopy('Could not mark alert as read'),
          driverError(result.error),
        );
      } else {
        setNotifications((prev) =>
          prev.map((n) =>
            n.notificationId === notification.notificationId
              ? { ...n, readAt: new Date().toISOString() }
              : n,
          ),
        );
      }
    }

    try {
      const target = await notificationRoute(notification.target);
      if (driverId === useAuthStore.getState().driver?.driverId)
        router.push(target);
    } catch (error) {
      if (driverId === useAuthStore.getState().driver?.driverId)
        Alert.alert(
          driverCopy('Alert destination unavailable'),
          error instanceof Error ? error.message : 'Refresh your alerts.',
        );
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      const result = await notificationRepository.markAllAsRead();
      if (!result.success) {
        Alert.alert(
          driverCopy('Could not mark alerts as read'),
          driverError(result.error),
        );
        return;
      }
      const now = new Date().toISOString();
      setNotifications((prev) =>
        prev.map((n) => (n.readAt ? n : { ...n, readAt: now })),
      );
    } catch {
      Alert.alert(
        driverCopy('Error'),
        driverCopy('Failed to mark all alerts as read.'),
      );
    }
  };

  const unreadCount = notifications.filter((n) => !n.readAt).length;
  const filteredNotifications = notifications.filter((n) => {
    if (filter === 'UNREAD') return !n.readAt;
    return true;
  });

  return (
    <ScreenWrapper
      hasTabBar
      scrollable={false}
      header={
        <Header
          title={driverCopy('Notifications & Alerts')}
          statusBadge={
            isLoading || error
              ? undefined
              : unreadCount > 0
                ? driverCopy('{value0} UNREAD', { value0: unreadCount })
                : driverCopy('ALL READ')
          }
          rightAction={
            unreadCount > 0 ? (
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleMarkAllAsRead}
                className="min-h-[48px] flex-row items-center px-3 py-1.5 bg-surface-low border border-outline-variant rounded-xl"
              >
                <CheckCheck size={14} color="#165B33" />
                <Text className="text-[10px] font-mono-bold text-primary ml-1.5">
                  {driverCopy('READ ALL')}
                </Text>
              </TouchableOpacity>
            ) : undefined
          }
        />
      }
    >
      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingBottom: 24,
          width: '100%',
          maxWidth: 720,
          alignSelf: 'center',
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor="#165B33"
          />
        }
      >
        {/* 2. Filter Pills */}
        <View className="flex-row flex-wrap items-center gap-2 mb-3">
          <View className="flex-row gap-2">
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setFilter('ALL')}
              accessibilityRole="button"
              accessibilityState={{ selected: filter === 'ALL' }}
              className={`min-h-[48px] justify-center px-3 py-2 rounded-full border ${
                filter === 'ALL'
                  ? 'bg-primary border-primary'
                  : 'bg-surface border-outline'
              }`}
            >
              <Text
                className={`text-xs font-mono-bold ${
                  filter === 'ALL' ? 'text-white' : 'text-on-surface-variant'
                }`}
              >
                {driverCopy('ALL ({value0})', { value0: notifications.length })}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setFilter('UNREAD')}
              accessibilityRole="button"
              accessibilityState={{ selected: filter === 'UNREAD' }}
              className={`min-h-[48px] justify-center px-3 py-2 rounded-full border ${
                filter === 'UNREAD'
                  ? 'bg-primary border-primary'
                  : 'bg-surface border-outline'
              }`}
            >
              <Text
                className={`text-xs font-mono-bold ${
                  filter === 'UNREAD' ? 'text-white' : 'text-on-surface-variant'
                }`}
              >
                {driverCopy('UNREAD ({value0})', { value0: unreadCount })}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 3. Notification List State */}
        {isLoading ? (
          <View className="py-12 items-center justify-center">
            <LoadingIndicator label={driverCopy('Loading alerts…')} />
          </View>
        ) : error ? (
          <ErrorState
            message={driverError(error)}
            onRetry={loadNotifications}
          />
        ) : filteredNotifications.length === 0 ? (
          <View className="py-10">
            <EmptyState
              title={
                filter === 'UNREAD'
                  ? driverCopy('No Unread Alerts')
                  : driverCopy('No Notifications')
              }
              description={
                filter === 'UNREAD'
                  ? driverCopy(
                      'All highway dispatches and toll alerts have been read.',
                    )
                  : driverCopy(
                      'Your in-cab console notification queue is currently empty.',
                    )
              }
            />
          </View>
        ) : (
          <View className="flex-col gap-2.5">
            {filteredNotifications.map((item) => {
              const priorityConfig = getPriorityBadge(item.priority);
              const isUnread = !item.readAt;

              return (
                <TouchableOpacity
                  key={item.notificationId}
                  activeOpacity={0.8}
                  onPress={() => handleMarkAsRead(item)}
                  className={`p-3 rounded-lg border ${
                    isUnread
                      ? 'bg-surface border-primary shadow-sm'
                      : 'bg-surface-lowest border-outline opacity-80'
                  }`}
                >
                  <View className="flex-row items-center justify-between pb-2 border-b border-outline/50">
                    <View className="flex-row items-center flex-1 pr-2">
                      <View className="w-6 h-6 rounded bg-surface-subtle items-center justify-center border border-outline mr-2">
                        {getTypeIcon(item.type)}
                      </View>
                      <Text
                        className={`text-xs font-space-bold flex-1 ${
                          isUnread
                            ? 'text-on-surface'
                            : 'text-on-surface-variant'
                        }`}
                        numberOfLines={1}
                      >
                        {notificationPresentation(item).title}
                      </Text>
                    </View>
                    <View className="flex-row items-center gap-1.5 shrink-0">
                      {isUnread && (
                        <Text className="text-xs font-work text-primary">
                          {driverCopy('Unread')}
                        </Text>
                      )}
                      <Badge
                        label={driverLabel(priorityConfig.label)}
                        variant={priorityConfig.variant}
                        size="sm"
                      />
                    </View>
                  </View>

                  <Text className="text-xs font-work text-on-surface-variant mt-2 leading-relaxed">
                    {notificationPresentation(item).original && (
                      <Text>{driverCopy('Original notice')}: </Text>
                    )}
                    {notificationPresentation(item).body}
                  </Text>

                  <View className="flex-row items-center justify-between mt-2.5 pt-2 border-t border-outline/30">
                    <View className="flex-row items-center">
                      <Clock size={11} color="#4B6355" />
                      <Text className="text-[10px] font-mono text-on-surface-variant ml-1">
                        {formatDateTime(item.createdAt)}
                      </Text>
                    </View>
                    <Text className="text-[10px] font-mono-bold text-primary">
                      {item.target?.kind === 'trip' ||
                      item.target?.kind === 'assignment'
                        ? driverCopy('VIEW TRIP →')
                        : item.target?.kind === 'document'
                          ? driverCopy('VIEW E-WAY BILL →')
                          : isUnread
                            ? driverCopy('TAP TO READ')
                            : driverCopy('READ')}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>
    </ScreenWrapper>
  );
}
