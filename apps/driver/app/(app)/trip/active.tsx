import {
  driverLabel,
  driverStatus,
  driverLocale,
  driverError,
  driverCopy,
} from '@/src/i18n/copy';
import { Text } from '@/src/i18n/NativeText';
import type { DriverMessages } from '@/src/i18n/messages';
import { useDriverMessages } from '@/src/i18n/useDriverMessages';
import React, { useState, useCallback, useRef } from 'react';
import { View, TouchableOpacity, Linking } from 'react-native';
import { useRouter, useFocusEffect, useLocalSearchParams } from 'expo-router';
import {
  ScreenWrapper,
  Header,
  Card,
  Badge,
  Button,
  LoadingIndicator,
  ErrorState,
} from '@/src/components';
import { TripIncidentHistory } from '@/src/components/trip/TripIncidentHistory';
import { tripRepository } from '@/src/repositories';
import {
  getPoolExecution,
  type PoolExecution,
} from '@/src/services/api/poolExecution';
import { refreshTripLocationWithPermission } from '@/src/services/refreshTripLocation';
import { TripStateMachine } from '@/src/services/tripStateMachine';
import { LocationService } from '@/src/services/locationService';
import { GpsStatus } from '@/src/components/trip/GpsStatus';
import { readServerGps } from '@/src/services/serverGps';
import type { GpsPhase } from '@/src/services/gpsPresentation';
import { navigationTarget } from '@/src/services/tripNavigation';
import { OpenStreetMap } from '@/src/components/trip/OpenStreetMap';
import { useAuthStore } from '@/src/stores/useAuthStore';
import type {
  Trip,
  TripStatus,
  TripEvent,
  LocationPoint,
} from '@/src/models/trip';
function getStatusBadge(status: TripStatus, awaitingBuyerConfirmation = false) {
  if (awaitingBuyerConfirmation) {
    return {
      label: driverCopy('DELIVERY RECEIPT PENDING'),
      variant: 'pending' as const,
    };
  }
  switch (status) {
    case 'in_transit':
      return { label: driverCopy('IN TRANSIT'), variant: 'assigned' as const };
    case 'assigned':
      return { label: driverCopy('ASSIGNED'), variant: 'chassis' as const };
    case 'at_pickup':
      return { label: driverCopy('AT PICKUP'), variant: 'pending' as const };
    case 'loading':
      return { label: driverCopy('LOADING'), variant: 'chassis' as const };
    case 'at_delivery':
      return { label: driverCopy('AT DELIVERY'), variant: 'pending' as const };
    case 'unloading':
      return { label: driverCopy('UNLOADING'), variant: 'chassis' as const };
    case 'delivered':
      return { label: driverCopy('DELIVERED'), variant: 'confirmed' as const };
    case 'disputed':
      return { label: driverCopy('DISPUTED'), variant: 'blocked' as const };
    case 'cancelled':
      return { label: driverCopy('CANCELLED'), variant: 'neutral' as const };
    default:
      return {
        label: driverStatus((status as string).toUpperCase()),
        variant: 'neutral' as const,
      };
  }
}

function getNextActionConfig(
  target: TripStatus,
  m: DriverMessages,
): {
  label: string;
  note: string;
  routePath?: string;
} {
  switch (target) {
    case 'at_pickup':
      return {
        label: m.pickupAction,
        note: m.assignedHelp,
        routePath: '/(app)/trip/pickup',
      };
    case 'loading':
      return {
        label: m.checklist,
        note: m.atPickupHelp,
        routePath: '/(app)/trip/checklist',
      };
    case 'in_transit':
      return {
        label: m.quantities,
        note: m.loadingHelp,
        routePath: '/(app)/trip/quantity',
      };
    case 'at_delivery':
      return {
        label: m.arriveDelivery,
        note: m.transitHelp,
      };
    case 'unloading':
      return {
        label: m.evidence,
        note: m.atDeliveryHelp,
        routePath: '/(app)/trip/evidence',
      };
    case 'delivered':
      return {
        label: m.handover,
        note: m.unloadingHelp,
        routePath: '/(app)/trip/delivery-otp',
      };
    case 'disputed':
      return {
        label: m.report,
        note: m.disputedHelp,
        routePath: '/(app)/incident/report',
      };
    case 'cancelled':
      return {
        label: m.cancel,
        note: m.cancelledHelp,
      };
    default:
      return {
        label: m.continueAction,
        note: m.next,
      };
  }
}

