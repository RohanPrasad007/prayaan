import {
  driverStatus,
  driverLabel,
  driverLocale,
  driverError,
  driverCopy,
  useAppLanguage,
} from '@/src/i18n/copy';

import { Text } from '@/src/i18n/NativeText';

import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import { View, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import {
  AlertTriangle,
  Layers,
  ShieldAlert,
  Info,
  Server,
  FileCheck,
  Scale,
  Camera,
  Navigation,
} from 'lucide-react-native';
import {
  ScreenWrapper,
  Header,
  Card,
  Badge,
  Button,
  LoadingIndicator,
  ErrorState,
} from '@/src/components';
import { syncRepository } from '@/src/repositories';
import { loadSyncQueue, syncQueueStatus } from '@/src/services/loadSyncQueue';
import type { SyncOperation, SyncSummary, SyncActionType } from '@/src/models';
import type { SyncStatus } from '@/src/models/common';
import { useAuthStore } from '@/src/stores/useAuthStore';
import { GpsStatus } from '@/src/components/trip/GpsStatus';
import { queuedGpsPoint } from '@/src/services/gpsPresentation';

type FilterTab = 'ALL' | 'LOCAL' | 'FAILED' | 'CONFIRMED' | 'CONFLICT';

function formatDateTime(isoString?: string): string {
  if (!isoString) return driverCopy('Not recorded');
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;
    return d.toLocaleDateString(driverLocale(), {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return isoString;
  }
}

export default function OfflineSyncScreen() {
  const driverId = useAuthStore((state) => state.driver?.driverId);
  return driverId ? (
    <ScopedSyncQueue key={driverId} driverId={driverId} />
  ) : (
    <ErrorState
      message={driverCopy('Sign in to review this device’s sync queue.')}
    />
  );
}
function ScopedSyncQueue({ driverId }: { driverId: string }) {
  useAppLanguage();

  const router = useRouter();

  const [queue, setQueue] = useState<SyncOperation[]>([]);
  const [summary, setSummary] = useState<SyncSummary | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<FilterTab>('ALL');
  const [retryingOpId, setRetryingOpId] = useState<string | null>(null);
  const [isBatchReplaying, setIsBatchReplaying] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const alive = useRef(true),
    readGeneration = useRef(0),
    replayLock = useRef(false);
  const isCurrent = useCallback(
    () =>
      alive.current && useAuthStore.getState().driver?.driverId === driverId,
    [driverId],
  );
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const loadData = useCallback(async () => {
    if (!isCurrent()) return;
    const run = ++readGeneration.current;
    setError(null);
    try {
      const result = await loadSyncQueue(syncRepository);
      if (!isCurrent() || run !== readGeneration.current) return;
      setQueue(result.queue);
      setSummary(result.summary);
    } catch (err: any) {
      if (isCurrent() && run === readGeneration.current)
        setError(err?.message || 'Failed to query local sync queue.');
    } finally {
      if (isCurrent() && run === readGeneration.current) setIsLoading(false);
    }
  }, [isCurrent]);

  useEffect(() => {
    if (isCurrent())
      void syncRepository.batchReplayRetryable().then(loadData, loadData);
  }, [loadData, isCurrent]);

  const handleRefresh = () => {
    loadData();
  };

  const handleRetryLoad = () => {
    setIsLoading(true);
    void loadData();
  };

  const handleRetrySingle = async (op: SyncOperation) => {
    if (!isCurrent() || replayLock.current) return;
    if (op.status === 'conflict' || op.isRetryable === false) {
      Alert.alert(
        driverCopy('Unsafe to Replay'),
        op.conflictReason ||
          'This action cannot be retried safely. Check the current trip state before taking another action.',
      );
      return;
    }

    replayLock.current = true;
    setRetryingOpId(op.operationId);
    try {
      const res = await syncRepository.retryOperation(op.operationId);
      if (!isCurrent()) return;
      if (res.success && res.data) {
        Alert.alert(
          res.data.status === 'confirmed'
            ? 'Server confirmed'
            : 'Not yet confirmed',
          driverError(
            res.data.status === 'confirmed'
              ? 'The server accepted this action.'
              : res.data.errorMessage ||
                  res.data.conflictReason ||
                  'Retry later.',
          ),
        );
        await loadData();
      } else {
        const errorMsg = !res.success ? res.error.message : 'Retry failed.';
        Alert.alert(driverCopy('Sync Failed'), driverError(errorMsg));
      }
    } catch (err: any) {
      if (!isCurrent()) return;
      Alert.alert(
        driverCopy('Error'),
        driverError(err?.message || 'Could not retry operation.'),
      );
    } finally {
      replayLock.current = false;
      if (isCurrent()) setRetryingOpId(null);
    }
  };

  const handleDiscard = (op: SyncOperation) => {
    Alert.alert(
      driverCopy('Discard Queued Action?'),
      driverCopy(
        'Are you sure you want to discard {value0} ({value1}) from local storage? This removes obsolete or conflicting records.',
        { value0: op.title, value1: op.operationId },
      ),
      [
        { text: driverCopy('Cancel'), style: 'cancel' },
        {
          text: driverCopy('Discard'),
          style: 'destructive',
          onPress: async () => {
            if (!isCurrent()) return;
            const res = await syncRepository.discardOperation(op.operationId);
            if (!isCurrent()) return;
            if (res.success) {
              await loadData();
            } else {
              Alert.alert(driverCopy('Error'), driverError(res.error));
            }
          },
        },
      ],
    );
  };

  const handleBatchReplay = async () => {
    if (!isCurrent() || replayLock.current) return;
    replayLock.current = true;
    setIsBatchReplaying(true);
    try {
      const res = await syncRepository.batchReplayRetryable();
      if (!isCurrent()) return;
      if (res.success) {
        const { attempted, succeeded, failed, conflictsSkipped } = res.data;
        Alert.alert(
          driverCopy('Batch Replay Complete'),
          driverCopy(
            'Processed {value0} retryable actions:\n• {value1} Succeeded\n• {value2} Failed\n• {value3} Conflicts safely skipped',
            {
              value0: attempted,
              value1: succeeded,
              value2: failed,
              value3: conflictsSkipped,
            },
          ),
        );
        await loadData();
      } else {
        Alert.alert(driverCopy('Batch Failed'), driverError(res.error));
      }
    } catch (err: any) {
      if (!isCurrent()) return;
      Alert.alert(
        driverCopy('Error'),
        driverError(err?.message || 'Batch replay failed.'),
      );
    } finally {
      replayLock.current = false;
      if (isCurrent()) setIsBatchReplaying(false);
    }
  };

  const handleClearConfirmed = async () => {
    Alert.alert(
      driverCopy('Clear Confirmed Archives?'),
      driverCopy(
        'Remove all server-acknowledged records from the local queue? Locally pending and failed actions will be preserved.',
      ),
      [
        { text: driverCopy('Cancel'), style: 'cancel' },
        {
          text: driverCopy('Clear Confirmed'),
          onPress: async () => {
            if (!isCurrent()) return;
            const res = await syncRepository.clearCompletedOperations();
            if (!isCurrent()) return;
            if (res.success) {
              await loadData();
            } else {
              Alert.alert(driverCopy('Error'), driverError(res.error));
            }
          },
        },
      ],
    );
  };

  // Filtered queue projection
  const filteredQueue = useMemo(() => {
    return queue.filter((op) => {
      if (activeTab === 'LOCAL')
        return op.status === 'local' || op.status === 'pending';
      if (activeTab === 'FAILED') return op.status === 'failed';
      if (activeTab === 'CONFIRMED') return op.status === 'confirmed';
      if (activeTab === 'CONFLICT') return op.status === 'conflict';
      return true; // 'ALL'
    });
  }, [queue, activeTab]);

  const counts: Record<FilterTab, number> = useMemo(() => {
    return {
      ALL: queue.length,
      LOCAL: queue.filter(
        (op) => op.status === 'local' || op.status === 'pending',
      ).length,
      FAILED: queue.filter((op) => op.status === 'failed').length,
      CONFIRMED: queue.filter((op) => op.status === 'confirmed').length,
      CONFLICT: queue.filter((op) => op.status === 'conflict').length,
    };
  }, [queue]);

  const getStatusBadge = (status: SyncStatus) => {
    switch (status) {
      case 'confirmed':
        return {
          label: driverCopy('SERVER CONFIRMED'),
          variant: 'confirmed' as const,
        };
      case 'local':
        return {
          label: driverCopy('LOCALLY RECORDED'),
          variant: 'pending' as const,
        };
      case 'syncing':
        return {
          label: driverCopy('SYNCING...'),
          variant: 'assigned' as const,
        };
      case 'failed':
        return {
          label: driverCopy('SYNC FAILED'),
          variant: 'blocked' as const,
        };
      case 'conflict':
        return {
          label: driverCopy('CONFLICT BLOCKED'),
          variant: 'blocked' as const,
        };
      default:
        return {
          label: driverStatus(status.toUpperCase()),
          variant: 'neutral' as const,
        };
    }
  };

  const renderActionIcon = (actionType: SyncActionType) => {
    switch (actionType) {
      case 'quantity':
        return <Scale size={14} color="#165B33" />;
      case 'evidence':
        return <Camera size={14} color="#165B33" />;
      case 'incident':
        return <AlertTriangle size={14} color="#B91C1C" />;
      case 'location_telematics':
        return <Navigation size={14} color="#7A9184" />;
      case 'milestone':
      default:
        return <FileCheck size={14} color="#15803D" />;
    }
  };

  if (isLoading) {
    return (
      <ScreenWrapper
        header={
          <Header
            title={driverCopy('Offline Sync Queue')}
            statusBadge={driverCopy('LOADING')}
            showBack
            onBack={() => router.back()}
          />
        }
      >
        <View className="flex-1 justify-center items-center p-6">
          <LoadingIndicator
            label={driverCopy('Reading durable sync queue from storage...')}
          />
        </View>
      </ScreenWrapper>
    );
  }

  if (error) {
    return (
      <ScreenWrapper
        header={
          <Header
            title={driverCopy('Offline Sync Queue')}
            statusBadge={driverCopy('ERROR')}
            showBack
            onBack={() => router.back()}
          />
        }
        scrollable
      >
        <ErrorState
          title={driverCopy('Sync Queue Load Error')}
          message={driverError(error)}
          code="ERR_SYNC_QUEUE_LOAD"
          onRetry={handleRetryLoad}
        />
      </ScreenWrapper>
    );
  }

  const headerStatusBadge = summary
    ? syncQueueStatus(summary)
    : 'NO QUEUED ACTIONS';

  return (
    <ScreenWrapper
      header={
        <Header
          title={driverCopy('Offline Sync Queue')}
          subtitle={driverCopy('Trip actions stored on this device')}
          statusBadge={headerStatusBadge}
          showBack
          onBack={() => router.back()}
          rightAction={
            <TouchableOpacity
              onPress={handleRefresh}
              activeOpacity={0.7}
              className="px-2.5 py-1 bg-surface border border-outline rounded"
            >
              <Text className="text-[10px] font-mono-bold text-on-surface">
                {driverCopy('REFRESH')}
              </Text>
            </TouchableOpacity>
          }
        />
      }
      scrollable
    >
      <View className="flex-col gap-3.5 pb-8">
        {/* 1. Truth in Reporting / Offline Semantics Notice */}
        <View className="bg-surface-subtle p-3.5 rounded border border-outline flex-col gap-1.5">
          <View className="flex-row items-center gap-1.5">
            <Info size={14} color="#165B33" />
            <Text className="text-xs font-mono-bold text-primary uppercase">
              {driverCopy('Truth in Reporting & Offline Semantics')}
            </Text>
          </View>
          <Text className="text-xs font-work text-on-surface-variant leading-relaxed">
            {driverCopy(
              'Local persistence in device storage does not equal server acceptance. In-cab actions logged in low-cellular corridors remain clearly marked as',
            )}{' '}
            <Text className="font-space-bold text-on-surface">
              {driverCopy('[LOCALLY RECORDED]')}
            </Text>{' '}
            {driverCopy('until the API confirms them.')}
          </Text>
        </View>

        {/* 2. Sync Metrics Dashboard Card */}
        <Card
          subtitle={driverCopy('DEVICE QUEUE')}
          title={driverCopy('Queue Synchronization State')}
        >
          <View className="flex-col gap-2.5">
            <View className="flex-row gap-2">
              <View className="flex-1 p-2.5 rounded bg-surface-bright border border-outline-variant items-center">
                <Text className="text-[10px] font-mono text-outline uppercase">
                  {driverCopy('TOTAL RECORDS')}
                </Text>
                <Text className="text-xl font-space-bold text-primary mt-0.5">
                  {summary?.totalCount ?? 0}
                </Text>
              </View>

              <View className="flex-1 p-2.5 rounded bg-status-pending-bg border border-status-pending items-center">
                <Text className="text-[10px] font-mono text-primary uppercase">
                  {driverCopy('LOCAL PENDING')}
                </Text>
                <Text className="text-xl font-space-bold text-primary mt-0.5">
                  {summary?.localCount ?? 0}
                </Text>
              </View>

              <View className="flex-1 p-2.5 rounded bg-status-blocked-bg border border-error items-center">
                <Text className="text-[10px] font-mono text-error uppercase">
                  {driverCopy('FAILED / RETRY')}
                </Text>
                <Text className="text-xl font-space-bold text-error mt-0.5">
                  {summary?.failedCount ?? 0}
                </Text>
              </View>
            </View>

            <View className="flex-row items-center justify-between pt-1 border-t border-outline-variant/30">
              <View className="flex-row items-center gap-1">
                <Server size={12} color="#7A9184" />
                <Text className="text-[11px] font-work text-outline">
                  {driverCopy('Last Server Confirmation:')}
                </Text>
              </View>
              <Text className="text-[11px] font-mono-bold text-primary">
                {formatDateTime(summary?.lastServerSyncAt)}
              </Text>
            </View>
          </View>
        </Card>

        {/* 3. Batch Action Controls */}
        <View className="flex-row gap-2">
          <Button
            variant="primary"
            size="md"
            title={
              isBatchReplaying
                ? driverCopy('SYNCING QUEUE...')
                : driverCopy('RETRY ALL RETRYABLE (⟳)')
            }
            loading={isBatchReplaying}
            disabled={
              isBatchReplaying ||
              (summary?.localCount === 0 && summary?.failedCount === 0)
            }
            onPress={handleBatchReplay}
            className="flex-1"
          />
          <Button
            variant="outline"
            size="md"
            title={driverCopy('CLEAR CONFIRMED')}
            disabled={summary?.confirmedCount === 0}
            onPress={handleClearConfirmed}
            className="flex-1"
          />
        </View>

        {/* 4. Filter Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="flex-row gap-1.5"
        >
          {(
            ['ALL', 'LOCAL', 'FAILED', 'CONFIRMED', 'CONFLICT'] as FilterTab[]
          ).map((tab) => {
            const isSelected = activeTab === tab;
            const count = counts[tab];
            return (
              <TouchableOpacity
                key={tab}
                activeOpacity={0.7}
                onPress={() => setActiveTab(tab)}
                className={`px-3 py-1.5 rounded border flex-row items-center gap-1.5 mr-1.5 ${
                  isSelected
                    ? 'bg-primary border-primary'
                    : 'bg-surface-bright border-outline-variant'
                }`}
              >
                <Text
                  className={`text-xs font-mono-bold uppercase ${
                    isSelected ? 'text-on-primary' : 'text-on-surface-variant'
                  }`}
                >
                  {tab === 'LOCAL' ? driverCopy('LOCAL PENDING') : tab}
                </Text>
                <View
                  className={`px-1.5 py-0.2 rounded ${
                    isSelected ? 'bg-primary-container' : 'bg-surface-container'
                  }`}
                >
                  <Text
                    className={`text-[10px] font-mono-bold ${
                      isSelected ? 'text-on-primary' : 'text-primary'
                    }`}
                  >
                    {count}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* 5. Queued Action Cards */}
        {filteredQueue.length > 0 ? (
          <View className="flex-col gap-2.5">
            {filteredQueue.map((op) => {
              const badge = getStatusBadge(op.status);
              const isRetrying = retryingOpId === op.operationId;
              const isConflict = op.status === 'conflict';
              const isFailed = op.status === 'failed';
              const isLocal = op.status === 'local';

              return (
                <View
                  key={op.operationId}
                  className={`p-3.5 rounded border flex-col gap-2 ${
                    isConflict
                      ? 'bg-status-blocked-bg/40 border-error'
                      : isFailed
                        ? 'bg-[#FFF8F8] border-error/50'
                        : op.status === 'confirmed'
                          ? 'bg-surface-bright border-outline-variant'
                          : 'bg-surface-bright border-status-pending'
                  }`}
                >
                  {/* Card Header */}
                  <View className="flex-row items-start justify-between">
                    <View className="flex-1 pr-2">
                      <View className="flex-row items-center gap-1.5">
                        {renderActionIcon(op.actionType)}
                        <Text className="text-xs font-space-bold text-on-surface">
                          {driverLabel(op.title)}
                        </Text>
                      </View>
                      <Text className="text-[11px] font-work text-on-surface-variant mt-0.5">
                        {op.actionType === 'incident' ||
                        op.actionType === 'support_inquiry'
                          ? op.description
                          : driverLabel(op.description)}
                      </Text>
                    </View>

                    <Badge
                      label={driverLabel(badge.label)}
                      variant={badge.variant}
                      size="sm"
                    />
                  </View>

                  {/* Idempotency & Operation Details */}
                  {op.actionType === 'location_telematics' && (
                    <GpsStatus
                      point={queuedGpsPoint(op)}
                      phase={
                        op.status === 'confirmed'
                          ? 'uploaded'
                          : op.status === 'syncing'
                            ? 'uploading'
                            : op.status === 'conflict' || op.status === 'failed'
                              ? 'failed'
                              : 'queued'
                      }
                    />
                  )}
                  <View className="py-1.5 border-y border-outline-variant/30 flex-col gap-1">
                    <View className="flex-row items-center justify-between">
                      <Text className="text-[10px] font-mono text-outline">
                        {driverCopy('OPERATION REF:')}
                      </Text>
                      <Text className="text-[10px] font-mono-bold text-on-surface">
                        {op.operationId}
                      </Text>
                    </View>

                    <View className="flex-row items-center justify-between">
                      <Text className="text-[10px] font-mono text-outline">
                        {driverCopy('IDEMPOTENCY KEY:')}
                      </Text>
                      <Text className="text-[10px] font-mono-bold text-primary ">
                        {op.idempotencyKey}
                      </Text>
                    </View>

                    <View className="flex-row items-center justify-between">
                      <Text className="text-[10px] font-mono text-outline">
                        {driverCopy('RECORDED AT:')}
                      </Text>
                      <Text className="text-[10px] font-mono text-on-surface-variant">
                        {formatDateTime(op.createdAt)}
                      </Text>
                    </View>

                    {op.confirmedAt && (
                      <View className="flex-row items-center justify-between">
                        <Text className="text-[10px] font-mono text-status-confirmed">
                          {driverCopy('SERVER ACKNOWLEDGED:')}
                        </Text>
                        <Text className="text-[10px] font-mono-bold text-status-confirmed ">
                          {formatDateTime(op.confirmedAt)}
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* Conflict Explanation */}
                  {isConflict && op.conflictReason && (
                    <View className="p-2 bg-status-blocked-bg rounded border border-error/50 flex-col gap-1">
                      <View className="flex-row items-center gap-1">
                        <ShieldAlert size={12} color="#991B1B" />
                        <Text className="text-[10px] font-mono-bold text-error uppercase">
                          {driverCopy('Safe Conflict Guard Triggered')}
                        </Text>
                      </View>
                      <Text className="text-[11px] font-work text-on-surface leading-relaxed">
                        {driverError(op.conflictReason, op.errorCode)}
                      </Text>
                    </View>
                  )}

                  {/* Error Message */}
                  {isFailed && op.errorMessage && (
                    <View className="p-2 bg-error-container/30 rounded border border-error/30 flex-col gap-1">
                      <View className="flex-row items-center gap-1">
                        <AlertTriangle size={12} color="#991B1B" />
                        <Text className="text-[10px] font-mono-bold text-error uppercase">
                          {driverCopy(
                            'Last Attempt Error ({value0}/{value1}  Retries)',
                            { value0: op.retryCount, value1: op.maxRetries },
                          )}
                        </Text>
                      </View>
                      <Text className="text-[11px] font-work text-on-surface leading-relaxed">
                        {driverError(op.errorMessage, op.errorCode)}
                      </Text>
                    </View>
                  )}

                  {/* Action Buttons */}
                  <View className="pt-1 flex-row gap-2 justify-end">
                    {(isFailed || isLocal) && op.isRetryable && (
                      <Button
                        variant="primary"
                        size="sm"
                        title={
                          isRetrying
                            ? driverCopy('SYNCING...')
                            : driverCopy('RETRY SYNC (⟳)')
                        }
                        loading={isRetrying}
                        disabled={isRetrying}
                        onPress={() => handleRetrySingle(op)}
                        className="flex-1"
                      />
                    )}

                    {isConflict && (
                      <Button
                        variant="destructive"
                        size="sm"
                        title={driverCopy('DISCARD OBSOLETE')}
                        onPress={() => handleDiscard(op)}
                        className="flex-1"
                      />
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        ) : (
          <View className="p-6 items-center justify-center bg-surface-subtle rounded border border-outline">
            <Layers size={32} color="#7A9184" />
            <Text className="text-base font-space-bold text-on-surface mt-2">
              {driverCopy('No Operations Found')}
            </Text>
            <Text className="text-xs font-work text-on-surface-variant text-center mt-1">
              {driverCopy(
                'There are currently no queued sync actions under the {value0} filter view.',
                { value0: activeTab },
              )}
            </Text>
          </View>
        )}

        {/* 6. Current offline queue boundary */}
        <Card
          subtitle={driverCopy('CURRENT BEHAVIOR')}
          title={driverCopy('Offline Queue Limits')}
        >
          <View className="flex-col gap-2">
            <Text className="text-xs font-work text-on-surface-variant leading-relaxed">
              {driverCopy(
                'Only supported trip start, incident report, and load-event actions can be queued. OTP verification, photo uploads, and location updates require an online response.',
              )}
            </Text>

            <View className="p-2.5 bg-surface-subtle rounded border border-outline/50 flex-col gap-1.5">
              <Text className="text-[11px] font-work text-on-surface">
                •{' '}
                <Text className="font-space-bold">
                  {driverCopy('Storage:')}
                </Text>{' '}
                {driverCopy(
                  'Actions stay on this device until confirmed records are cleared or an action is discarded. There is no automatic 14-day deletion.',
                )}
              </Text>
              <Text className="text-[11px] font-work text-on-surface">
                •{' '}
                <Text className="font-space-bold">
                  {driverCopy('Sign-Out Policy:')}
                </Text>{' '}
                {driverCopy(
                  'Queue records remain isolated to the driver profile without silent data purging.',
                )}
              </Text>
              <Text className="text-[11px] font-work text-on-surface">
                •{' '}
                <Text className="font-space-bold">
                  {driverCopy('Retries:')}
                </Text>{' '}
                {driverCopy(
                  'Each action carries a retry limit. Opening this screen or using Retry can replay supported actions when connected; timed backoff is not scheduled.',
                )}
              </Text>
              <Text className="text-[11px] font-work text-on-surface">
                •{' '}
                <Text className="font-space-bold">
                  {driverCopy('OTP Safety:')}
                </Text>{' '}
                {driverCopy(
                  'OTP verification is never saved for offline replay.',
                )}
              </Text>
            </View>

            <Button
              variant="outline"
              size="md"
              title={driverCopy('RETURN TO DASHBOARD')}
              onPress={() => router.replace('/(app)/(tabs)')}
              className="mt-1"
            />
          </View>
        </Card>
      </View>
    </ScreenWrapper>
  );
}
