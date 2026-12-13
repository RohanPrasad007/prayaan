import {
  driverStatus,
  driverError,
  driverCopy,
  useAppLanguage,
} from '@/src/i18n/copy';
import { Text } from '@/src/i18n/NativeText';

import React, { useState, useCallback, useRef } from 'react';
import { View, TouchableOpacity } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import {
  ScreenWrapper,
  Header,
  Card,
  Badge,
  Button,
  EmptyState,
  ErrorState,
  LoadingIndicator,
} from '@/src/components';
import { LanguageSelector } from '@/src/components/LanguageSelector';
import { shipmentRepository } from '@/src/repositories';
import { useAuthStore } from '@/src/stores/useAuthStore';
import { useDriverMessages } from '@/src/i18n/useDriverMessages';
import {
  formatSchedule,
  nextStep,
  shipmentAction,
  statusLabel,
} from '@/src/presentation/shipmentPresentation';
import type { Shipment, ShipmentStatus } from '@/src/models';

type Filter = 'all' | 'current' | 'completed';
export function getShipmentStatusBadge(status: ShipmentStatus) {
  return {
    label: driverStatus(status.toUpperCase().replace(/_/g, ' ')),
    variant:
      status === 'delivered'
        ? ('confirmed' as const)
        : status === 'cancelled' || status === 'disputed'
          ? ('blocked' as const)
          : status === 'allocated' || status === 'loaded'
            ? ('chassis' as const)
            : ('assigned' as const),
  };
}
export default function ShipmentsTabScreen() {
  useAppLanguage();

  const router = useRouter();
  const driver = useAuthStore((s) => s.driver);
  const driverId = driver?.driverId;
  const approved = driver?.kycStatus === 'approved';
  const { language, messages: m } = useDriverMessages();
  const generation = useRef(0);
  const [state, setState] = useState<{
    shipments: Shipment[];
    loading: boolean;
    error?: string;
    driverId?: string;
  }>({ shipments: [], loading: true });
  const [filter, setFilter] = useState<Filter>('all');
  const load = useCallback(async () => {
    const run = ++generation.current;
    setState((previous) => ({
      shipments: previous.driverId === driverId ? previous.shipments : [],
      loading: true,
      driverId,
    }));
    try {
      const result = await shipmentRepository.getAssignedShipments();
      if (!result.success) throw new Error(result.error.message);
      if (
        run === generation.current &&
        useAuthStore.getState().driver?.driverId === driverId
      )
        setState({ shipments: result.data, loading: false, driverId });
    } catch (error) {
      if (
        run === generation.current &&
        useAuthStore.getState().driver?.driverId === driverId
      )
        setState({
          shipments: [],
          loading: false,
          driverId,
          error:
            error instanceof Error
              ? error.message
              : 'Could not load shipments.',
        });
    }
  }, [driverId]);
  useFocusEffect(
    useCallback(() => {
      void load();
      return () => {
        generation.current++;
      };
    }, [load]),
  );
  const shipments = state.driverId === driverId ? state.shipments : [];
  const current = shipments.filter(
    (s) => !['delivered', 'cancelled'].includes(s.status),
  );
  const completed = shipments.filter((s) => s.status === 'delivered');
  const counts = {
    all: shipments.length,
    current: current.length,
    completed: completed.length,
  };
  const shown =
    filter === 'current'
      ? current
      : filter === 'completed'
        ? completed
        : shipments;
  const loading = state.loading || state.driverId !== driverId;
  return (
    <ScreenWrapper
      hasTabBar
      scrollable
      header={
        <Header
          title={m.queue}
          statusBadge={driverCopy('{value0}: {value1}', {
            value0: m.current,
            value1: current.length,
          })}
        />
      }
    >
      <View className="gap-3">
        <LanguageSelector />
        <Text className="text-sm text-on-surface-variant">{m.queueHelp}</Text>
        {!approved && (
          <Button title={m.kyc} onPress={() => router.push('/(app)/kyc')} />
        )}
        <View className="flex-row flex-wrap gap-2">
          {(['all', 'current', 'completed'] as const).map((value) => (
            <TouchableOpacity
              key={value}
              accessibilityRole="tab"
              accessibilityState={{ selected: filter === value }}
              accessibilityLabel={driverCopy('{value0}, {value1}', {
                value0: m[value],
                value1: counts[value],
              })}
              onPress={() => setFilter(value)}
              className={`min-h-[48px] px-4 rounded-xl border justify-center ${filter === value ? 'bg-primary border-primary' : 'bg-surface border-outline'}`}
            >
              <Text
                className={
                  filter === value ? 'text-on-primary' : 'text-on-surface'
                }
              >
                {m[value]} {counts[value]}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        {loading ? (
          <LoadingIndicator label={m.loading} />
        ) : state.error ? (
          <ErrorState
            title={m.loadError}
            message={driverError(state.error)}
            retryTitle={m.retry}
            onRetry={load}
          />
        ) : shown.length === 0 ? (
          <EmptyState
            title={shipments.length ? m.noMatch : m.empty}
            description={shipments.length ? m.noMatchHelp : m.emptyHelp}
            actionTitle={m.refresh}
            onAction={load}
          />
        ) : (
          shown.map((shipment) => {
            const badge = getShipmentStatusBadge(shipment.status);
            const action = shipmentAction(shipment);
            const label =
              shipment.status === 'delivered'
                ? m.summary
                : shipment.status === 'allocated' ||
                    shipment.status === 'at_pickup'
                  ? m.pickupAction
                  : m.tripAction;
            return (
              <Card
                key={shipment.shipmentId}
                title={driverCopy('{value0} → {value1}', {
                  value0: shipment.origin.city || m.unknownAddress,
                  value1: shipment.destination.city || m.unknownAddress,
                })}
                subtitle={driverCopy('{value0}: {value1}', {
                  value0: m.reference,
                  value1: shipment.publicRef || shipment.shipmentId,
                })}
                headerRight={
                  <Badge
                    label={statusLabel(
                      shipment.status,
                      m,
                      shipment.awaitingBuyerConfirmation,
                    )}
                    variant={badge.variant}
                    size="sm"
                  />
                }
              >
                <View className="gap-2">
                  <Text className="text-xs text-on-surface-variant">
                    {m.tripReference}: {shipment.tripId || m.missingTrip}
                  </Text>
                  <Text className="text-sm text-on-surface">
                    {m.pickup}: {shipment.origin.name}
                  </Text>
                  <Text className="text-sm text-on-surface">
                    {m.delivery}: {shipment.destination.name}
                  </Text>
                  <Text className="text-sm text-on-surface">
                    {shipment.weightKg != null
                      ? driverCopy('{value0} kg', {
                          value0: shipment.weightKg.toLocaleString(),
                        })
                      : m.unknownWeight}{' '}
                    •{' '}
                    {shipment.packageCount != null
                      ? driverCopy('{value0} {value1}', {
                          value0: shipment.packageCount,
                          value1: language === 'hi' ? 'पैकेज' : 'packages',
                        })
                      : m.unknownPackages}
                  </Text>
                  {shipment.cargoMeasurementSource === 'PROVISIONAL' && (
                    <Text className="text-sm text-on-surface-variant">
                      {m.provisional}
                    </Text>
                  )}
                  <Text className="text-sm text-on-surface-variant">
                    {m.pickupTime}:{' '}
                    {formatSchedule(shipment.plannedPickupAt, language, m)}
                  </Text>
                  <Text className="text-sm text-on-surface-variant">
                    {m.deliveryTime}:{' '}
                    {formatSchedule(shipment.plannedDeliveryAt, language, m)}
                  </Text>
                  <Text
                    className="text-sm text-on-surface"
                    accessibilityLabel={driverCopy('{value0}: {value1}', {
                      value0: m.next,
                      value1: nextStep(shipment, m),
                    })}
                  >
                    {m.next}: {nextStep(shipment, m)}
                  </Text>
                  <Button
                    title={m.details}
                    variant="secondary"
                    onPress={() =>
                      router.push({
                        pathname: '/(app)/shipments/[id]',
                        params: { id: shipment.shipmentId },
                      })
                    }
                  />
                  {action && approved && (
                    <Button
                      title={label}
                      onPress={() => router.push(action as any)}
                      accessibilityLabel={driverCopy('{value0}, {value1}', {
                        value0: label,
                        value1: shipment.publicRef || shipment.shipmentId,
                      })}
                    />
                  )}
                  {!shipment.tripId && (
                    <Text className="text-error">{m.missingTrip}</Text>
                  )}
                </View>
              </Card>
            );
          })
        )}
      </View>
    </ScreenWrapper>
  );
}