function Disclosure({
  title,
  open,
  toggle,
  children,
}: {
  title: string;
  open: boolean;
  toggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <View className="gap-3">
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={toggle}
        className="min-h-[48px] rounded-xl border border-outline-variant bg-surface-lowest px-4 justify-center"
      >
        <Text className="font-work-bold text-primary">
          {title} {open ? '−' : '+'}
        </Text>
      </TouchableOpacity>
      {open && children}
    </View>
  );
}
export default function ActiveTripScreen() {
  const params = useLocalSearchParams<{
    tripId?: string | string[];
    consignmentId?: string | string[];
  }>();
  const tripId = typeof params.tripId === 'string' ? params.tripId : undefined;
  const consignmentId =
    typeof params.consignmentId === 'string' ? params.consignmentId : undefined;
  const driverId = useAuthStore((s) => s.driver?.driverId);
  return (
    <DriverTripConsole
      key={`${driverId}:${tripId}:${consignmentId}`}
      tripId={tripId}
      consignmentId={consignmentId}
    />
  );
}
function DriverTripConsole({
  tripId,
  consignmentId,
}: {
  tripId?: string;
  consignmentId?: string;
}) {
  const { messages: m } = useDriverMessages(),
    router = useRouter();
  const driver = useAuthStore((s) => s.driver);
  const driverId = driver?.driverId;
  const [trip, setTrip] = useState<Trip | null>(null),
    [poolExecution, setPoolExecution] = useState<PoolExecution | null>(null),
    [poolError, setPoolError] = useState('');
  const [events, setEvents] = useState<TripEvent[]>([]),
    [historyError, setHistoryError] = useState(false),
    [isLoading, setIsLoading] = useState(true),
    [error, setError] = useState(''),
    [actionError, setActionError] = useState('');
  const [isTransitioning, setIsTransitioning] = useState(false),
    [isRefreshingGps, setIsRefreshingGps] = useState(false),
    [gpsFeedback, setGpsFeedback] = useState(''),
    [gpsState, setGpsState] = useState<GpsPhase>('unknown'),
    [permission, setPermission] = useState<boolean | null>(null);
  const [observedFix, setObservedFix] = useState<LocationPoint>();
  const [gpsErrorCode, setGpsErrorCode] = useState('');
  const [documentsOpen, setDocumentsOpen] = useState(false),
    [historyOpen, setHistoryOpen] = useState(false),
    [otherOpen, setOtherOpen] = useState(false);
  const scope = useRef(0),
    generation = useRef(0),
    focused = useRef(false),
    actionBusy = useRef(false),
    gpsBusy = useRef(false);
  const isApproved = driver?.kycStatus === 'approved',
    isOwner = Boolean(trip && trip.driverId === driver?.driverId);
  const suspended = ['blocked', 'suspended'].includes(driver?.dutyStatus || '');
  const load = useCallback(async () => {
    const run = ++generation.current,
      epoch = scope.current;
    const valid = () =>
      focused.current && scope.current === epoch && generation.current === run;
    setIsLoading(true);
    setError('');
    setActionError('');
    try {
      if (!driverId) throw new Error('Sign in to view your assigned work.');
      const result = tripId
        ? await tripRepository.getTripById(tripId)
        : await tripRepository.getActiveTrip();
      if (!result.success) throw new Error(result.error.message);
      if (!result.data) {
        if (valid()) {
          setTrip(null);
          setPoolExecution(null);
          setEvents([]);
        }
        return;
      }
      if (!valid()) return;
      const value = result.data;
      if (!value.tripId || (tripId && value.tripId !== tripId))
        throw new Error('Trip does not match the selected record.');
      if (
        consignmentId &&
        !value.consignments?.some((c) => c.id === consignmentId)
      )
        throw new Error('Selected consignment is not on this trip.');
      const [poolResult, permissionResult, eventsResult, gpsResult] =
        await Promise.allSettled([
          value.hasPooledRoute
            ? getPoolExecution(value.tripId)
            : Promise.resolve(null),
          LocationService.checkPermission(),
          tripRepository.getTripEvents(value.tripId),
          readServerGps(value.tripId, driverId),
        ]);
      if (!valid()) return;
      const serverFix =
        gpsResult.status === 'fulfilled' ? gpsResult.value : null;
      setTrip({ ...value, lastLocation: serverFix ?? undefined });
      setGpsFeedback(
        gpsResult.status === 'rejected'
          ? 'Fleet GPS readback is unavailable. Refresh to check the stored position; the trip remains available.'
          : '',
      );
      setGpsState(serverFix ? 'uploaded' : 'unknown');
      setObservedFix(undefined);
      setGpsErrorCode('');
      setPermission(
        permissionResult.status === 'fulfilled' ? permissionResult.value : null,
      );
      if (eventsResult.status === 'fulfilled' && eventsResult.value.success) {
        setEvents(eventsResult.value.data);
        setHistoryError(false);
      } else {
        setEvents([]);
        setHistoryError(true);
      }
      if (value.hasPooledRoute) {
        const execution =
          poolResult.status === 'fulfilled' ? poolResult.value : null;
        if (
          !execution ||
          !Number.isSafeInteger(value.routeVersion) ||
          execution.tripVersion !== value.routeVersion
        ) {
          setPoolExecution(null);
          setPoolError(
            'Current pooled route is unavailable or changed. Refresh the trip.',
          );
        } else {
          setPoolExecution(execution);
          setPoolError('');
        }
      } else {
        setPoolExecution(null);
        setPoolError('');
      }
    } catch (reason) {
      if (valid())
        setError(
          reason instanceof Error
            ? reason.message
            : 'Selected trip is unavailable.',
        );
    } finally {
      if (valid()) setIsLoading(false);
    }
  }, [tripId, consignmentId, driverId]);
  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      scope.current++;
      actionBusy.current = false;
      gpsBusy.current = false;
      setIsTransitioning(false);
      setIsRefreshingGps(false);
      void load();
      return () => {
        focused.current = false;
        scope.current++;
        generation.current++;
      };
    }, [load]),
  );
  const current = () => focused.current && !isLoading && !error;
  const canWork = () => current() && isApproved && isOwner && !suspended;
  const selected =
    trip?.consignments?.find((c) => c.id === consignmentId) ||
    (!consignmentId && trip?.consignments?.length === 1
      ? trip.consignments[0]
      : undefined);
  const selectedId = consignmentId || selected?.id;
  const params = (id = selectedId) => ({
    tripId: trip!.tripId,
    ...(id ? { consignmentId: id } : {}),
  });
  const go = (pathname: string, id = selectedId) => {
    if (current() && trip)
      router.push({ pathname: pathname as any, params: params(id) });
  };
  async function refreshGps() {
    if (
      !trip ||
      !canWork() ||
      gpsBusy.current ||
      ['delivered', 'cancelled'].includes(trip.status)
    )
      return;
    const epoch = scope.current,
      run = generation.current,
      id = trip.tripId;
    const valid = () =>
      focused.current && scope.current === epoch && generation.current === run;
    gpsBusy.current = true;
    setIsRefreshingGps(true);
    setGpsFeedback('');
    setGpsState('permission');
    setGpsErrorCode('');
    try {
      const outcome = await refreshTripLocationWithPermission(id, {
        onPhase: (phase) => {
          if (valid()) setGpsState(phase);
        },
        checkPermission: () => LocationService.checkPermission(),
        requestPermission: () => {
          if (!valid())
            throw new Error('Driver session changed. Reopen this trip.');
          return LocationService.requestForegroundPermission();
        },
        capture: async (target) => {
          if (!valid())
            throw new Error('Driver session changed. Reopen this trip.');
          const result = await LocationService.getCurrentPosition(target);
          if (valid() && result.success) {
            setObservedFix(result.data);
            setPermission(true);
          }
          return result;
        },
        record: (point) => {
          if (!valid())
            throw new Error('Driver session changed. Reopen this trip.');
          return tripRepository.recordLocation(point);
        },
      });
      if (!valid()) return;
      if (outcome.point) {
        setPermission(true);
        setGpsState(outcome.queued ? 'queued' : 'uploaded');
        setGpsFeedback(
          outcome.queued
            ? 'GPS update is stored locally. Connectivity or server acceptance is still pending.'
            : '',
        );
        setTrip((old) =>
          old?.tripId === id ? { ...old, lastLocation: outcome.point } : old,
        );
      } else if (outcome.error) {
        setGpsState('failed');
        setGpsErrorCode(outcome.error.code);
        setGpsFeedback(outcome.error.message);
        if (outcome.error.code === 'ERR_LOCATION_DENIED') setPermission(false);
      }
    } catch (reason) {
      if (valid()) {
        setGpsState('failed');
        setGpsFeedback(
          reason instanceof Error
            ? reason.message
            : 'GPS upload failed. Try again.',
        );
      }
    } finally {
      if (valid()) {
        gpsBusy.current = false;
        setIsRefreshingGps(false);
      }
    }
  }
  async function openPooledStop() {
    if (!trip || !canWork() || actionBusy.current) return;
    const epoch = scope.current,
      run = generation.current,
      id = trip.tripId;
    const valid = () =>
      focused.current && scope.current === epoch && generation.current === run;
    actionBusy.current = true;
    setIsTransitioning(true);
    setActionError('');
    let navigated = false;
    try {
      const [fresh, execution] = await Promise.all([
        tripRepository.getTripById(id),
        getPoolExecution(id),
      ]);
      if (!valid()) return;
      if (!fresh.success) throw new Error(fresh.error.message);
      if (fresh.data.tripId !== id || fresh.data.driverId !== driver?.driverId)
        throw new Error('Trip does not match the selected record.');
      if (
        !fresh.data.hasPooledRoute ||
        !execution ||
        !Number.isSafeInteger(fresh.data.routeVersion) ||
        execution.tripVersion !== fresh.data.routeVersion
      )
        throw new Error(
          'Current pooled route is unavailable or changed. Refresh the trip.',
        );
      setTrip(fresh.data);
      setPoolExecution(execution);
      setPoolError('');
      const stop = execution.nextStop,
        cargoId = stop?.dropConsignmentIds[0],
        cargo = execution.consignments.find((c) => c.id === cargoId);
      if (
        stop?.kind === 'DROP' &&
        !stop.completed &&
        stop.dropConsignmentIds.length === 1 &&
        cargo?.status === 'IN_TRANSIT'
      )
        router.push({
          pathname: '/(app)/trip/evidence',
          params: { tripId: id, consignmentId: cargoId!, poolMode: '1' },
        });
      else
        router.push({ pathname: '/(app)/trip/pooled', params: { tripId: id } });
      navigated = true;
    } catch (reason) {
      if (valid())
        setPoolError(
          reason instanceof Error
            ? reason.message
            : 'Current pooled route is unavailable or changed. Refresh the trip.',
        );
    } finally {
      if (valid() && !navigated) {
        actionBusy.current = false;
        setIsTransitioning(false);
      }
    }
  }
  async function transition(target: TripStatus, routePath?: string) {
    if (!trip || !canWork() || actionBusy.current) return;
    if (trip.hasPooledRoute && !['disputed', 'cancelled'].includes(target)) {
      await openPooledStop();
      return;
    }
    const epoch = scope.current,
      run = generation.current,
      id = trip.tripId;
    const valid = () =>
      focused.current && scope.current === epoch && generation.current === run;
    actionBusy.current = true;
    setIsTransitioning(true);
    setActionError('');
    let navigated = false;
    try {
      if (routePath) {
        go(routePath);
        navigated = true;
        return;
      }
      const result = await tripRepository.updateTripStatus(id, target, {
        ...(selectedId ? { consignmentId: selectedId } : {}),
        note: `Driver requested ${target}`,
      });
      if (!valid()) return;
      if (!result.success) throw new Error(result.error.message);
      if (
        result.data.trip.tripId !== id ||
        result.data.trip.driverId !== driver?.driverId
      )
        throw new Error('Trip does not match the selected record.');
      setTrip(result.data.trip);
      if (target === 'at_delivery') {
        router.push({ pathname: '/(app)/trip/evidence', params: params() });
        navigated = true;
      }
      const resultEvents = await tripRepository.getTripEvents(id);
      if (valid()) {
        if (resultEvents.success) {
          setEvents(resultEvents.data);
          setHistoryError(false);
        } else setHistoryError(true);
      }
    } catch (reason) {
      if (valid())
        setActionError(
          reason instanceof Error
            ? reason.message
            : 'Trip action failed. Refresh the trip before trying again.',
        );
    } finally {
      if (valid() && !navigated) {
        actionBusy.current = false;
        setIsTransitioning(false);
      }
    }
  }
  const header = (
    <Header
      title={driverCopy('Trip overview')}
      showBack
      onBack={() => router.back()}
    />
  );
  if (isLoading)
    return (
      <ScreenWrapper header={header}>
        <LoadingIndicator label={driverCopy('Loading the selected trip…')} />
      </ScreenWrapper>
    );
  if (error)
    return (
      <ScreenWrapper header={header}>
        <ErrorState
          title={driverCopy('Selected trip is unavailable.')}
          message={driverError(error)}
          retryTitle={m.retry}
          onRetry={load}
        />
        <Button
          title={m.queue}
          variant="outline"
          onPress={() => router.replace('/(app)/(tabs)/shipments')}
        />
      </ScreenWrapper>
    );
  if (!trip)
    return (
      <ScreenWrapper header={header}>
        <Card title={driverCopy('No Active Trip In Progress')}>
          <Button
            title={m.queue}
            onPress={() => router.replace('/(app)/(tabs)/shipments')}
          />
          <Button title={m.refresh} variant="outline" onPress={load} />
        </Card>
      </ScreenWrapper>
    );
  const statusBadge = getStatusBadge(
    trip.status,
    trip.awaitingBuyerConfirmation,
  );
  const pending =
    trip.localStatusPending ||
    (events[0] &&
      ['local', 'pending', 'syncing', 'failed', 'conflict'].includes(
        events[0].syncStatus,
      ));
  const receiptStatus = String(selected?.status || '').toUpperCase(),
    receiptComplete = receiptStatus === 'DELIVERED',
    handoverVerified =
      receiptComplete || Boolean(selected?.delivery_receipt_verified_at);
  const allowed = trip.awaitingBuyerConfirmation
      ? []
      : TripStateMachine.getAllowedTransitions(trip.status),
    forward = allowed.filter((s) => !['cancelled', 'disputed'].includes(s));
  const other = allowed.filter(
    (s) =>
      s === 'cancelled' || (trip.status === 'disputed' && s !== 'disputed'),
  );
  const terminal = ['delivered', 'cancelled'].includes(trip.status);
  let stop: ReturnType<typeof navigationTarget> | null = null;
  try {
    stop = navigationTarget(trip, poolExecution);
  } catch {
    /* Unknown current stops remain unknown. */
  }
  function primary() {
    if (!isOwner)
      return (
        <Text
          accessibilityRole="alert"
          className="text-sm font-work text-error"
        >
          {driverCopy(
            'This trip belongs to a different Driver. Work actions are unavailable.',
          )}
        </Text>
      );
    if (!isApproved)
      return (
        <View className="gap-2">
          <Text className="text-sm font-work text-on-surface-variant">
            {m.kycHelp}
          </Text>
          <Button title={m.kyc} onPress={() => router.push('/(app)/kyc')} />
        </View>
      );
    if (suspended)
      return (
        <Text className="text-sm font-work text-error">
          {driverCopy(
            'Your profile is currently suspended by fleet operations. Availability changes are disabled.',
          )}
        </Text>
      );
    if (terminal && !trip!.awaitingBuyerConfirmation)
      return (
        <View className="gap-2">
          <Text className="text-sm font-work text-on-surface-variant">
            {driverCopy('No further pickup or delivery steps are needed.')}
          </Text>
          {trip!.status === 'delivered' && (
            <Button
              title={driverCopy('Open delivery summary')}
              onPress={() => go('/(app)/trip/summary')}
            />
          )}
        </View>
      );
    if (trip!.hasPooledRoute)
      return (
        <View className="gap-2">
          {Boolean(poolError) && (
            <Text
              accessibilityRole="alert"
              className="text-sm font-work text-error"
            >
              {driverError(poolError)}
            </Text>
          )}
          <Button
            title={driverCopy(
              poolExecution?.nextStop?.kind === 'DROP'
                ? 'Prepare this delivery'
                : 'Continue pooled stop',
            )}
            loading={isTransitioning}
            disabled={isTransitioning}
            onPress={() => void openPooledStop()}
          />
        </View>
      );
    if ((trip!.consignments?.length || 0) > 1 && !selected)
      return (
        <View className="gap-2">
          <Text className="text-sm font-work text-on-surface-variant">
            {driverCopy('Choose this trip’s consignment from your work list.')}
          </Text>
          <Button
            title={m.queue}
            onPress={() => router.push('/(app)/(tabs)/shipments')}
          />
        </View>
      );
    if (trip!.awaitingBuyerConfirmation)
      return (
        <View className="gap-2">
          <Text className="font-work-bold text-on-surface">
            {driverCopy(
              receiptComplete
                ? 'Delivery complete'
                : handoverVerified
                  ? 'Handover verified'
                  : 'DELIVERY PIN REQUIRED',
            )}
          </Text>
          <Text className="text-sm font-work text-on-surface-variant">
            {!selected
              ? driverCopy('Refresh this delivery before verifying its PIN.')
              : receiptComplete
                ? driverCopy(
                    'Goods received. This delivery is complete; no additional Buyer confirmation is required.',
                  )
                : handoverVerified
                  ? driverCopy(
                      'This Buyer’s PIN was verified earlier, but final receipt needs reviewed reconciliation. Do not request another PIN or upload the saved proof again.',
                    )
                  : driverCopy(
                      'Delivery is saved on the server. Verify this Buyer’s delivery PIN to complete receipt. No additional Buyer confirmation is required.',
                    )}
          </Text>
          {selected &&
            (handoverVerified ||
              receiptStatus === 'DELIVERY_PENDING_CONFIRMATION') && (
              <Button
                title={driverCopy(
                  handoverVerified
                    ? 'Open delivery summary'
                    : 'Verify Buyer delivery PIN',
                )}
                disabled={isTransitioning}
                onPress={() =>
                  go(
                    handoverVerified
                      ? '/(app)/trip/summary'
                      : '/(app)/trip/delivery-otp',
                    selected.id,
                  )
                }
              />
            )}
        </View>
      );
    if (forward.length === 1) {
      const config = getNextActionConfig(forward[0]!, m);
      return (
        <View className="gap-2">
          <Text className="text-sm font-work text-on-surface-variant">
            {config.note}
          </Text>
          <Button
            title={config.label}
            disabled={isTransitioning}
            loading={isTransitioning}
            onPress={() => void transition(forward[0]!, config.routePath)}
          />
        </View>
      );
    }
    return (
      <Text className="text-sm font-work text-on-surface-variant">
        {m.disputedHelp}
      </Text>
    );
  }
  return (
    <ScreenWrapper
      scrollable
      header={header}
      contentContainerStyle={{
        width: '100%',
        maxWidth: 720,
        alignSelf: 'center',
      }}
    >
      <View className="gap-4 pb-4">
        <Card
          variant="primary"
          title={`${trip.origin.city || m.unknownAddress} → ${trip.destination.city || m.unknownAddress}`}
        >
          <View className="gap-3">
            <Badge label={statusBadge.label} variant={statusBadge.variant} />
            {stop && (
              <View className="rounded-xl border border-outline-variant bg-surface-lowest p-3 gap-1">
                <Text className="text-xs font-work-bold text-primary">
                  {driverCopy('Next stop')} ·{' '}
                  {stop.kind === 'PICKUP' ? m.pickup : m.delivery}
                </Text>
                <Text className="font-work-bold text-on-surface">
                  {stop.address.city || m.unknownAddress}
                </Text>
                <Text className="text-sm font-work text-on-surface-variant">
                  {stop.address.name ||
                    stop.address.addressLine ||
                    m.unknownAddress}
                </Text>
              </View>
            )}
            {selected && !trip.hasPooledRoute && (
              <Text className="text-sm font-work text-on-surface-variant">
                {m.reference}: {selected.publicRef || selected.id}
              </Text>
            )}
            <Text
              accessibilityRole="header"
              className="font-work-bold text-on-surface"
            >
              {driverCopy('Your next step')}
            </Text>
            {primary()}
            {Boolean(actionError) && (
              <Text
                accessibilityRole="alert"
                className="text-sm font-work text-error"
              >
                {driverError(actionError)}
              </Text>
            )}
            <View
              className={`rounded-xl p-3 ${pending ? 'bg-status-pending-bg' : 'bg-surface-lowest'}`}
            >
              <Text
                accessibilityLiveRegion="polite"
                className="text-sm font-work-bold text-on-surface"
              >
                {driverCopy(
                  pending
                    ? 'Saved on device · server confirmation pending'
                    : 'Trip stage from server',
                )}
              </Text>
              {pending && (
                <Text className="text-sm font-work text-on-surface-variant">
                  {driverCopy(
                    'Trip stage is saved locally. Refresh to check server confirmation before continuing.',
                  )}
                </Text>
              )}
            </View>
            <Button
              title={m.refresh}
              variant="outline"
              disabled={isTransitioning || isRefreshingGps}
              onPress={() => void load()}
            />
          </View>
        </Card>
        <Card title={driverCopy('Trip location')}>
          <View className="gap-3">
            <GpsStatus
              point={observedFix ?? trip.lastLocation}
              phase={gpsState}
              permission={permission}
            />
            <Text
              className="text-sm font-work text-on-surface-variant"
              accessibilityLiveRegion="polite"
            >
              {gpsFeedback ? driverError(gpsFeedback) : null}
            </Text>
            <Button
              title={driverCopy('Capture & share GPS')}
              loading={isRefreshingGps}
              disabled={
                !isApproved ||
                !isOwner ||
                suspended ||
                terminal ||
                isTransitioning ||
                isRefreshingGps
              }
              onPress={() => void refreshGps()}
            />
            {(permission === false ||
              gpsErrorCode === 'ERR_LOCATION_UNAVAILABLE') && (
              <Button
                title={driverCopy('Open device settings')}
                variant="outline"
                onPress={() =>
                  void Linking.openSettings().catch(() =>
                    setGpsFeedback(
                      driverCopy(
                        'Device settings could not be opened. Open location settings manually.',
                      ),
                    ),
                  )
                }
              />
            )}
            {(gpsState === 'queued' || gpsState === 'failed') && (
              <Button
                title={driverCopy('Review GPS in Sync Queue')}
                variant="outline"
                onPress={() => router.push('/(app)/sync')}
              />
            )}
            <OpenStreetMap
              roadGeometry={trip.roadGeometry}
              origin={trip.origin}
              destination={trip.destination}
              currentLocation={observedFix ?? trip.lastLocation}
              vehicleId={trip.vehicleId}
              height={220}
            />
            <Button
              title={driverCopy('Navigate to current stop')}
              variant="outline"
              disabled={
                terminal || !isOwner || isRefreshingGps || isTransitioning
              }
              onPress={() => go('/(app)/trip/navigation', undefined)}
            />
          </View>
        </Card>
        <Disclosure
          title={driverCopy('Documents & trip details')}
          open={documentsOpen}
          toggle={() => setDocumentsOpen((v) => !v)}
        >
          <Card>
            <View className="gap-3">
              <Text
                selectable
                className="text-sm font-work text-on-surface-variant"
              >
                {m.tripReference}: {trip.tripId}
              </Text>
              <Text className="text-sm font-work text-on-surface-variant">
                {driverCopy('Route version')}:{' '}
                {trip.routeVersion ?? driverCopy('Unknown')}
              </Text>
              <Button
                title={driverCopy('Trip documents')}
                variant="outline"
                onPress={() => go('/(app)/trip/documents')}
              />
              <Button
                title={driverCopy('E-Way Bill Availability')}
                variant="outline"
                onPress={() => go('/(app)/trip/eway-bill')}
              />
            </View>
          </Card>
        </Disclosure>
        {other.length > 0 && (
          <Disclosure
            title={driverCopy('Other available steps')}
            open={otherOpen}
            toggle={() => setOtherOpen((v) => !v)}
          >
            <View className="gap-2">
              {other.map((target) => {
                const config = getNextActionConfig(target, m);
                return (
                  <Button
                    key={target}
                    title={config.label}
                    variant="outline"
                    disabled={
                      !isApproved || !isOwner || suspended || isTransitioning
                    }
                    onPress={() => void transition(target, config.routePath)}
                  />
                );
              })}
            </View>
          </Disclosure>
        )}
        <View
          className="gap-2"
          accessibilityLabel={driverCopy('Trip support actions')}
        >
          <Button
            title={driverCopy('Report Incident / Dispute')}
            variant="outline"
            onPress={() => go('/(app)/incident/report')}
          />
          <Button
            title={driverCopy('Emergency SOS Escalation')}
            variant="sos"
            onPress={() => go('/(app)/sos')}
          />
        </View>
        <Disclosure
          title={driverCopy('Trip history & incidents')}
          open={historyOpen}
          toggle={() => setHistoryOpen((v) => !v)}
        >
          <View className="gap-3">
            <TripIncidentHistory tripId={trip.tripId} />
            <Card>
              {historyError ? (
                <Text className="text-sm font-work text-on-surface-variant">
                  {driverCopy(
                    'Trip history is unavailable. Refresh to try again.',
                  )}
                </Text>
              ) : events.length === 0 ? (
                <Text className="text-sm font-work text-on-surface-variant">
                  {driverCopy('No local events recorded yet for this trip.')}
                </Text>
              ) : (
                events.map((event) => (
                  <View
                    key={event.id}
                    className="gap-1 border-b border-outline-variant py-3"
                  >
                    <Text className="text-sm font-work-bold text-on-surface">
                      {driverStatus(event.fromStatus.toUpperCase())} →{' '}
                      {driverStatus(event.toStatus.toUpperCase())}
                    </Text>
                    <Text className="text-sm font-work text-on-surface-variant">
                      {driverLabel(event.syncStatus.toUpperCase())} ·{' '}
                      {Number.isFinite(Date.parse(event.createdAt))
                        ? new Date(event.createdAt).toLocaleString(
                            driverLocale(),
                          )
                        : driverCopy('Unknown')}
                    </Text>
                    {Boolean(event.details?.note) && (
                      <Text className="text-sm font-work text-on-surface-variant">
                        {event.details?.note}
                      </Text>
                    )}
                  </View>
                ))
              )}
            </Card>
          </View>
        </Disclosure>
      </View>
    </ScreenWrapper>
  );
}
