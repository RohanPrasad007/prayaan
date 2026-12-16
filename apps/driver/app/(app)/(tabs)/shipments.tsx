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
import { ShipmentCargoFacts } from '@/src/components/shipments/ShipmentFacts';
import { shipmentRepository } from '@/src/repositories';
import { useAuthStore } from '@/src/stores/useAuthStore';
import { useDriverMessages } from '@/src/i18n/useDriverMessages';
import {
  nextStep,
  shipmentAction,
  statusLabel,
  isCurrentShipment,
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
  const driverId = useAuthStore((s) => s.driver?.driverId);
  return <DriverShipments key={driverId || 'signed-out'} driverId={driverId} />;
}
function DriverShipments({ driverId }: { driverId?: string }) {
  useAppLanguage();
  const router = useRouter(),
    driver = useAuthStore((s) => s.driver);
  const approved = driver?.kycStatus === 'approved';
  const suspended = ['suspended', 'blocked'].includes(driver?.dutyStatus || '');
  const { messages: m } = useDriverMessages();
  const generation = useRef(0);
  const [state, setState] = useState<{
    shipments: Shipment[];
    loading: boolean;
    error?: string;
    checked: boolean;
  }>({ shipments: [], loading: true, checked: false });
  const [filter, setFilter] = useState<Filter>('all');
  const load = useCallback(async () => {
    const run = ++generation.current;
    setState((old) => ({ ...old, loading: true, error: undefined }));
    const valid = () =>
      run === generation.current &&
      Boolean(driverId) &&
      useAuthStore.getState().driver?.driverId === driverId;
    if (!driverId) {
      setState({
        shipments: [],
        loading: false,
        checked: false,
        error: 'Sign in to view your assigned work.',
      });
      return;
    }
    try {
      const result = await shipmentRepository.getAssignedShipments();
      if (!result.success) throw new Error(result.error.message);
      if (
        result.data.some(
          (s) => isCurrentShipment(s) && s.assignedDriverId !== driverId,
        )
      )
        throw new Error(
          'This consignment is no longer assigned to this Driver. Refresh work.',
        );
      if (valid())
        setState({ shipments: result.data, loading: false, checked: true });
    } catch (error) {
      if (valid())
        setState((old) => ({
          ...old,
          loading: false,
          error:
            error instanceof Error
              ? error.message
              : 'Could not load shipments.',
        }));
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
  const current = state.shipments.filter(isCurrentShipment),
    completed = state.shipments.filter((s) => s.status === 'delivered');
  const counts = {
    all: state.shipments.length,
    current: current.length,
    completed: completed.length,
  };
  const shown =
    filter === 'current'
      ? current
      : filter === 'completed'
        ? completed
        : state.shipments;
  const known = state.checked && !state.loading && !state.error;
  const canAct =
    known &&
    useAuthStore.getState().driver?.driverId === driverId &&
    !suspended;
  return (
    <ScreenWrapper
      hasTabBar
      scrollable
      contentContainerStyle={{
        width: '100%',
        maxWidth: 720,
        alignSelf: 'center',
      }}
      header={
        <Header
          title={m.queue}
          statusBadge={
            known
              ? driverCopy('{value0}: {value1}', {
                  value0: m.current,
                  value1: current.length,
                })
              : driverCopy('Current work count unavailable')
          }
        />
      }
    >
      <View className="gap-4 pb-4">
        <View className="gap-2">
          <Text className="text-sm font-work text-on-surface-variant">
            {m.queueHelp}
          </Text>
          <Button
            title={m.refresh}
            variant="outline"
            loading={state.loading}
            onPress={load}
          />
        </View>
        {!approved && (
          <Button title={m.kyc} onPress={() => router.push('/(app)/kyc')} />
        )}
        <View className="flex-row flex-wrap gap-2">
          {(['all', 'current', 'completed'] as const).map((value) => (
            <TouchableOpacity
              key={value}
              accessibilityRole="tab"
              accessibilityState={{
                selected: filter === value,
                disabled: !known,
              }}
              accessibilityLabel={driverCopy('{value0}, {value1}', {
                value0: m[value],
                value1: known ? counts[value] : '—',
              })}
              disabled={!known}
              onPress={() => setFilter(value)}
              className={`min-h-[48px] px-4 rounded-xl border justify-center ${filter === value ? 'bg-primary border-primary' : 'bg-surface-lowest border-outline-variant'}`}
            >
              <Text
                className={`font-work-bold ${filter === value ? 'text-on-primary' : 'text-on-surface'}`}
              >
                {m[value]} {known ? counts[value] : '—'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        {state.loading ? (
          <LoadingIndicator label={driverCopy('Checking your assignments…')} />
        ) : state.error ? (
          <View className="gap-2">
            <ErrorState
              title={m.loadError}
              message={driverError(state.error)}
              retryTitle={m.retry}
              onRetry={load}
            />
            {state.checked && (
              <Text className="text-sm font-work text-on-surface-variant">
                {driverCopy(
                  'Work could not be refreshed. Actions are paused until a successful refresh.',
                )}
              </Text>
            )}
          </View>
        ) : shown.length === 0 ? (
          <EmptyState
            title={state.shipments.length ? m.noMatch : m.empty}
            description={state.shipments.length ? m.noMatchHelp : m.emptyHelp}
          />
        ) : (
          shown.map((shipment) => {
            const badge = getShipmentStatusBadge(shipment.status),
              action = shipmentAction(shipment);
            const ended =
              shipment.status !== 'delivered' &&
              ['completed', 'cancelled'].includes(shipment.assignmentStatus);
            const label =
              shipment.status === 'delivered'
                ? m.summary
                : ['allocated', 'at_pickup'].includes(shipment.status)
                  ? m.pickupAction
                  : m.tripAction;
            const reference = shipment.publicRef || shipment.shipmentId;
            return (
              <Card
                key={shipment.shipmentId}
                title={`${shipment.origin.city || m.unknownAddress} → ${shipment.destination.city || m.unknownAddress}`}
                subtitle={`${m.reference}: ${reference}`}
                headerRight={
                  <Badge
                    label={
                      ended
                        ? driverCopy('Assignment ended')
                        : statusLabel(
                            shipment.status,
                            m,
                            shipment.awaitingBuyerConfirmation,
                          )
                    }
                    variant={ended ? 'neutral' : badge.variant}
                    size="sm"
                  />
                }
              >
                <View className="gap-3">
                  <View className="gap-1">
                    <Text className="text-sm font-work text-on-surface">
                      {m.pickup}: {shipment.origin.name || m.unknownAddress}
                    </Text>
                    <Text className="text-sm font-work text-on-surface">
                      {m.delivery}:{' '}
                      {shipment.destination.name || m.unknownAddress}
                    </Text>
                  </View>
                  <Text className="text-sm font-work-bold text-primary">
                    {m.next}:{' '}
                    {ended
                      ? driverCopy(
                          'Assignment ended. Refresh work or contact Fleet before continuing.',
                        )
                      : nextStep(shipment, m)}
                  </Text>
                  {action && approved && (
                    <Button
                      title={label}
                      disabled={!canAct}
                      onPress={() => {
                        if (canAct) router.push(action as any);
                      }}
                      accessibilityLabel={`${label}, ${reference}`}
                    />
                  )}
                  {shipment.status === 'allocated' && !ended && (
                    <Text className="text-xs font-work text-on-surface-variant">
                      {driverCopy('Assignment is not pickup confirmation.')}
                    </Text>
                  )}
                  <ShipmentCargoFacts shipment={shipment} compact />
                  <Button
                    title={m.details}
                    variant="outline"
                    accessibilityLabel={`${m.details}, ${reference}`}
                    onPress={() => {
                      if (canAct)
                        router.push({
                          pathname: '/(app)/shipments/[id]',
                          params: { id: shipment.shipmentId },
                        });
                    }}
                    disabled={!canAct}
                  />
                  {!shipment.tripId && (
                    <Text className="text-sm font-work text-error">
                      {m.missingTrip}
                    </Text>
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
