import {
  driverStatus,
  driverError,
  driverCopy,
  useAppLanguage,
} from '@/src/i18n/copy';
import { Text } from '@/src/i18n/NativeText';
import React, { useState, useCallback, useRef } from 'react';
import { View, Modal, ScrollView } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import {
  ScreenWrapper,
  Header,
  Card,
  Button,
  LoadingIndicator,
} from '@/src/components';
import {
  driverRepository,
  tripRepository,
  shipmentRepository,
  notificationRepository,
} from '@/src/repositories';
import { useAuthStore } from '@/src/stores/useAuthStore';
import { useDriverMessages } from '@/src/i18n/useDriverMessages';
import {
  tripNextStep,
  nextStep,
  shipmentAction,
  statusLabel,
} from '@/src/presentation/shipmentPresentation';
import { getPoolExecution } from '@/src/services/api/poolExecution';
import { navigationTarget } from '@/src/services/tripNavigation';
import type {
  DriverProfile,
  Trip,
  Shipment,
  DriverDutyStatus,
  StopAddress,
  Result,
} from '@/src/models';

function getGreeting(firstName?: string): string {
  const hour = new Date().getHours();
  let timeGreeting = driverCopy('Namaste');
  if (hour >= 4 && hour < 12) {
    timeGreeting = driverCopy('Good morning');
  } else if (hour >= 12 && hour < 17) {
    timeGreeting = driverCopy('Good afternoon');
  } else if (hour >= 17 && hour < 22) {
    timeGreeting = driverCopy('Good evening');
  } else {
    timeGreeting = driverCopy('Night shift');
  }
  return firstName ? `${timeGreeting}, ${firstName}` : timeGreeting;
}

export function getDutyBadge(status: DriverDutyStatus) {
  switch (status) {
    case 'active':
      return {
        label: driverCopy('● ON DUTY'),
        fullLabel: driverCopy('ON DUTY (AVAILABLE)'),
        subtext: driverCopy(
          'Available for highway freight dispatches and corridor trips.',
        ),
        variant: 'confirmed' as const,
        bgClass:
          'bg-status-confirmed-bg border-[#BBF7D0] text-status-confirmed',
        dotColor: '#15803D',
      };
    case 'on_trip':
      return {
        label: driverCopy('● ON TRIP'),
        fullLabel: driverCopy('ON TRIP (IN TRANSIT)'),
        subtext: driverCopy(
          'Commercial freight consignment currently in transit on corridor.',
        ),
        variant: 'assigned' as const,
        bgClass: 'bg-status-assigned-bg border-[#BBF7D0] text-status-assigned',
        dotColor: '#165B33',
      };
    case 'break':
      return {
        label: driverCopy('☕ ON BREAK'),
        fullLabel: driverCopy('ON BREAK (REST STOP)'),
        subtext: driverCopy(
          'Shift paused for rest stop or meal. Standing by on highway.',
        ),
        variant: 'pending' as const,
        bgClass: 'bg-status-pending-bg border-[#FDE68A] text-[#B45309]',
        dotColor: '#B45309',
      };
    case 'suspended':
    case 'blocked':
      return {
        label: driverCopy('✕ SUSPENDED'),
        fullLabel: driverCopy('ACCOUNT SUSPENDED'),
        subtext: driverCopy(
          'Driver profile administratively locked by fleet operations.',
        ),
        variant: 'blocked' as const,
        bgClass: 'bg-status-blocked-bg border-[#FECACA] text-error',
        dotColor: '#B91C1C',
      };
    case 'off_duty':
    default:
      return {
        label: driverCopy('○ OFF DUTY'),
        fullLabel: driverCopy('OFF DUTY (SHIFT ENDED)'),
        subtext: driverCopy(
          'Shift ended. Inactive for dispatches. Off-highway rest period.',
        ),
        variant: 'neutral' as const,
        bgClass:
          'bg-surface-container border-outline-variant text-on-surface-variant',
        dotColor: '#7A9184',
      };
  }
}

