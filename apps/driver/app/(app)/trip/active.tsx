import {
  driverLabel,
  driverStatus,
  driverLocale,
  driverError,
  driverCopy,
  useAppLanguage,
} from '@/src/i18n/copy';
import { Text } from '@/src/i18n/NativeText';

import { APP_CONFIG } from '@/src/constants/config';
import type { DriverMessages } from '@/src/i18n/messages';
import { TripGuidance } from '@/src/components/trip/TripGuidance';
import { useDriverMessages } from '@/src/i18n/useDriverMessages';
import React, { useState, useCallback } from 'react';
import { View, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { useRouter, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Truck, MapPin, Clock, CheckCircle2 } from 'lucide-react-native';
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
import { OpenStreetMap } from '@/src/components/trip/OpenStreetMap';
import { useAuthStore } from '@/src/stores/useAuthStore';
import type { Trip, TripStatus, TripEvent } from '@/src/models/trip';

const LIFECYCLE_STEPS: { status: TripStatus; label: string }[] = [
  { status: 'assigned', label: 'ASSIGNED' },
  { status: 'at_pickup', label: 'PICKUP' },
  { status: 'loading', label: 'LOADING' },
  { status: 'in_transit', label: 'IN TRANSIT' },
  { status: 'at_delivery', label: 'DELIVERY' },
  { status: 'unloading', label: 'UNLOADING' },
  { status: 'delivered', label: 'DELIVERED' },
];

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

export default function ActiveTripScreen() {
  useAppLanguage();

  const { messages: m } = useDriverMessages();
  const router = useRouter();
  const { tripId, consignmentId } = useLocalSearchParams<{
    tripId?: string;
    consignmentId?: string;
  }>();
  const driver = useAuthStore((s) => s.driver);

  const [trip, setTrip] = useState<Trip | null>(null);
  const [poolExecution, setPoolExecution] = useState<PoolExecution | null>(
    null,
  );
  const [poolError, setPoolError] = useState('');
  const [events, setEvents] = useState<TripEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [isRefreshingGps, setIsRefreshingGps] = useState(false);
  const [gpsFeedback, setGpsFeedback] = useState<string | null>(null);
  const [hasLocationPermission, setHasLocationPermission] = useState<
    boolean | null
  >(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isApproved = driver?.kycStatus === 'approved';
  const isOwner = trip ? trip.driverId === driver?.driverId : true;

  const loadTripData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    setGpsFeedback(null);

    const tripRes = tripId
      ? await tripRepository.getTripById(tripId)
      : await tripRepository.getActiveTrip();
    if (!tripRes.success) {
      setErrorMessage(tripRes.error.message);
      setIsLoading(false);
      return;
    }

    if (!tripRes.data) {
      setTrip(null);
      setIsLoading(false);
      return;
    }

    if (
      consignmentId &&
      !tripRes.data.consignments?.some((c) => c.id === consignmentId)
    ) {
      setErrorMessage('Selected consignment is not on this trip.');
      setIsLoading(false);
      return;
    }
    let activeTrip = tripRes.data;

    // Auto-reconcile pre-load checklist completion:
    // If trip is currently 'at_pickup', check if the checklist was already completed
    if (activeTrip.status === 'at_pickup') {
      try {
        const chkRes = await tripRepository.getTripChecklist(activeTrip.tripId);
        if (chkRes.success && chkRes.data?.status === 'completed') {
          const transRes = await tripRepository.updateTripStatus(
            activeTrip.tripId,
            'loading',
            {
              note: 'Pre-load inspection verified and locked',
            },
          );
          if (transRes.success) {
            activeTrip = transRes.data.trip;
          }
        }
      } catch {
        // Non-blocking auto-reconciliation
      }
    }

    setPoolExecution(null);
    setPoolError('');
    if (activeTrip.hasPooledRoute) {
      try {
        const execution = await getPoolExecution(activeTrip.tripId);
        if (!execution)
          throw new Error(
            'Pooled route unavailable. Refresh before recording delivery.',
          );
        setPoolExecution(execution);
      } catch (error) {
        setPoolError(
          error instanceof Error
            ? error.message
            : 'Could not load pooled stops',
        );
      }
    }
    setTrip(activeTrip);

    // Check location permission
    const permGranted = await LocationService.checkPermission();
    setHasLocationPermission(permGranted);

    // Load local event audit history
    const eventsRes = await tripRepository.getTripEvents(tripRes.data.tripId);
    if (eventsRes.success) {
      setEvents(eventsRes.data);
    }

    setIsLoading(false);
  }, [tripId, consignmentId]);

  const handleRequestPermission = async () => {
    const res = await LocationService.requestForegroundPermission();
    if (res.success && res.data) {
      setHasLocationPermission(true);
      if (trip) {
        await handleRefreshLocation();
      }
    } else {
      setHasLocationPermission(false);
      Alert.alert(
        driverCopy('Location Required'),
        driverCopy(
          'Device location permission was denied. The app cannot capture live GPS updates without permission.',
        ),
      );
    }
  };

  const handleRefreshLocation = async () => {
    if (!trip || isRefreshingGps || trip.driverId !== driver?.driverId) return;
    setIsRefreshingGps(true);

    const tripId = trip.tripId;
    try {
      const outcome = await refreshTripLocationWithPermission(tripId, {
        checkPermission: () => LocationService.checkPermission(),
        requestPermission: () => LocationService.requestForegroundPermission(),
        capture: (id) => LocationService.getCurrentPosition(id),
        record: (point) => tripRepository.recordLocation(point),
      });
      if (outcome.point) {
        setHasLocationPermission(true);
        setGpsFeedback(
          outcome.queued
            ? 'GPS saved offline. Fleet cannot use this fix until it uploads.'
            : `GPS uploaded to Fleet. Accuracy: ±${outcome.point.accuracyMeters} m.`,
        );
        setTrip((prev) =>
          prev?.tripId === tripId
            ? { ...prev, lastLocation: outcome.point }
            : prev,
        );
        if (outcome.queued)
          Alert.alert(driverCopy('Location Saved Offline'), outcome.message);
      } else if (outcome.error) {
        setGpsFeedback(outcome.error.message);
        if (outcome.error.code === 'ERR_LOCATION_DENIED')
          setHasLocationPermission(false);
        Alert.alert(outcome.title, driverError(outcome.error));
      }
    } catch (error) {
      setGpsFeedback(
        error instanceof Error
          ? error.message
          : 'GPS upload failed. Try again.',
      );
      Alert.alert(
        driverCopy('GPS Upload Failed'),
        error instanceof Error
          ? error.message
          : 'Could not save this location. Please retry.',
      );
    } finally {
      setIsRefreshingGps(false);
    }
  };

  const handleLaunchExternalNav = async () => {
    if (!trip) return;
    router.push({
      pathname: '/(app)/trip/navigation',
      params: { tripId: trip.tripId },
    });
  };

  useFocusEffect(
    useCallback(() => {
      loadTripData();
    }, [loadTripData]),
  );

  const openPooledStop = async () => {
    if (!trip || isTransitioning || !isApproved || !isOwner) return;
    setIsTransitioning(true);
    try {
      // Refresh at the click: another device may have completed this stop.
      const execution = await getPoolExecution(trip.tripId);
      if (!execution)
        throw new Error(
          'Pooled route unavailable. Refresh before recording delivery.',
        );
      setPoolExecution(execution);
      setPoolError('');
      const stop = execution.nextStop;
      const cargoId = stop?.dropConsignmentIds[0];
      const cargo = execution.consignments.find((c) => c.id === cargoId);
      if (
        stop?.kind === 'DROP' &&
        stop.dropConsignmentIds.length === 1 &&
        cargo?.status === 'IN_TRANSIT'
      ) {
        router.push({
          pathname: '/(app)/trip/evidence',
          params: {
            tripId: trip.tripId,
            consignmentId: cargoId!,
            poolMode: '1',
          },
        });
      } else {
        router.push({
          pathname: '/(app)/trip/pooled',
          params: { tripId: trip.tripId },
        });
      }
    } catch (error) {
      setPoolError(
        error instanceof Error ? error.message : 'Could not load pooled stops',
      );
    } finally {
      setIsTransitioning(false);
    }
  };
  const handleTransition = async (
    targetStatus: TripStatus,
    routePath?: string,
  ) => {
    if (!trip) return;
    if (
      trip.hasPooledRoute &&
      !['disputed', 'cancelled'].includes(targetStatus)
    ) {
      await openPooledStop();
      return;
    }

    if (routePath) {
      router.push({
        pathname: routePath as any,
        params: {
          tripId: trip.tripId,
          ...(consignmentId ? { consignmentId } : {}),
        },
      });
      return;
    }

    setIsTransitioning(true);
    const result = await tripRepository.updateTripStatus(
      trip.tripId,
      targetStatus,
      {
        note: `Controlled transition to ${targetStatus}`,
      },
    );

    setIsTransitioning(false);

    if (!result.success) {
      Alert.alert(driverCopy('Transition Rejected'), driverError(result.error));
      return;
    }

    setTrip(result.data.trip);
    // Reload local event history
    const eventsRes = await tripRepository.getTripEvents(trip.tripId);
    if (eventsRes.success) {
      setEvents(eventsRes.data);
    }

    // When arriving at destination, forward driver directly to delivery evidence & inspection
    if (targetStatus === 'at_delivery') {
      router.push({
        pathname: '/(app)/trip/evidence',
        params: {
          tripId: trip.tripId,
          ...(consignmentId ? { consignmentId } : {}),
        },
      });
    }
  };

  if (isLoading) {
    return (
      <ScreenWrapper>
        <Header
          title={driverCopy('Active Trip Console')}
          showBack
          onBack={() => router.back()}
        />
        <View className="flex-1 justify-center items-center p-6">
          <LoadingIndicator
            label={driverCopy('Resolving active corridor trip...')}
          />
        </View>
      </ScreenWrapper>
    );
  }

  if (errorMessage) {
    return (
      <ScreenWrapper>
        <Header
          title={driverCopy('Active Trip Console')}
          showBack
          onBack={() => router.back()}
        />
        <View className="flex-1 p-4 justify-center">
          <ErrorState
            message={driverError(errorMessage)}
            onRetry={loadTripData}
          />
        </View>
      </ScreenWrapper>
    );
  }

  if (!trip) {
    return (
      <ScreenWrapper>
        <Header
          title={driverCopy('Active Trip Console')}
          showBack
          onBack={() => router.back()}
        />
        <View className="flex-1 p-6 justify-center items-center">
          <View className="w-16 h-16 rounded-full bg-surface-subtle items-center justify-center mb-4 border border-outline">
            <Truck size={32} color="#4B6355" />
          </View>
          <Text className="text-base font-space-bold text-on-surface text-center mb-1">
            {driverCopy('No Active Trip In Progress')}
          </Text>
          <Text className="text-xs font-work text-on-surface-variant text-center max-w-xs mb-6">
            {driverCopy(
              'You do not currently have an assigned trip in active transit. Check your assigned shipments to inspect upcoming dispatch manifests.',
            )}
          </Text>
          <Button
            title={driverCopy('VIEW ASSIGNED SHIPMENTS →')}
            variant="primary"
            size="md"
            onPress={() => router.replace('/(app)/(tabs)/shipments')}
          />
        </View>
      </ScreenWrapper>
    );
  }

  const receiptCargo =
    trip.consignments?.find((c) => c.id === consignmentId) ||
    (!consignmentId && trip.consignments?.length === 1
      ? trip.consignments[0]
      : undefined);
  const receiptStatus = String(receiptCargo?.status || '').toUpperCase();
  const receiptComplete = receiptStatus === 'DELIVERED';
  const handoverVerified =
    receiptComplete || !!receiptCargo?.delivery_receipt_verified_at;
  const currentStatusBadge = getStatusBadge(
    trip.status,
    trip.awaitingBuyerConfirmation,
  );
  const allowedTransitions = trip.awaitingBuyerConfirmation
    ? []
    : TripStateMachine.getAllowedTransitions(trip.status);
  const currentStepIdx = LIFECYCLE_STEPS.findIndex(
    (s) => s.status === trip.status,
  );
  const latestEvent = events[0];
  const freshness = LocationService.calculateFreshness(trip.lastLocation);

  return (
    <ScreenWrapper
      scrollable={false}
      header={
        <Header
          title={driverCopy('Trip Console')}
          subtitle={trip.tripId}
          showBack
          onBack={() => router.back()}
          rightAction={
            <TouchableOpacity
              onPress={loadTripData}
              activeOpacity={0.8}
              className="min-h-[40px] justify-center px-3 py-1.5 bg-surface-low border border-outline-variant rounded-xl"
            >
              <Text className="text-[10px] font-mono-bold text-primary">
                {m.refresh}
              </Text>
            </TouchableOpacity>
          }
        />
      }
    >
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        {trip.hasPooledRoute && (
          <Button
            title={driverCopy('CURRENT POOLED STOPS')}
            variant="outline"
            onPress={() =>
              router.push({
                pathname: '/(app)/trip/pooled',
                params: { tripId: trip.tripId },
              })
            }
          />
        )}
        <Button
          title={driverCopy('TRIP DOCUMENT PACKET')}
          variant="outline"
          onPress={() =>
            router.push({
              pathname: '/(app)/trip/documents',
              params: { tripId: trip.tripId },
            })
          }
        />

        {!trip.awaitingBuyerConfirmation && <TripGuidance trip={trip} />}
        {trip.status === 'in_transit' && isOwner && (
          <Card
            level={2}
            title={driverCopy('Share trip location with Fleet')}
            className="mb-3"
          >
            <Text className="text-sm mb-3">
              {gpsFeedback ||
                (hasLocationPermission === false
                  ? driverCopy(
                      '{value0} Driver needs its own location permission. Google Maps location is not shared with Fleet automatically.',
                      { value0: APP_CONFIG.BRAND_NAME },
                    )
                  : trip.lastLocation
                    ? driverCopy(
                        'Last trip position: {value0}. Upload again after moving.',
                        { value0: driverLabel(freshness.label) },
                      )
                    : driverCopy(
                        'No trip position has been uploaded yet. Upload your current location so Fleet can check on-route pickups.',
                      ))}
            </Text>
            <Button
              title={
                hasLocationPermission === false
                  ? driverCopy('ENABLE LOCATION & UPLOAD GPS')
                  : driverCopy('UPLOAD CURRENT GPS TO FLEET')
              }
              loading={isRefreshingGps}
              disabled={isRefreshingGps || !isApproved}
              onPress={handleRefreshLocation}
            />
          </Card>
        )}

        {/* 1. Corridor Header Card */}
        <Card level={2} className="mb-3">
          <View className="flex-row items-center justify-between pb-3 border-b border-outline">
            <View className="flex-1 pr-2">
              <Text className="text-[10px] font-mono text-on-surface-variant tracking-wider uppercase">
                {driverCopy('ACTIVE CORRIDOR CONSIGNMENT')}
              </Text>
              <Text className="text-base font-space-bold text-on-surface mt-0.5">
                {trip.origin.city} → {trip.destination.city}
              </Text>
            </View>
            <Badge
              label={driverLabel(currentStatusBadge.label)}
              variant={currentStatusBadge.variant}
            />
          </View>

          <View className="flex-row items-center justify-between pt-3">
            <View className="flex-row items-center">
              <Truck size={14} color="#4B6355" />
              <Text className="text-xs font-mono text-on-surface ml-1.5">
                {trip.vehicleId}
              </Text>
            </View>
            <Text className="text-xs font-mono text-on-surface-variant">
              {driverCopy('Stop {value0} of {value1}', {
                value0: trip.currentStopIndex,
                value1: trip.totalStops,
              })}
            </Text>
          </View>
        </Card>

        {/* 2. Lifecycle Stepper */}
        <Card level={1} className="mb-3">
          <Text className="text-[10px] font-mono text-on-surface-variant uppercase tracking-wider mb-3">
            {driverCopy('CONTROLLED TRIP LIFECYCLE')}
          </Text>
          <View className="flex-row items-center justify-between">
            {LIFECYCLE_STEPS.map((step, idx) => {
              const isPast = currentStepIdx > idx;
              const isCurrent = currentStepIdx === idx;

              return (
                <View key={step.status} className="items-center flex-1">
                  <View
                    className={`w-6 h-6 rounded-full items-center justify-center border ${
                      isCurrent
                        ? 'bg-primary border-primary'
                        : isPast
                          ? 'bg-status-confirmed-bg border-status-confirmed'
                          : 'bg-surface-subtle border-outline'
                    }`}
                  >
                    {isPast ? (
                      <CheckCircle2 size={12} color="#15803D" />
                    ) : (
                      <Text
                        className={`text-[9px] font-mono-bold ${
                          isCurrent ? 'text-white' : 'text-on-surface-variant'
                        }`}
                      >
                        {idx + 1}
                      </Text>
                    )}
                  </View>
                  <Text
                    numberOfLines={1}
                    className={`text-[8px] font-mono mt-1 ${
                      isCurrent
                        ? 'text-primary font-bold'
                        : isPast
                          ? 'text-status-confirmed'
                          : 'text-on-surface-variant'
                    }`}
                  >
                    {driverStatus(step.label)}
                  </Text>
                </View>
              );
            })}
          </View>
        </Card>

        {/* 3. OpenStreetMap Corridor Map & Live Telematics */}
        <Card level={2} className="mb-3">
          <View className="flex-row items-center justify-between mb-2.5">
            <View className="flex-1 pr-2">
              <Text className="text-[10px] font-mono text-on-surface-variant uppercase tracking-wider">
                {driverCopy('CORRIDOR MAP & HIGHWAY GPS')}
              </Text>
              <Text className="text-xs font-space-bold text-on-surface mt-0.5">
                {trip.origin.city} → {trip.destination.city}
              </Text>
            </View>
            <Badge
              label={driverLabel(freshness.label)}
              variant={
                freshness.category === 'FRESH'
                  ? 'confirmed'
                  : freshness.category === 'RECENT'
                    ? 'pending'
                    : freshness.category === 'STALE'
                      ? 'blocked'
                      : 'neutral'
              }
              size="sm"
            />
          </View>

          {/* Interactive OpenStreetMap */}
          <OpenStreetMap
            roadGeometry={trip.roadGeometry}
            origin={trip.origin}
            destination={trip.destination}
            currentLocation={trip.lastLocation}
            vehicleId={trip.vehicleId}
            height={240}
            onRefreshLocation={handleRefreshLocation}
            isRefreshing={isRefreshingGps}
          />

          {/* Telematics Readout */}
          <View className="flex-row items-center justify-between pt-2.5 mt-2 border-t border-outline">
            <View className="flex-row items-center">
              <MapPin size={12} color="#4B6355" />
              <Text className="text-[11px] font-mono text-on-surface-variant ml-1">
                {trip.lastLocation
                  ? driverCopy('{value0}, {value1}', {
                      value0: trip.lastLocation.latitude.toFixed(4),
                      value1: trip.lastLocation.longitude.toFixed(4),
                    })
                  : driverCopy('Coordinates pending GPS fix')}
              </Text>
            </View>
            <Text className="text-[10px] font-mono text-on-surface-variant">
              {trip.lastLocation?.accuracyMeters
                ? driverCopy('±{value0}m accuracy', {
                    value0: trip.lastLocation.accuracyMeters,
                  })
                : driverCopy('Hardware Standby')}
            </Text>
          </View>

          {/* Permission Alert if Denied */}
          {hasLocationPermission === false && (
            <View className="mt-2.5 p-2.5 bg-status-pending-bg rounded border border-status-pending">
              <Text className="text-[11px] font-space-bold text-primary">
                {driverCopy('⚠️ LOCATION PERMISSION NOT GRANTED')}
              </Text>
              <Text className="text-[11px] font-work text-on-surface-variant mt-0.5">
                {driverCopy(
                  'Grant device location to record genuine highway telematics. The app never fabricates simulated locations.',
                )}
              </Text>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleRequestPermission}
                className="mt-2 bg-primary py-1.5 px-3 rounded items-center"
              >
                <Text className="text-[10px] font-mono-bold text-white uppercase">
                  {driverCopy('GRANT LOCATION PERMISSION')}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* 1-Tap Google Maps Launch & Handoff Sheet */}
          <View className="flex-row gap-2 mt-3">
            <View className="flex-1">
              <Button
                variant="primary"
                size="md"
                title={driverCopy('NAVIGATE (MAPS) ↗')}
                onPress={handleLaunchExternalNav}
              />
            </View>
            <View className="flex-1">
              <Button
                variant="outline"
                size="md"
                title={driverCopy('HANDOFF SHEET →')}
                onPress={handleLaunchExternalNav}
              />
            </View>
          </View>
        </Card>

        {/* 4. Server Confirmation / Pending Sync Status */}
        <View className="mb-3">
          {trip.localStatusPending || latestEvent?.syncStatus === 'local' ? (
            <View className="bg-status-pending-bg p-3 rounded-lg border border-status-pending">
              <View className="flex-row items-center">
                <Clock size={14} color="#B45309" />
                <Text className="text-xs font-space-bold text-primary ml-1.5">
                  {driverCopy('LOCALLY RECORDED (PENDING SERVER CONFIRMATION)')}
                </Text>
              </View>
              <Text className="text-xs font-work text-on-surface-variant mt-1 leading-relaxed">
                {trip.localStatusPending
                  ? driverCopy(
                      'The {value0} step is saved on this device. The server still holds the last confirmed trip stage.',
                      { value0: driverStatus(trip.status.toUpperCase()) },
                    )
                  : driverCopy(
                      'State transition to {value0} is persisted locally.',
                      {
                        value0: driverStatus(
                          latestEvent?.toStatus.toUpperCase(),
                        ),
                      },
                    )}
              </Text>
            </View>
          ) : (
            <View className="bg-status-confirmed-bg p-3 rounded-lg border border-status-confirmed">
              <View className="flex-row items-center">
                <CheckCircle2 size={14} color="#15803D" />
                <Text className="text-xs font-space-bold text-status-confirmed ml-1.5">
                  {driverCopy('SERVER CONFIRMED WORKFLOW')}
                </Text>
              </View>
              <Text className="text-xs font-work text-on-surface-variant mt-1">
                {driverCopy(
                  'Trip is synchronized with backend freight manifest dispatch.',
                )}
              </Text>
            </View>
          )}
        </View>

        {/* 4. Guards & Controlled Transitions Action Bar */}
        <Card
          level={2}
          subtitle={driverCopy('STATE MACHINE CONTROLS')}
          title={driverCopy('Permitted Operations')}
          className="mb-3"
        >
          {!isApproved ? (
            <View className="bg-status-pending-bg p-3 rounded border border-status-pending mb-2">
              <Text className="text-xs font-space-bold text-primary">
                {driverCopy('⚠️ STATUTORY KYC GATE ACTIVE')}
              </Text>
              <Text className="text-xs font-work text-on-surface-variant mt-1 leading-relaxed">
                {driverCopy(
                  'Driver identity verification is pending. Highway dispatch operations cannot be transitioned until statutory KYC documents are approved.',
                )}
              </Text>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => router.push('/(app)/kyc')}
                className="mt-2.5 bg-primary py-2 px-3 rounded items-center"
              >
                <Text className="text-xs font-mono-bold text-white tracking-wider uppercase">
                  {driverCopy('COMPLETE KYC VERIFICATION →')}
                </Text>
              </TouchableOpacity>
            </View>
          ) : !isOwner ? (
            <View className="bg-status-blocked-bg p-3 rounded border border-status-blocked mb-2">
              <Text className="text-xs font-space-bold text-status-blocked">
                {driverCopy('⛔ ASSIGNMENT OWNERSHIP RESTRICTION')}
              </Text>
              <Text className="text-xs font-work text-on-surface-variant mt-1">
                {driverCopy('This trip is assigned to driver ID')}{' '}
                <Text className="font-mono-bold">{trip.driverId}</Text>
                {driverCopy(
                  '. Only the designated driver may execute lifecycle transitions.',
                )}
              </Text>
            </View>
          ) : trip.hasPooledRoute ? (
            <View className="gap-3">
              <Text className="text-sm font-work">
                {poolExecution?.nextStop
                  ? driverCopy('Current {value0} · {value1}', {
                      value0:
                        poolExecution.nextStop.kind === 'DROP'
                          ? driverCopy('delivery')
                          : driverCopy('pickup'),
                      value1:
                        poolExecution.nextStop.address.city ||
                        driverCopy('Booked stop'),
                    })
                  : driverCopy(
                      'Review individual deliveries and receiver handovers.',
                    )}
              </Text>
              {poolError ? (
                <Text accessibilityRole="alert">{poolError}</Text>
              ) : null}
              <Button
                title={
                  poolExecution?.nextStop?.kind === 'DROP'
                    ? driverCopy('RECORD CURRENT DELIVERY & PROOF')
                    : driverCopy('CONTINUE CURRENT POOLED STOP')
                }
                onPress={() => void openPooledStop()}
                disabled={isTransitioning}
                loading={isTransitioning}
              />
              <Text>
                {driverCopy(
                  'Only the selected stop’s cargo is unloaded. Other orders stay onboard until their stops.',
                )}
              </Text>
              <Button
                title={m.report}
                variant="outline"
                onPress={() =>
                  router.push({
                    pathname: '/(app)/incident/report',
                    params: { tripId: trip.tripId },
                  })
                }
              />
            </View>
          ) : trip.awaitingBuyerConfirmation ? (
            <View className="gap-3">
              <Text className="text-sm font-space-bold text-primary">
                {driverCopy(
                  receiptComplete
                    ? 'Delivery complete'
                    : handoverVerified
                      ? 'Handover verified'
                      : 'DELIVERY PIN REQUIRED',
                )}
              </Text>
              <Text className="text-sm font-work text-on-surface-variant">
                {!receiptCargo
                  ? driverCopy(
                      'Refresh this delivery before verifying its PIN.',
                    )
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
              {receiptCargo &&
                (handoverVerified ||
                  receiptStatus === 'DELIVERY_PENDING_CONFIRMATION') && (
                  <>
                    <Text className="text-xs font-mono">{receiptCargo.id}</Text>
                    <Button
                      title={driverCopy(
                        handoverVerified
                          ? 'VIEW DELIVERY SUMMARY'
                          : 'VERIFY BUYER DELIVERY PIN',
                      )}
                      disabled={isTransitioning}
                      onPress={() =>
                        router.push({
                          pathname: handoverVerified
                            ? '/(app)/trip/summary'
                            : '/(app)/trip/delivery-otp',
                          params: {
                            tripId: trip.tripId,
                            consignmentId: receiptCargo.id,
                          },
                        })
                      }
                    />
                  </>
                )}
              <Button
                title={m.refresh}
                variant="outline"
                onPress={() => void loadTripData()}
                disabled={isTransitioning}
              />
            </View>
          ) : allowedTransitions.length === 0 ? (
            <View className="p-3 bg-surface-subtle rounded border border-outline">
              <Text className="text-xs font-space-bold text-on-surface text-center">
                {driverCopy('✓ TRIP REACHED TERMINAL STATE ({value0})', {
                  value0: driverStatus(trip.status.toUpperCase()),
                })}
              </Text>
              <Text className="text-[11px] font-work text-on-surface-variant text-center mt-1 mb-3">
                {driverCopy(
                  'No further forward transitions are permitted. Consignment has been archived.',
                )}
              </Text>
              {trip.status === 'delivered' && (
                <View className="flex-col gap-2">
                  <Button
                    title={driverCopy('VIEW DELIVERY SUMMARY DOSSIER →')}
                    variant="primary"
                    size="md"
                    onPress={() =>
                      router.push({
                        pathname: '/(app)/trip/summary',
                        params: { tripId: trip.tripId },
                      })
                    }
                  />
                </View>
              )}
            </View>
          ) : (
            <View className="flex-col gap-2.5">
              {allowedTransitions.map((nextStatus) => {
                const config = getNextActionConfig(nextStatus, m);
                const isDispute =
                  nextStatus === 'disputed' || nextStatus === 'cancelled';

                return (
                  <View
                    key={nextStatus}
                    className="p-2.5 bg-surface-subtle rounded border border-outline"
                  >
                    <Button
                      title={config.label}
                      variant={isDispute ? 'outline' : 'primary'}
                      size="md"
                      loading={isTransitioning}
                      disabled={isTransitioning}
                      onPress={() =>
                        handleTransition(nextStatus, config.routePath)
                      }
                    />
                    <Text className="text-[10px] font-work text-on-surface-variant mt-1.5 px-0.5">
                      {config.note}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}
        </Card>

        <View
          className="gap-2 mb-3"
          accessibilityLabel={driverCopy('Trip support actions')}
        >
          <Button
            title={driverCopy('E-Way Bill Availability')}
            variant="outline"
            onPress={() =>
              router.push({
                pathname: '/(app)/trip/eway-bill',
                params: { tripId: trip.tripId },
              })
            }
          />
          <Button
            title={driverCopy('Report Incident / Dispute')}
            variant="outline"
            onPress={() =>
              router.push({
                pathname: '/(app)/incident/report',
                params: { tripId: trip.tripId },
              })
            }
          />
          <Button
            title={driverCopy('Emergency SOS Escalation')}
            variant="sos"
            onPress={() =>
              router.push({
                pathname: '/(app)/sos',
                params: { tripId: trip.tripId },
              })
            }
          />
        </View>
        <TripIncidentHistory tripId={trip.tripId} />

        {/* 6. Local Audit Event History (see docs/database/schema-catalogue.md) */}
        <Card
          level={2}
          subtitle={driverCopy('AUDIT TIMELINE')}
          title={driverCopy('Local Event History')}
          className="mb-2"
        >
          {events.length === 0 ? (
            <Text className="text-xs font-work text-on-surface-variant text-center py-2">
              {driverCopy('No local events recorded yet for this trip.')}
            </Text>
          ) : (
            <View className="flex-col divide-y divide-outline">
              {events.map((evt) => (
                <View key={evt.id} className="py-2.5">
                  <View className="flex-row items-center justify-between">
                    <Text className="text-xs font-mono-bold text-on-surface">
                      {driverStatus(evt.fromStatus.toUpperCase())} →{' '}
                      {driverStatus(evt.toStatus.toUpperCase())}
                    </Text>
                    <Badge
                      label={
                        evt.syncStatus === 'local'
                          ? driverCopy('LOCAL')
                          : driverCopy('CONFIRMED')
                      }
                      variant={
                        evt.syncStatus === 'local' ? 'pending' : 'confirmed'
                      }
                    />
                  </View>
                  {evt.details?.note && (
                    <Text className="text-xs font-work text-on-surface-variant mt-1">
                      {evt.details.note}
                    </Text>
                  )}
                  <View className="flex-row items-center justify-between mt-1.5">
                    <Text className="text-[10px] font-mono text-on-surface-variant">
                      {driverCopy('Actor: {value0}', {
                        value0: evt.actorUserId,
                      })}
                    </Text>
                    <Text className="text-[10px] font-mono text-on-surface-variant">
                      {new Date(evt.createdAt).toLocaleTimeString(
                        driverLocale(),
                        {
                          hour: '2-digit',
                          minute: '2-digit',
                        },
                      )}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </Card>
      </ScrollView>
    </ScreenWrapper>
  );
}
