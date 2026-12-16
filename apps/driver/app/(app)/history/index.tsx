import { useAuthStore } from '@/src/stores/useAuthStore';
import {
  driverLabel,
  driverLocale,
  driverError,
  driverCopy,
  useAppLanguage,
} from '@/src/i18n/copy';
import { Text } from '@/src/i18n/NativeText';

import React, { useState, useCallback } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Clock, ChevronRight } from 'lucide-react-native';
import {
  ScreenWrapper,
  Header,
  Badge,
  EmptyState,
  ErrorState,
  LoadingIndicator,
} from '@/src/components';
import { tripRepository } from '@/src/repositories';
import type { Trip, TripStatus } from '@/src/models/trip';

function formatDateTime(isoString?: string): string {
  if (!isoString) return driverCopy('Pending Schedule');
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

function getTripStatusBadge(status: TripStatus) {
  switch (status) {
    case 'delivered':
      return { label: driverCopy('DELIVERED'), variant: 'confirmed' as const };
    case 'in_transit':
      return { label: driverCopy('IN TRANSIT'), variant: 'assigned' as const };
    case 'at_delivery':
    case 'unloading':
      return {
        label: driverCopy('DESTINATION DOCK'),
        variant: 'pending' as const,
      };
    case 'at_pickup':
    case 'loading':
      return {
        label: driverCopy('ORIGIN TERMINAL'),
        variant: 'pending' as const,
      };
    case 'cancelled':
      return { label: driverCopy('CANCELLED'), variant: 'blocked' as const };
    default:
      return { label: driverCopy('ASSIGNED'), variant: 'neutral' as const };
  }
}

export default function TripHistoryListScreen() {
  const driverId = useAuthStore((state) => state.driver?.driverId);
  return <TripHistoryListScreenContent key={driverId || 'signed-out'} />;
}
function TripHistoryListScreenContent() {
  useAppLanguage();

  const router = useRouter();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [filter, setFilter] = useState<'ALL' | 'COMPLETED' | 'ACTIVE'>('ALL');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    setError(null);
    try {
      const res = await tripRepository.getTripHistory();
      if (res.success) {
        // Sort trips: delivered/completed or recent started first
        const sorted = [...res.data].sort((a, b) => {
          const timeA = new Date(
            a.completedAt || a.startedAt || a.createdAt,
          ).getTime();
          const timeB = new Date(
            b.completedAt || b.startedAt || b.createdAt,
          ).getTime();
          return timeB - timeA;
        });
        setTrips(sorted);
      } else {
        setError(res.error.message || 'Failed to load trip history records.');
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to retrieve trip history.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadHistory();
    }, [loadHistory]),
  );

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await loadHistory();
  };

  const filteredTrips = trips.filter((t) => {
    if (filter === 'COMPLETED') return t.status === 'delivered';
    if (filter === 'ACTIVE')
      return t.status !== 'delivered' && t.status !== 'cancelled';
    return true;
  });

  const completedCount = trips.filter((t) => t.status === 'delivered').length;
  const activeCount = trips.filter(
    (t) => t.status !== 'delivered' && t.status !== 'cancelled',
  ).length;

  return (
    <ScreenWrapper
      scrollable={false}
      header={
        <Header
          title={driverCopy('Trip History')}
          subtitle={driverCopy('Historical Corridor Records')}
          showBack
          onBack={() => router.back()}
        />
      }
    >
      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingBottom: 40,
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
        <Text className="text-sm font-work text-on-surface-variant mb-3">
          {driverCopy(
            'Trip records. Refresh for the latest status; pending local milestones are labelled separately.',
          )}
        </Text>

        {/* 2. Filter Pills */}
        <View className="flex-row flex-wrap gap-2 mb-3">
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
              {driverCopy('ALL ({value0})', { value0: trips.length })}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setFilter('COMPLETED')}
            accessibilityRole="button"
            accessibilityState={{ selected: filter === 'COMPLETED' }}
            className={`min-h-[48px] justify-center px-3 py-2 rounded-full border ${
              filter === 'COMPLETED'
                ? 'bg-primary border-primary'
                : 'bg-surface border-outline'
            }`}
          >
            <Text
              className={`text-xs font-mono-bold ${
                filter === 'COMPLETED'
                  ? 'text-white'
                  : 'text-on-surface-variant'
              }`}
            >
              {driverCopy('COMPLETED ({value0})', { value0: completedCount })}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setFilter('ACTIVE')}
            accessibilityRole="button"
            accessibilityState={{ selected: filter === 'ACTIVE' }}
            className={`min-h-[48px] justify-center px-3 py-2 rounded-full border ${
              filter === 'ACTIVE'
                ? 'bg-primary border-primary'
                : 'bg-surface border-outline'
            }`}
          >
            <Text
              className={`text-xs font-mono-bold ${
                filter === 'ACTIVE' ? 'text-white' : 'text-on-surface-variant'
              }`}
            >
              {driverCopy('ACTIVE ({value0})', { value0: activeCount })}
            </Text>
          </TouchableOpacity>
        </View>

        {/* 3. List Content */}
        {isLoading ? (
          <View className="py-12 items-center justify-center">
            <LoadingIndicator label={driverCopy('Loading trip records…')} />
          </View>
        ) : error ? (
          <ErrorState message={driverError(error)} onRetry={loadHistory} />
        ) : filteredTrips.length === 0 ? (
          <View className="py-10">
            <EmptyState
              title={
                filter === 'COMPLETED'
                  ? driverCopy('No Completed Trips')
                  : filter === 'ACTIVE'
                    ? driverCopy('No Active Trips')
                    : driverCopy('No Historical Trips Found')
              }
              description={
                filter === 'COMPLETED'
                  ? driverCopy(
                      'Complete and deliver active corridor consignments to populate your completed archive.',
                    )
                  : driverCopy(
                      'You do not currently have any active trips in progress.',
                    )
              }
            />
          </View>
        ) : (
          <View className="flex-col gap-3">
            {filteredTrips.map((item) => {
              const statusConfig = getTripStatusBadge(item.status);
              const isDelivered = item.status === 'delivered';

              return (
                <TouchableOpacity
                  key={driverCopy('Trip ID ends {value0}', {
                    value0: item.tripId.slice(-8),
                  })}
                  activeOpacity={0.8}
                  onPress={() =>
                    router.push(
                      `/(app)/history/${driverCopy('Trip ID ends {value0}', { value0: item.tripId.slice(-8) })}` as any,
                    )
                  }
                  className="p-3.5 bg-surface rounded-lg border border-outline shadow-sm"
                >
                  <View className="flex-row items-center justify-between pb-2.5 border-b border-outline">
                    <View className="flex-1 pr-2">
                      <Text className="text-[10px] font-mono text-on-surface-variant uppercase">
                        {driverCopy('Trip ID ends {value0}', {
                          value0: item.tripId.slice(-8),
                        })}
                      </Text>
                      <Text className="text-sm font-space-bold text-on-surface mt-0.5">
                        {item.origin.city} → {item.destination.city}
                      </Text>
                    </View>
                    <Badge
                      label={driverLabel(statusConfig.label)}
                      variant={statusConfig.variant}
                      size="sm"
                    />
                  </View>

                  <View className="flex-row items-center justify-between pt-2.5">
                    <Text className="flex-1 text-xs font-work text-on-surface mr-2">
                      {item.consignments
                        ?.map((c) => c.publicRef)
                        .filter(Boolean)
                        .join(' · ') || driverCopy('Not recorded')}
                    </Text>
                    <Text className="text-[11px] font-mono text-on-surface-variant">
                      {driverCopy('{value0} Milestones', {
                        value0: item.milestones?.length || 0,
                      })}
                    </Text>
                  </View>

                  <View className="flex-row items-center justify-between mt-2 pt-2 border-t border-outline/50">
                    <View className="flex-row items-center">
                      <Clock size={12} color="#4B6355" />
                      <Text className="text-[10px] font-mono text-on-surface-variant ml-1">
                        {isDelivered && item.completedAt
                          ? driverCopy('Delivered: {value0}', {
                              value0: formatDateTime(item.completedAt),
                            })
                          : driverCopy('Started: {value0}', {
                              value0: formatDateTime(
                                item.startedAt || item.createdAt,
                              ),
                            })}
                      </Text>
                    </View>
                    <View className="flex-row items-center">
                      <Text className="text-[10px] font-mono-bold text-primary mr-1">
                        {driverCopy('View details')}
                      </Text>
                      <ChevronRight size={12} color="#165B33" />
                    </View>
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