type Snapshot = {
  profile: DriverProfile;
  trip: Trip | null;
  shipments: Shipment[];
  unread: number | null;
  stop: { address: StopAddress; kind: string } | null;
  stopUnavailable: boolean;
  routeComplete: boolean;
};
function resultData<T>(settled: PromiseSettledResult<Result<T>>): T {
  if (settled.status === 'rejected') throw settled.reason;
  if (!settled.value.success) throw new Error(settled.value.error.message);
  return settled.value.data;
}
function currentShipments(shipments: Shipment[]) {
  return shipments.filter(
    (s) =>
      !['delivered', 'cancelled'].includes(s.status) &&
      !['completed', 'cancelled'].includes(s.assignmentStatus),
  );
}
function liveTrip(trip: Trip | null) {
  return trip &&
    (!['delivered', 'cancelled'].includes(trip.status) ||
      trip.awaitingBuyerConfirmation)
    ? trip
    : null;
}
export default function HomeDashboardScreen() {
  const driverId = useAuthStore((s) => s.driver?.driverId);
  return <DriverHome key={driverId || 'signed-out'} driverId={driverId} />;
}
function DriverHome({ driverId }: { driverId?: string }) {
  useAppLanguage();
  const { messages: m } = useDriverMessages();
  const router = useRouter();
  const actor = useAuthStore((s) => s.driver);
  const updateDuty = useAuthStore((s) => s.updateDutyStatus);
  const generation = useRef(0),
    focused = useRef(false),
    focusEpoch = useRef(0),
    dutyBusy = useRef(false);
  const [state, setState] = useState<{
    loading: boolean;
    data: Snapshot | null;
    error: string;
  }>({ loading: true, data: null, error: '' });
  const [availability, setAvailability] = useState(false),
    [updating, setUpdating] = useState(false),
    [dutyError, setDutyError] = useState(''),
    [dutyUncertain, setDutyUncertain] = useState(false),
    [dutyNotice, setDutyNotice] = useState(false);
  const current = () =>
    focused.current &&
    Boolean(driverId) &&
    useAuthStore.getState().driver?.driverId === driverId;
  const load = useCallback(async (): Promise<Snapshot | null> => {
    const run = ++generation.current;
    const valid = () =>
      focused.current &&
      run === generation.current &&
      Boolean(driverId) &&
      useAuthStore.getState().driver?.driverId === driverId;
    setState((old) => ({ ...old, loading: true, error: '' }));
    try {
      const results = await Promise.allSettled([
        driverRepository.getDriverProfile(),
        tripRepository.getActiveTrip(),
        shipmentRepository.getAssignedShipments(),
        notificationRepository.getNotifications(),
      ]);
      const profile = resultData(results[0]),
        trip = resultData(results[1]),
        shipments = resultData(results[2]);
      if (!profile || profile.driverId !== driverId)
        throw new Error(
          'Driver profile does not match this account. Refresh or sign in again.',
        );
      if (trip && (trip.driverId !== driverId || !trip.tripId))
        throw new Error('Current trip does not match this Driver.');
      if (
        currentShipments(shipments).some((s) => s.assignedDriverId !== driverId)
      )
        throw new Error(
          'Assignment ownership is unavailable. Refresh your work list.',
        );
      let unread: number | null = null;
      try {
        unread = resultData(results[3]).filter((n) => !n.readAt).length;
      } catch {
        /* Alerts remain unknown without blocking known work. */
      }
      let stop: Snapshot['stop'] = null,
        stopUnavailable = false,
        routeComplete = false;
      if (liveTrip(trip) && !trip!.awaitingBuyerConfirmation) {
        try {
          const execution = trip!.hasPooledRoute
            ? await getPoolExecution(trip!.tripId)
            : null;
          if (
            trip!.hasPooledRoute &&
            execution &&
            execution.tripVersion === trip!.routeVersion &&
            !execution.nextStop &&
            execution.stops.length > 0 &&
            execution.stops.every((s) => s.completed)
          )
            routeComplete = true;
          else stop = navigationTarget(trip!, execution);
        } catch {
          stopUnavailable = true;
        }
      }
      if (!valid()) return null;
      const data = {
        profile,
        trip,
        shipments,
        unread,
        stop,
        stopUnavailable,
        routeComplete,
      };
      setState({ loading: false, data, error: '' });
      setDutyUncertain(false);
      setDutyError('');
      return data;
    } catch (error) {
      if (valid())
        setState((old) => ({
          ...old,
          loading: false,
          error:
            error instanceof Error ? error.message : 'Could not load your work',
        }));
      return null;
    }
  }, [driverId]);
  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      focusEpoch.current++;
      dutyBusy.current = false;
      setUpdating(false);
      void load();
      return () => {
        focused.current = false;
        focusEpoch.current++;
        generation.current++;
      };
    }, [load]),
  );
  const data = state.data,
    profile = data?.profile,
    trip = liveTrip(data?.trip || null),
    shipments = data ? currentShipments(data.shipments) : [];
  const approved = profile?.kycStatus === 'approved',
    suspended =
      profile?.dutyStatus === 'suspended' || profile?.dutyStatus === 'blocked';
  const duty = profile ? getDutyBadge(profile.dutyStatus) : null;
  const canChange =
    Boolean(data) &&
    !state.loading &&
    !state.error &&
    !updating &&
    !dutyUncertain &&
    !suspended;
  async function changeDuty(status: DriverDutyStatus) {
    if (
      dutyBusy.current ||
      !canChange ||
      !current() ||
      (status === 'off_duty' && trip) ||
      (status === 'active' && !approved)
    )
      return;
    const epoch = focusEpoch.current;
    const sameFocus = () => current() && focusEpoch.current === epoch;
    dutyBusy.current = true;
    setUpdating(true);
    setDutyError('');
    setDutyNotice(false);
    try {
      const accepted = await updateDuty(status);
      if (!sameFocus()) return;
      if (!accepted) {
        setDutyUncertain(true);
        setDutyError(
          useAuthStore.getState().error?.message ||
            'Could not confirm the new status. Refresh work before changing availability again.',
        );
        return;
      }
      const readback = await load();
      if (!sameFocus()) return;
      if (!readback || readback.profile.dutyStatus !== status) {
        setDutyUncertain(true);
        setDutyError(
          'Could not confirm the new status. Refresh work before changing availability again.',
        );
        return;
      }
      setDutyNotice(true);
      setAvailability(false);
    } catch {
      if (sameFocus()) {
        setDutyUncertain(true);
        setDutyError(
          'Could not confirm the new status. Refresh work before changing availability again.',
        );
      }
    } finally {
      if (sameFocus()) {
        dutyBusy.current = false;
        setUpdating(false);
      }
    }
  }
  const refresh = () => {
    setDutyNotice(false);
    void load();
  };
  const resume = () => {
    if (
      !trip ||
      !current() ||
      state.loading ||
      state.error ||
      !approved ||
      suspended
    )
      return;
    router.push({
      pathname: trip.hasPooledRoute
        ? '/(app)/trip/pooled'
        : '/(app)/trip/active',
      params: { tripId: trip.tripId },
    } as any);
  };
  const single = shipments.length === 1 ? shipments[0] : null;
  const singleAction = single ? shipmentAction(single) : null;
  if (!driverId)
    return (
      <ScreenWrapper>
        <Text>{driverCopy('Return to Driver sign-in')}</Text>
        <Button
          title={driverCopy('Return to Driver sign-in')}
          onPress={() => router.replace('/(auth)/sign-in')}
        />
      </ScreenWrapper>
    );
  return (
    <ScreenWrapper
      hasTabBar
      scrollable
      contentContainerStyle={{
        width: '100%',
        maxWidth: 640,
        alignSelf: 'center',
      }}
      header={
        <Header
          title={m.home}
          showBack={false}
          statusBadge={duty?.label || driverCopy('SYNCING')}
        />
      }
    >
      <View className="gap-4 pb-4">
        <View className="gap-1">
          <Text className="text-sm font-work text-on-surface-variant">
            {getGreeting((profile || actor)?.fullName?.split(' ')[0])}
          </Text>
          <Text className="text-xl font-space-bold text-on-surface">
            {(profile || actor)?.fullName || driverCopy('Driver')}
          </Text>
        </View>
        {state.loading && !data ? (
          <LoadingIndicator label={driverCopy('Loading your work…')} />
        ) : null}
        {state.error ? (
          <Card
            variant="warning"
            title={driverCopy('Could not load your work')}
          >
            <Text
              accessibilityRole="alert"
              className="text-sm font-work text-error"
            >
              {driverError(state.error)}
            </Text>
            <Text className="text-sm font-work text-on-surface-variant">
              {driverCopy(
                'Work could not be refreshed. Actions are paused until a successful refresh.',
              )}
            </Text>
            {data && (
              <Text className="text-xs font-work text-on-surface-variant">
                {driverCopy('Showing the last successful work check.')}
              </Text>
            )}
            <Button
              title={driverCopy('Refresh work')}
              loading={state.loading}
              onPress={refresh}
            />
          </Card>
        ) : null}
        {data && !state.error && (
          <Card title={m.current} variant="primary">
            {state.loading && (
              <Text accessibilityLiveRegion="polite">
                {driverCopy('Loading your work…')}
              </Text>
            )}
            {trip ? (
              <>
                <Text className="font-work-bold text-on-surface">
                  {trip.awaitingBuyerConfirmation
                    ? m.awaitingBuyer
                    : driverStatus(
                        trip.status.toUpperCase().replace(/_/g, ' '),
                      )}
                </Text>
                <Text className="text-base font-space-bold text-on-surface">
                  {trip.origin.city || m.unknownAddress} →{' '}
                  {trip.destination.city || m.unknownAddress}
                </Text>
                {data.stop && (
                  <View className="rounded-xl border border-outline-variant bg-surface-lowest p-3 gap-1">
                    <Text className="text-xs font-work-bold text-primary">
                      {driverCopy('Next stop')} ·{' '}
                      {data.stop.kind === 'PICKUP' ? m.pickup : m.delivery}
                    </Text>
                    <Text className="font-work-bold text-on-surface">
                      {data.stop.address.city || m.unknownAddress}
                    </Text>
                    <Text className="text-sm font-work text-on-surface-variant">
                      {data.stop.address.name ||
                        data.stop.address.addressLine ||
                        m.unknownAddress}
                    </Text>
                  </View>
                )}
                {data.stopUnavailable && (
                  <Text className="text-sm font-work text-on-surface-variant">
                    {driverCopy(
                      'Next stop unavailable. Open the route to check current stops.',
                    )}
                  </Text>
                )}
                {data.routeComplete && (
                  <Text className="text-sm font-work text-on-surface-variant">
                    {driverCopy('No pending route stops')}
                  </Text>
                )}
                <Text className="text-sm font-work text-on-surface-variant">
                  {trip.hasPooledRoute
                    ? driverCopy(
                        'Open the route and follow the next stop’s pickup or delivery steps.',
                      )
                    : tripNextStep(trip, m)}
                </Text>
                <Text className="text-xs font-work text-on-surface-variant">
                  {driverCopy('Trip ID ends {value0}', {
                    value0: trip.tripId.slice(-8),
                  })}
                </Text>
                <Button
                  title={
                    !approved
                      ? m.kyc
                      : trip.hasPooledRoute
                        ? driverCopy('Review pooled route')
                        : driverCopy('Resume trip')
                  }
                  disabled={state.loading || suspended}
                  onPress={() =>
                    approved ? resume() : router.push('/(app)/kyc')
                  }
                />
              </>
            ) : single ? (
              <>
                <Text className="font-work-bold text-on-surface">
                  {single.publicRef || m.current}
                </Text>
                <Text className="text-base font-space-bold text-on-surface">
                  {single.origin.city || m.unknownAddress} →{' '}
                  {single.destination.city || m.unknownAddress}
                </Text>
                <Text className="text-sm font-work text-primary">
                  {statusLabel(
                    single.status,
                    m,
                    single.awaitingBuyerConfirmation,
                  )}
                </Text>
                <Text className="text-sm font-work text-on-surface-variant">
                  {nextStep(single, m)}
                </Text>
                <Button
                  title={
                    !approved
                      ? m.kyc
                      : singleAction
                        ? single.status === 'allocated' ||
                          single.status === 'at_pickup'
                          ? m.pickupAction
                          : m.tripAction
                        : m.details
                  }
                  disabled={state.loading || suspended}
                  onPress={() => {
                    if (!current() || state.loading || state.error || suspended)
                      return;
                    if (!approved) router.push('/(app)/kyc');
                    else if (singleAction) router.push(singleAction as any);
                    else
                      router.push(
                        `/(app)/shipments/${single.shipmentId}` as any,
                      );
                  }}
                />
              </>
            ) : shipments.length ? (
              <>
                <Text className="font-work-bold text-on-surface">
                  {driverCopy('Current assignments: {value0}', {
                    value0: shipments.length,
                  })}
                </Text>
                <Text className="text-sm font-work text-on-surface-variant">
                  {driverCopy(
                    'Work is assigned. Choose a consignment in your work queue.',
                  )}
                </Text>
                <Button
                  title={m.queue}
                  onPress={() => router.push('/(app)/(tabs)/shipments')}
                />
              </>
            ) : (
              <>
                <Text className="text-lg font-space-bold text-on-surface">
                  {driverCopy('No Work Currently Assigned')}
                </Text>
                <Text className="text-sm font-work text-on-surface-variant">
                  {driverCopy('Refresh work to check for new assignments.')}
                </Text>
                <Button
                  title={driverCopy('Refresh work')}
                  loading={state.loading}
                  onPress={refresh}
                />
              </>
            )}
            {trip || single || shipments.length ? (
              <Button
                title={driverCopy('Refresh work')}
                variant="outline"
                loading={state.loading}
                onPress={refresh}
              />
            ) : null}
            {data.trip && !trip && data.trip.status === 'delivered' && (
              <Button
                title={m.summary}
                variant="outline"
                onPress={() =>
                  router.push({
                    pathname: '/(app)/trip/summary',
                    params: { tripId: data.trip!.tripId },
                  } as any)
                }
              />
            )}
          </Card>
        )}
        {profile && (
          <Card
            title={profile.fleetOwnerName || driverCopy('Fleet Operations')}
          >
            <Text className="text-sm font-work text-on-surface">
              {duty?.fullLabel}
            </Text>
            <Text className="text-sm font-work text-on-surface-variant">
              {profile.assignedVehicle?.plateNumber ||
                driverCopy('Vehicle details unavailable')}
            </Text>
            <Text className="text-sm font-work text-on-surface">
              {approved ? driverCopy('Driver Profile Approved') : m.kycHelp}
            </Text>
            {!approved && !trip && !single && (
              <Button
                title={m.kyc}
                variant="outline"
                onPress={() => router.push('/(app)/kyc')}
              />
            )}
            <Button
              title={driverCopy('Availability')}
              variant="outline"
              disabled={state.loading || Boolean(state.error)}
              onPress={() => setAvailability(true)}
            />
          </Card>
        )}
        {dutyNotice && (
          <Text
            accessibilityLiveRegion="polite"
            className="font-work-bold text-primary"
          >
            {driverCopy('Status saved on server')}
          </Text>
        )}
        {Boolean(dutyError) && (
          <Text
            accessibilityRole="alert"
            className="text-sm font-work text-error"
          >
            {driverError(dutyError)}
          </Text>
        )}
        <View className="gap-2">
          <Button
            title={m.queue}
            variant="outline"
            onPress={() => router.push('/(app)/(tabs)/shipments')}
          />
          <Button
            title={driverCopy('Trip History')}
            variant="outline"
            onPress={() => router.push('/(app)/history' as any)}
          />
          <Button
            title={
              data?.unread == null
                ? driverCopy('Alerts unavailable')
                : driverCopy('Alerts · {value0} unread', {
                    value0: data.unread,
                  })
            }
            variant="outline"
            onPress={() => router.push('/(app)/(tabs)/alerts')}
          />
        </View>
        <Modal
          visible={availability}
          transparent
          animationType="slide"
          onRequestClose={() => {
            if (!updating) setAvailability(false);
          }}
        >
          <View className="flex-1 justify-end bg-black/50">
            <ScrollView
              className="max-h-[90%] rounded-t-3xl bg-surface-lowest"
              contentContainerStyle={{
                padding: 20,
                paddingBottom: 40,
                gap: 16,
              }}
            >
              <Text
                accessibilityRole="header"
                className="text-xl font-space-bold text-on-surface"
              >
                {driverCopy('Availability')}
              </Text>
              <Text className="text-sm font-work text-on-surface-variant">
                {driverCopy('Current server status')} · {duty?.fullLabel}
              </Text>
              {trip && (
                <Text className="text-sm font-work text-on-surface-variant">
                  {driverCopy('Off duty is blocked while a trip is active.')}
                </Text>
              )}
              {!approved && (
                <Text className="text-sm font-work text-on-surface-variant">
                  {m.kycHelp}
                </Text>
              )}
              {!canChange && (
                <Text className="text-sm font-work text-error">
                  {suspended
                    ? driverCopy(
                        'Your profile is currently suspended by fleet operations. Availability changes are disabled.',
                      )
                    : driverCopy(
                        'Availability changes are unavailable until work is refreshed.',
                      )}
                </Text>
              )}
              {Boolean(dutyError) && (
                <Text
                  accessibilityRole="alert"
                  className="text-sm font-work text-error"
                >
                  {driverError(dutyError)}
                </Text>
              )}
              {(['active', 'break', 'off_duty'] as const).map((status) => (
                <Button
                  key={status}
                  title={driverCopy(
                    status === 'active'
                      ? 'Go on duty'
                      : status === 'break'
                        ? 'Take a break'
                        : 'Go off duty',
                  )}
                  variant="outline"
                  loading={updating}
                  disabled={
                    !canChange ||
                    profile?.dutyStatus === status ||
                    (status === 'off_duty' && Boolean(trip)) ||
                    (status === 'active' && !approved)
                  }
                  onPress={() => void changeDuty(status)}
                />
              ))}
              <Text className="text-xs font-work text-on-surface-variant">
                {driverCopy(
                  'Status changes are saved by the server; they do not confirm that Fleet has read a notification.',
                )}
              </Text>
              {dutyUncertain && (
                <Button
                  title={driverCopy('Refresh work')}
                  variant="outline"
                  loading={state.loading}
                  onPress={refresh}
                />
              )}
              <Button
                title={driverCopy('Close availability')}
                variant="outline"
                disabled={updating}
                onPress={() => setAvailability(false)}
              />
            </ScrollView>
          </View>
        </Modal>
      </View>
    </ScreenWrapper>
  );
}
