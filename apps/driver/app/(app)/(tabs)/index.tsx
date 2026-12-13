import {
  driverLabel,
  driverStatus,
  driverLocale,
  driverError,
  driverCopy,
  useAppLanguage,
} from '@/src/i18n/copy';
import { Text } from '@/src/i18n/NativeText';

import React, { useState, useCallback } from 'react';
import { View, TouchableOpacity, Modal, Alert } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import {
  Truck,
  Package,
  Bell,
  Clock,
  Coffee,
  ShieldAlert,
  CheckCircle2,
  X,
} from 'lucide-react-native';
import {
  ScreenWrapper,
  Header,
  Badge,
  Button,
  ErrorState,
  LoadingIndicator,
  PrayaanLogoMark,
  AgriLandscapeBanner,
} from '@/src/components';
import {
  driverRepository,
  tripRepository,
  shipmentRepository,
  notificationRepository,
} from '@/src/repositories';
import { useAuthStore } from '@/src/stores/useAuthStore';
import { APP_CONFIG } from '@/src/constants/config';
import type {
  DriverProfile,
  Trip,
  Shipment,
  DriverDutyStatus,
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

export default function HomeDashboardScreen() {
  useAppLanguage();

  const router = useRouter();
  const authDriver = useAuthStore((s) => s.driver);
  const updateDutyStatusStore = useAuthStore((s) => s.updateDutyStatus);

  // Core state sourced dynamically from repositories
  const [driver, setDriver] = useState<DriverProfile | null>(null);
  const [activeTrip, setActiveTrip] = useState<Trip | null>(null);
  const [activeShipment, setActiveShipment] = useState<Shipment | null>(null);
  const [assignedShipments, setAssignedShipments] = useState<Shipment[]>([]);
  const [unreadNotifCount, setUnreadNotifCount] = useState<number>(0);
  const [dutyStatus, setDutyStatus] = useState<DriverDutyStatus>('on_trip');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Version 2.2 Availability Interface states
  const [showAvailabilityModal, setShowAvailabilityModal] =
    useState<boolean>(false);
  const [feedbackNotice, setFeedbackNotice] = useState<DriverDutyStatus | null>(
    null,
  );
  const [isUpdatingDuty, setIsUpdatingDuty] = useState<boolean>(false);

  const activeDriver = authDriver || driver;
  const isKYCApproved = activeDriver?.kycStatus === 'approved';
  const vehicle = activeDriver?.assignedVehicle;
  const dutyConfig = getDutyBadge(dutyStatus);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [profileRes, tripRes, shipmentsRes, notifsRes] = await Promise.all([
        driverRepository.getDriverProfile(),
        tripRepository.getActiveTrip(),
        shipmentRepository.getAssignedShipments(),
        notificationRepository.getNotifications(),
      ]);

      if (profileRes.success && profileRes.data) {
        setDriver(profileRes.data);
        setDutyStatus(profileRes.data.dutyStatus);
      } else {
        const errorMsg = !profileRes.success
          ? profileRes.error.message
          : 'Could not load driver profile.';
        throw new Error(errorMsg);
      }

      const trip = tripRes.success && tripRes.data ? tripRes.data : null;
      setActiveTrip(trip);

      const shipments =
        shipmentsRes.success && shipmentsRes.data ? shipmentsRes.data : [];
      setAssignedShipments(shipments);

      // Correlate active trip with its corresponding shipment for live cargo metadata
      if (trip) {
        const matchingShipment = shipments.find(
          (s) => s.shipmentId === trip.shipmentId,
        );
        if (matchingShipment) {
          setActiveShipment(matchingShipment);
        } else {
          const singleRes = await shipmentRepository.getShipmentById(
            trip.shipmentId,
          );
          if (singleRes.success && singleRes.data) {
            setActiveShipment(singleRes.data);
          }
        }
      } else {
        setActiveShipment(null);
      }

      // Compute unread notifications count
      if (notifsRes.success && notifsRes.data) {
        const unread = notifsRes.data.filter((n) => !n.readAt).length;
        setUnreadNotifCount(unread);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to initialize in-cab console.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  // Version 2.2: Local Status Change Handler conforming to product rules
  const handleChangeDutyStatus = async (newStatus: DriverDutyStatus) => {
    // Guard 1: Cannot switch to off_duty while on active trip
    if (activeTrip && newStatus === 'off_duty') {
      Alert.alert(
        driverCopy('Active Corridor Consignment In Progress'),
        driverCopy(
          'Cannot go Off Duty while Trip {value0} is active. Complete trip delivery or execute handover before concluding your shift.',
          { value0: activeTrip.tripId },
        ),
      );
      return;
    }

    // Guard 2: Suspended accounts cannot alter duty
    if (
      activeDriver?.dutyStatus === 'suspended' ||
      activeDriver?.dutyStatus === 'blocked'
    ) {
      Alert.alert(
        driverCopy('Account Suspended'),
        driverCopy(
          'Your profile is currently suspended by fleet operations. Availability changes are disabled.',
        ),
      );
      return;
    }

    setIsUpdatingDuty(true);
    try {
      const success = await updateDutyStatusStore(newStatus);
      if (!success) {
        const errorMsg =
          useAuthStore.getState().error?.message ||
          'Failed to update duty status on fleet server.';
        Alert.alert(
          driverCopy('Duty Status Error'),
          driverError(
            errorMsg.toLowerCase().includes('kyc')
              ? 'Cannot go On Duty: The fleet server requires an approved KYC before switching to On Duty. Please complete KYC verification first or ask your fleet manager.'
              : errorMsg,
          ),
        );
        return;
      }

      setDutyStatus(newStatus);
      setShowAvailabilityModal(false);

      setFeedbackNotice(newStatus);

      setTimeout(() => {
        setFeedbackNotice(null);
      }, 6000);
    } catch {
      Alert.alert(
        driverCopy('Status Error'),
        driverCopy('Failed to update local duty status.'),
      );
    } finally {
      setIsUpdatingDuty(false);
    }
  };

  // 1. Loading State
  if (isLoading) {
    return (
      <ScreenWrapper
        header={
          <Header
            title={driverCopy('In-Cab Dashboard')}
            statusBadge={driverCopy('SYNCING')}
          />
        }
        scrollable={false}
      >
        <View className="flex-1 items-center justify-center p-6">
          <LoadingIndicator
            label={driverCopy('INITIALIZING IN-CAB CONSOLE...')}
            size="large"
          />
        </View>
      </ScreenWrapper>
    );
  }

  // 2. Error State
  if (error) {
    return (
      <ScreenWrapper
        header={
          <Header
            title={driverCopy('In-Cab Dashboard')}
            statusBadge={driverCopy('ERROR')}
          />
        }
        scrollable
      >
        <ErrorState
          title={driverCopy('Console Load Error')}
          message={driverError(error)}
          code="ERR_DASHBOARD_INIT"
          retryTitle={driverCopy('RETRY LOADING CONSOLE')}
          onRetry={loadData}
        />
      </ScreenWrapper>
    );
  }

  // Helper values for current work
  const nextAssignedShipment = !activeTrip
    ? assignedShipments.find(
        (shipment) =>
          shipment.status === 'allocated' &&
          shipment.assignmentStatus !== 'completed' &&
          shipment.assignmentStatus !== 'cancelled',
      ) || null
    : null;
  const cargoItem =
    activeShipment?.cargoItems?.[0] || nextAssignedShipment?.cargoItems?.[0];
  const cargoWeightKg = cargoItem?.expectedQuantity
    ? cargoItem.expectedQuantity.toLocaleString(driverLocale())
    : null;

  return (
    <ScreenWrapper
      hasTabBar
      header={
        <View className="w-full min-h-[60px] py-2 bg-surface-lowest border-b border-outline-variant flex-row items-center justify-between px-4">
          <View className="flex-row items-center gap-2.5 flex-1">
            <PrayaanLogoMark size={34} />
            <View className="flex-1">
              <Text
                numberOfLines={1}
                className="text-base font-space-bold text-on-surface leading-tight"
              >
                {APP_CONFIG.BRAND_NAME}
              </Text>
              <Text
                numberOfLines={1}
                className="text-[11px] font-mono text-on-surface-variant"
              >
                {driverCopy('In-Cab Dashboard{value0}', {
                  value0: vehicle ? ` • ${vehicle.plateNumber}` : '',
                })}
              </Text>
            </View>
          </View>
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => setShowAvailabilityModal(true)}
            accessibilityRole="button"
            accessibilityLabel={driverCopy('Change duty status')}
            className={`min-h-[36px] px-3 py-1.5 rounded-full border flex-row items-center gap-1.5 ${dutyConfig.bgClass}`}
          >
            <View
              style={{ backgroundColor: dutyConfig.dotColor }}
              className="w-2 h-2 rounded-full"
            />
            <Text className="text-[10px] font-mono-bold uppercase">
              {dutyConfig.label
                .replace('● ', '')
                .replace('○ ', '')
                .replace('☕ ', '')}
            </Text>
          </TouchableOpacity>
        </View>
      }
      scrollable
    >
      {/* Visual Feedback Banner */}
      {feedbackNotice ? (
        <View className="bg-status-confirmed-bg border border-[#BBF7D0] p-3 rounded-2xl mb-3.5 flex-row items-start gap-2.5">
          <CheckCircle2 size={18} color="#15803D" />
          <View className="flex-1">
            <Text className="text-xs font-space-bold text-status-confirmed">
              {driverCopy('Console Duty Status Updated')}
            </Text>
            <Text className="text-[11px] font-work text-on-surface leading-relaxed mt-0.5">
              {driverCopy(
                'Local console status updated to {value0}. Dispatches and fleet managers are not automatically notified.',
                { value0: getDutyBadge(feedbackNotice).label },
              )}
            </Text>
          </View>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => setFeedbackNotice(null)}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            className="w-8 h-8 items-center justify-center"
          >
            <X size={16} color="#4B6355" />
          </TouchableOpacity>
        </View>
      ) : null}

      {/* 1. Driver Profile & Vehicle Telematics Card */}
      <View className="bg-surface-lowest p-4 rounded-2xl border border-outline-variant mb-3.5 flex-col gap-3">
        {/* Top Header: Avatar + Name + Duty/KYC Badges */}
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-3 flex-1 pr-2">
            {/* Avatar Circle with Initials */}
            <View className="w-11 h-11 rounded-full bg-primary-fixed border border-primary/20 items-center justify-center">
              <Text className="text-base font-space-bold text-primary">
                {activeDriver?.fullName
                  ? activeDriver.fullName
                      .split(' ')
                      .map((n) => n[0])
                      .slice(0, 2)
                      .join('')
                      .toUpperCase()
                  : driverCopy('DR')}
              </Text>
            </View>

            {/* Name & Fleet */}
            <View className="flex-1">
              <Text className="text-[11px] font-work text-on-surface-variant">
                {getGreeting(activeDriver?.fullName?.split(' ')[0])}
              </Text>
              <Text
                numberOfLines={1}
                className="text-lg font-space-bold text-on-surface"
              >
                {activeDriver?.fullName || driverCopy('Commercial Driver')}
              </Text>
              <Text
                numberOfLines={1}
                className="text-xs font-work text-on-surface-variant"
              >
                {activeDriver?.fleetOwnerName ||
                  driverCopy('Fleet Logistics Operator')}
              </Text>
            </View>
          </View>

          {/* Right Badges */}
          <View className="items-end gap-1.5">
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => setShowAvailabilityModal(true)}
              className={`px-2.5 py-1 rounded-full border flex-row items-center gap-1.5 ${dutyConfig.bgClass}`}
            >
              <View
                style={{ backgroundColor: dutyConfig.dotColor }}
                className="w-2 h-2 rounded-full"
              />
              <Text className="text-[10px] font-mono-bold uppercase">
                {dutyConfig.label
                  .replace('● ', '')
                  .replace('○ ', '')
                  .replace('☕ ', '')}
              </Text>
            </TouchableOpacity>

            <Badge
              label={
                isKYCApproved
                  ? driverCopy('KYC VERIFIED')
                  : driverCopy('KYC PENDING')
              }
              variant={isKYCApproved ? 'confirmed' : 'pending'}
              size="sm"
            />
          </View>
        </View>

        {/* Bottom Sub-bar: Assigned Vehicle Telematics */}
        <View className="pt-2.5 border-t border-outline-variant/60 flex-row items-center justify-between">
          <View className="flex-row items-center gap-2.5 flex-1 pr-2">
            <View className="w-8 h-8 rounded-lg bg-primary-fixed items-center justify-center">
              <Truck size={16} color="#165B33" />
            </View>
            <View className="flex-1">
              <View className="flex-row items-center gap-1.5">
                <Text className="text-xs font-space-bold text-on-surface">
                  {vehicle?.model || driverCopy('Commercial Hauler')}
                </Text>
                <Text className="text-xs font-mono-bold text-primary">
                  ({vehicle?.plateNumber || 'N/A'})
                </Text>
              </View>
              {vehicle?.payloadCapacityKg ? (
                <Text className="text-[10px] font-mono text-on-surface-variant">
                  {driverCopy('Capacity: {value0} MT •  {value1}', {
                    value0: (vehicle.payloadCapacityKg / 1000).toFixed(1),
                    value1: vehicle.bodyType || driverCopy('Multi-Axle'),
                  })}
                </Text>
              ) : null}
            </View>
          </View>

          <Badge
            label={
              activeTrip
                ? driverCopy('ACTIVE TRIP')
                : nextAssignedShipment
                  ? driverCopy('DISPATCHED')
                  : driverCopy('STANDBY')
            }
            variant={
              activeTrip
                ? 'assigned'
                : nextAssignedShipment
                  ? 'chassis'
                  : 'neutral'
            }
            size="sm"
          />
        </View>
      </View>

      {/* 1.1 KYC Gating Warning Banner (Shown when driver is not approved) */}
      {!isKYCApproved && (
        <View className="bg-status-pending-bg p-3.5 rounded-xl border-2 border-status-pending mb-3.5 flex-col gap-2">
          <View className="flex-row items-start justify-between gap-2">
            <Text className="text-xs font-mono-bold text-primary flex-1 mr-2">
              {driverCopy('⚠️ KYC PENDING — CORRIDOR DISPATCH LOCKED')}
            </Text>
            <Badge
              label={driverCopy('LOCK ACTIVE')}
              variant="pending"
              size="sm"
              className="shrink-0"
            />
          </View>
          <Text className="text-xs font-work text-on-surface-variant leading-relaxed">
            {driverCopy(
              'Commercial highway trips and electronic weighbridge check-ins require verified driver credentials. Permitted tabs remain available.',
            )}
          </Text>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => router.push('/(app)/kyc')}
            className="py-1.5 px-3 rounded bg-primary-container self-start"
          >
            <Text className="text-xs font-space-bold text-on-primary">
              {driverCopy('COMPLETE KYC VERIFICATION →')}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* 2. Assigned Work Overview: Active Trip / Upcoming Dispatch / Empty State */}
      {activeTrip ? (
        /* Scenario A: Live Active Trip Spotlight */
        <View className="bg-surface-lowest p-4 rounded-2xl border border-outline-variant mb-3.5 flex-col gap-3">
          {/* Header Row: Label & Status Badge */}
          <View className="flex-row items-center justify-between border-b border-outline-variant/60 pb-2.5">
            <View>
              <Text className="text-[10px] font-mono-bold text-on-surface-variant uppercase tracking-wider">
                {driverCopy('CURRENT CORRIDOR CONSIGNMENT')}
              </Text>
              <Text className="text-[11px] font-mono-bold text-primary mt-0.5">
                {driverCopy('REF: {value0}', { value0: activeTrip.shipmentId })}
              </Text>
            </View>
            <Badge
              label={driverStatus(
                activeTrip.status.toUpperCase().replace('_', ' '),
              )}
              variant="assigned"
              size="sm"
            />
          </View>

          {/* Visual Route Corridor Timeline */}
          <View className="py-1 flex-col gap-2">
            <View className="flex-row items-center justify-between">
              {/* Origin */}
              <View className="flex-1">
                <Text className="text-[10px] font-mono text-on-surface-variant uppercase">
                  {driverCopy('ORIGIN')}
                </Text>
                <Text className="text-sm font-space-bold text-on-surface">
                  {activeTrip.origin.city}
                </Text>
                <Text
                  numberOfLines={1}
                  className="text-[10px] font-work text-on-surface-variant"
                >
                  {activeTrip.origin.name}
                </Text>
              </View>

              {/* Highway Corridor Connector Node */}
              <View className="items-center px-2 flex-col">
                <View className="flex-row items-center gap-1">
                  <View className="w-1.5 h-1.5 rounded-full bg-primary" />
                  <View className="w-8 h-0.5 bg-primary/40" />
                  <View className="w-3 h-3 rounded-full bg-primary items-center justify-center">
                    <View className="w-1.5 h-1.5 rounded-full bg-surface-lowest" />
                  </View>
                  <View className="w-8 h-0.5 bg-primary/40" />
                  <View className="w-1.5 h-1.5 rounded-full bg-primary" />
                </View>
                <Text className="text-[9px] font-mono-bold text-primary mt-1">
                  {driverCopy('Stop {value0} of {value1}', {
                    value0: activeTrip.currentStopIndex,
                    value1: activeTrip.totalStops,
                  })}
                </Text>
              </View>

              {/* Destination */}
              <View className="flex-1 items-end">
                <Text className="text-[10px] font-mono text-on-surface-variant uppercase">
                  {driverCopy('DESTINATION')}
                </Text>
                <Text className="text-sm font-space-bold text-on-surface">
                  {activeTrip.destination.city}
                </Text>
                <Text
                  numberOfLines={1}
                  className="text-[10px] font-work text-on-surface-variant"
                >
                  {activeTrip.destination.name}
                </Text>
              </View>
            </View>
          </View>

          {/* Cargo Manifest & Progress Info */}
          <View className="bg-surface-low p-3 rounded-xl border border-outline-variant/60 flex-col gap-1.5">
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center gap-1.5">
                <Package size={14} color="#165B33" />
                <Text className="text-xs font-space-bold text-primary">
                  {cargoWeightKg
                    ? driverCopy('{value0} KG', { value0: cargoWeightKg })
                    : driverCopy('Bulk Cargo')}
                  {cargoItem?.packageCount
                    ? driverCopy(' • {value0} Bags', {
                        value0: cargoItem.packageCount,
                      })
                    : ''}
                </Text>
              </View>
              <View className="flex-row items-center gap-1">
                <Clock size={12} color="#165B33" />
                <Text className="text-[11px] font-mono-bold text-primary">
                  {driverCopy('Stop {value0}/{value1}', {
                    value0: activeTrip.currentStopIndex,
                    value1: activeTrip.totalStops,
                  })}
                </Text>
              </View>
            </View>
            <Text className="text-xs font-work text-on-surface leading-snug">
              {cargoItem?.description || driverCopy('Commercial Freight Cargo')}
            </Text>
          </View>

          {/* Action Buttons */}
          <View className="pt-1 flex-col gap-2">
            {!isKYCApproved ? (
              <Button
                variant="outline"
                size="md"
                title={driverCopy('🔒 LOCKED — COMPLETE KYC TO ACCESS TRIP')}
                onPress={() => router.push('/(app)/kyc')}
              />
            ) : (
              <Button
                variant="primary"
                size="lg"
                title={driverCopy('RESUME ACTIVE TRIP →')}
                onPress={() => router.push('/(app)/trip/active' as any)}
              />
            )}
            <Button
              variant="outline"
              size="md"
              title={driverCopy('E-WAY BILL AVAILABILITY')}
              onPress={() => router.push('/(app)/trip/eway-bill' as any)}
            />
          </View>
        </View>
      ) : nextAssignedShipment ? (
        /* Scenario B: Next Assigned / Upcoming Dispatch */
        <View className="bg-surface-lowest p-4 rounded-2xl border border-outline-variant mb-3.5 flex-col gap-3">
          {/* Header Row: Label & Status Badge */}
          <View className="flex-row items-center justify-between border-b border-outline-variant/60 pb-2.5">
            <View>
              <Text className="text-[10px] font-mono-bold text-on-surface-variant uppercase tracking-wider">
                {driverCopy('UPCOMING ALLOCATED CONSIGNMENT')}
              </Text>
              <Text className="text-[11px] font-mono-bold text-primary mt-0.5">
                {driverCopy('REF:  {value0}', {
                  value0:
                    nextAssignedShipment.publicRef ||
                    nextAssignedShipment.shipmentId,
                })}
              </Text>
            </View>
            <Badge
              label={driverCopy('ALLOCATED')}
              variant="chassis"
              size="sm"
            />
          </View>

          {/* Route Info */}
          <View className="flex-row items-center justify-between py-1">
            <View className="flex-1">
              <Text className="text-[10px] font-mono text-on-surface-variant uppercase">
                {driverCopy('FROM')}
              </Text>
              <Text className="text-sm font-space-bold text-on-surface">
                {nextAssignedShipment.origin.city}
              </Text>
              <Text
                numberOfLines={1}
                className="text-[10px] font-work text-on-surface-variant"
              >
                {nextAssignedShipment.origin.name}
              </Text>
            </View>
            <Text className="text-xs font-mono-bold text-primary px-2">→</Text>
            <View className="flex-1 items-end">
              <Text className="text-[10px] font-mono text-on-surface-variant uppercase">
                {driverCopy('TO')}
              </Text>
              <Text className="text-sm font-space-bold text-on-surface">
                {nextAssignedShipment.destination.city}
              </Text>
              <Text
                numberOfLines={1}
                className="text-[10px] font-work text-on-surface-variant"
              >
                {nextAssignedShipment.destination.name}
              </Text>
            </View>
          </View>

          {/* Cargo Details */}
          <View className="bg-surface-low p-3 rounded-xl border border-outline-variant/60 flex-col gap-1">
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center gap-1.5">
                <Package size={14} color="#165B33" />
                <Text className="text-xs font-space-bold text-primary">
                  {cargoWeightKg
                    ? driverCopy('{value0} KG', { value0: cargoWeightKg })
                    : driverCopy('Freight Cargo')}
                </Text>
              </View>
              <Text className="text-[11px] font-mono-bold text-on-surface-variant">
                {driverCopy('Awaiting Departure')}
              </Text>
            </View>
            <Text className="text-xs font-work text-on-surface">
              {cargoItem?.description || driverCopy('Commercial Freight')}
            </Text>
          </View>

          {/* Action Buttons */}
          <View className="pt-1 flex-col gap-2">
            {!isKYCApproved ? (
              <Button
                variant="outline"
                size="md"
                title={driverCopy('🔒 LOCKED — COMPLETE KYC TO START')}
                onPress={() => router.push('/(app)/kyc')}
              />
            ) : (
              <Button
                variant="primary"
                size="lg"
                title={driverCopy('START PICKUP TRIP →')}
                onPress={() =>
                  router.push({
                    pathname: '/(app)/trip/pickup',
                    params: { tripId: nextAssignedShipment.tripId },
                  } as any)
                }
              />
            )}
            <Button
              variant="outline"
              size="md"
              title={driverCopy('VIEW SHIPMENT DETAILS')}
              onPress={() =>
                router.push(
                  `/(app)/shipments/${nextAssignedShipment.shipmentId}` as any,
                )
              }
            />
          </View>
        </View>
      ) : (
        /* Scenario C: Prayaan Illustrated Standby Card */
        <View className="bg-surface-lowest rounded-2xl border border-outline-variant overflow-hidden mb-3.5">
          <View className="px-5 pt-6 pb-3 items-center">
            <View className="w-14 h-14 rounded-2xl bg-primary-fixed border border-primary/20 items-center justify-center mb-3">
              <Truck size={28} color="#165B33" />
            </View>
            <Text className="text-lg font-space-bold text-on-surface text-center">
              {driverCopy('No Work Currently Assigned')}
            </Text>
            <Text className="text-xs font-work text-on-surface-variant text-center leading-relaxed mt-1.5 mb-4 max-w-[280px]">
              {driverCopy(
                'Your vehicle is currently on standby. New freight dispatches from your fleet manager will appear here automatically.',
              )}
            </Text>
            <Button
              variant="primary"
              size="md"
              fullWidth={false}
              title={driverCopy('Check Work Queue →')}
              onPress={() => router.push('/(app)/(tabs)/shipments')}
              className="px-6"
            />
          </View>
          <AgriLandscapeBanner height={68} />
        </View>
      )}

      {/* 3. In-Cab Services Grid */}
      <View className="flex-col gap-2.5 mb-3.5">
        <View className="flex-row items-center justify-between">
          <Text className="text-xs font-mono-bold text-on-surface-variant uppercase tracking-wider">
            {driverCopy('In-Cab Services')}
          </Text>
          <Text className="text-[11px] font-work text-primary">
            {driverCopy('Quick Access')}
          </Text>
        </View>
        <View className="flex-row gap-3">
          {/* Shortcut 1: Shipments / Work Queue */}
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => router.push('/(app)/(tabs)/shipments')}
            className="flex-1 bg-surface-lowest p-3.5 rounded-2xl border border-outline-variant"
          >
            <View className="flex-row items-center justify-between mb-2.5">
              <View className="w-9 h-9 rounded-xl bg-primary-fixed items-center justify-center">
                <Package size={18} color="#165B33" />
              </View>
              <Badge
                label={driverCopy('{value0}', {
                  value0: assignedShipments.length,
                })}
                variant={assignedShipments.length > 0 ? 'assigned' : 'neutral'}
                size="sm"
              />
            </View>
            <Text className="text-sm font-space-bold text-on-surface">
              {driverCopy('Work Queue')}
            </Text>
            <Text className="text-[11px] font-mono text-on-surface-variant mt-0.5">
              {assignedShipments.length}{' '}
              {assignedShipments.length === 1
                ? driverCopy('Shipment')
                : driverCopy('Shipments')}
            </Text>
          </TouchableOpacity>

          {/* Shortcut 2: Trip History */}
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => router.push('/(app)/history' as any)}
            className="flex-1 bg-surface-lowest p-3.5 rounded-2xl border border-outline-variant"
          >
            <View className="flex-row items-center justify-between mb-2.5">
              <View className="w-9 h-9 rounded-xl bg-primary-fixed items-center justify-center">
                <Clock size={18} color="#165B33" />
              </View>
              <Text className="text-[10px] font-mono-bold text-on-surface-variant">
                {driverCopy('LOGS')}
              </Text>
            </View>
            <Text className="text-sm font-space-bold text-on-surface">
              {driverCopy('Trip History')}
            </Text>
            <Text className="text-[11px] font-mono text-on-surface-variant mt-0.5">
              {driverCopy('Past Deliveries')}
            </Text>
          </TouchableOpacity>
        </View>

        <View className="flex-row gap-3">
          {/* Shortcut 3: Notifications / Alerts */}
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => router.push('/(app)/(tabs)/alerts')}
            className="flex-1 bg-surface-lowest p-3.5 rounded-2xl border border-outline-variant"
          >
            <View className="flex-row items-center justify-between mb-2.5">
              <View className="w-9 h-9 rounded-xl bg-primary-fixed items-center justify-center">
                <Bell
                  size={18}
                  color={unreadNotifCount > 0 ? '#B91C1C' : '#165B33'}
                />
              </View>
              {unreadNotifCount > 0 ? (
                <Badge
                  label={driverCopy('{value0} NEW', {
                    value0: unreadNotifCount,
                  })}
                  variant="pending"
                  size="sm"
                />
              ) : (
                <Text className="text-[10px] font-mono-bold text-status-confirmed">
                  {driverCopy('CLEAR')}
                </Text>
              )}
            </View>
            <Text className="text-sm font-space-bold text-on-surface">
              {driverCopy('Notifications')}
            </Text>
            <Text className="text-[11px] font-mono text-on-surface-variant mt-0.5">
              {unreadNotifCount > 0
                ? driverCopy('{value0} Unread Alerts', {
                    value0: unreadNotifCount,
                  })
                : driverCopy('Up to date')}
            </Text>
          </TouchableOpacity>

          {/* Shortcut 4: Availability & Shift Interface Trigger */}
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => setShowAvailabilityModal(true)}
            className="flex-1 bg-surface-lowest p-3.5 rounded-2xl border border-outline-variant"
          >
            <View className="flex-row items-center justify-between mb-2.5">
              <View className="w-9 h-9 rounded-xl bg-primary-fixed items-center justify-center">
                <View
                  style={{ backgroundColor: dutyConfig.dotColor }}
                  className="w-3.5 h-3.5 rounded-full"
                />
              </View>
              <Text className="text-[10px] font-mono-bold text-primary">
                {driverCopy('CONFIGURE')}
              </Text>
            </View>
            <Text className="text-sm font-space-bold text-on-surface">
              {driverCopy('Availability')}
            </Text>
            <Text
              numberOfLines={1}
              className="text-[11px] font-mono-bold mt-0.5 text-primary"
            >
              {dutyConfig.label}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Availability & Duty Status Modal Sheet */}
      <Modal
        visible={showAvailabilityModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowAvailabilityModal(false)}
      >
        <View className="flex-1 bg-black/50 justify-end">
          <View className="bg-surface-lowest rounded-t-3xl p-5 border-t border-outline-variant max-h-[90%] flex-col gap-4">
            {/* Modal Header */}
            <View className="flex-row items-center justify-between border-b border-outline-variant/60 pb-3">
              <View className="flex-1 pr-2">
                <Text className="text-base font-space-bold text-on-surface">
                  {driverCopy('Driver Availability & Shift Console')}
                </Text>
                <Text className="text-[11px] font-mono text-on-surface-variant mt-0.5">
                  {driverCopy('Highway Shift & Duty Management')}
                </Text>
              </View>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setShowAvailabilityModal(false)}
                accessibilityRole="button"
                accessibilityLabel={driverCopy('Close availability modal')}
                className="w-12 h-12 rounded-full bg-surface-low items-center justify-center border border-outline-variant"
              >
                <X size={20} color="#112218" />
              </TouchableOpacity>
            </View>

            {/* Current Status Card */}
            <View className="bg-surface-low p-3.5 rounded-2xl border border-outline-variant flex-col gap-2">
              <View className="flex-row items-center justify-between">
                <Text className="text-[10px] font-mono-bold text-on-surface-variant uppercase">
                  {driverCopy('CURRENT CONSOLE STATUS')}
                </Text>
                <Badge
                  label={driverLabel(dutyConfig.label)}
                  variant={dutyConfig.variant}
                  size="sm"
                />
              </View>
              <Text className="text-base font-space-bold text-primary">
                {dutyConfig.fullLabel}
              </Text>
              <Text className="text-xs font-work text-on-surface-variant leading-relaxed">
                {dutyConfig.subtext}
              </Text>
            </View>

            {/* Guard Notice if Active Trip Exists */}
            {activeTrip ? (
              <View className="bg-status-assigned-bg border border-[#BBF7D0] p-3 rounded-xl flex-row items-start gap-2.5">
                <ShieldAlert size={18} color="#165B33" />
                <View className="flex-1">
                  <Text className="text-xs font-space-bold text-status-assigned">
                    {driverCopy('Active Consignment In Transit ({value0})', {
                      value0: activeTrip.tripId,
                    })}
                  </Text>
                  <Text className="text-[11px] font-work text-on-surface-variant mt-0.5 leading-relaxed">
                    {driverCopy(
                      'Commercial freight is on your vehicle. Offline/Off-duty transition is protected until trip completion.',
                    )}
                  </Text>
                </View>
              </View>
            ) : null}

            {/* Action Selectors */}
            <View className="flex-col gap-2.5">
              <Text className="text-xs font-mono-bold text-outline uppercase tracking-wider">
                {driverCopy('Select Local Status:')}
              </Text>

              {/* Status 1: Go On Duty (Available) */}
              <TouchableOpacity
                activeOpacity={0.7}
                disabled={isUpdatingDuty || dutyStatus === 'active'}
                onPress={() => handleChangeDutyStatus('active')}
                className={`p-3 rounded border flex-row items-center justify-between ${
                  dutyStatus === 'active'
                    ? 'bg-status-confirmed-bg border-status-confirmed'
                    : 'bg-surface-lowest border-outline-variant'
                }`}
              >
                <View className="flex-row items-center gap-2.5">
                  <View className="w-3 h-3 rounded-full bg-status-confirmed" />
                  <View>
                    <Text className="text-xs font-space-bold text-primary">
                      {driverCopy('ON DUTY (AVAILABLE)')}
                    </Text>
                    <Text className="text-[10px] font-work text-on-surface-variant">
                      {driverCopy(
                        'Ready for assignments and corridor dispatches',
                      )}
                    </Text>
                  </View>
                </View>
                {dutyStatus === 'active' ? (
                  <Badge
                    label={driverCopy('ACTIVE')}
                    variant="confirmed"
                    size="sm"
                  />
                ) : (
                  <Text className="text-xs font-mono-bold text-primary">→</Text>
                )}
              </TouchableOpacity>

              {/* Status 2: Take Rest Break (Break / Halt) */}
              <TouchableOpacity
                activeOpacity={0.7}
                disabled={isUpdatingDuty || dutyStatus === 'break'}
                onPress={() => handleChangeDutyStatus('break')}
                className={`p-3 rounded border flex-row items-center justify-between ${
                  dutyStatus === 'break'
                    ? 'bg-status-pending-bg border-status-pending'
                    : 'bg-surface-lowest border-outline-variant'
                }`}
              >
                <View className="flex-row items-center gap-2.5">
                  <Coffee size={14} color="#B45309" />
                  <View>
                    <Text className="text-xs font-space-bold text-primary">
                      {driverCopy('ON BREAK (REST STOP)')}
                    </Text>
                    <Text className="text-[10px] font-work text-on-surface-variant">
                      {driverCopy(
                        'Temporary highway halt for meal or driver rest',
                      )}
                    </Text>
                  </View>
                </View>
                {dutyStatus === 'break' ? (
                  <Badge
                    label={driverCopy('ACTIVE')}
                    variant="pending"
                    size="sm"
                  />
                ) : (
                  <Text className="text-xs font-mono-bold text-primary">→</Text>
                )}
              </TouchableOpacity>

              {/* Status 3: Go Off Duty (Shift End) */}
              <TouchableOpacity
                activeOpacity={0.7}
                disabled={
                  isUpdatingDuty || dutyStatus === 'off_duty' || !!activeTrip
                }
                onPress={() => handleChangeDutyStatus('off_duty')}
                className={`p-3 rounded border flex-row items-center justify-between ${
                  activeTrip
                    ? 'bg-surface-container/50 border-outline-variant opacity-60'
                    : dutyStatus === 'off_duty'
                      ? 'bg-surface-container border-outline'
                      : 'bg-surface-lowest border-outline-variant'
                }`}
              >
                <View className="flex-row items-center gap-2.5">
                  <View className="w-3 h-3 rounded-full bg-outline" />
                  <View>
                    <Text className="text-xs font-space-bold text-on-surface">
                      {driverCopy('OFF DUTY (END SHIFT)')}
                    </Text>
                    <Text className="text-[10px] font-work text-on-surface-variant">
                      {activeTrip
                        ? driverCopy(
                            '🔒 Guarded: In-transit consignment active',
                          )
                        : driverCopy(
                            'Conclude driving shift and disconnect availability',
                          )}
                    </Text>
                  </View>
                </View>
                {dutyStatus === 'off_duty' ? (
                  <Badge
                    label={driverCopy('ACTIVE')}
                    variant="neutral"
                    size="sm"
                  />
                ) : activeTrip ? (
                  <Badge
                    label={driverCopy('LOCKED')}
                    variant="neutral"
                    size="sm"
                  />
                ) : (
                  <Text className="text-xs font-mono-bold text-outline">→</Text>
                )}
              </TouchableOpacity>
            </View>

            {/* Acceptance Criteria: Local Console Transparency Notice */}
            <View className="bg-surface-lowest p-3 rounded border border-outline-variant/70 flex-col gap-1">
              <Text className="text-[10px] font-mono-bold text-outline uppercase tracking-wider">
                {driverCopy('Console Transparency Notice')}
              </Text>
              <Text className="text-[11px] font-work text-on-surface-variant leading-relaxed">
                {driverCopy(
                  'Availability changes update this local in-cab console and persist locally. This action does not imply that a dispatcher or fleet owner has been automatically notified.',
                )}
              </Text>
            </View>

            {/* Close Button */}
            <Button
              variant="outline"
              size="md"
              title={driverCopy('DISMISS CONSOLE')}
              onPress={() => setShowAvailabilityModal(false)}
            />
          </View>
        </View>
      </Modal>
    </ScreenWrapper>
  );
}
