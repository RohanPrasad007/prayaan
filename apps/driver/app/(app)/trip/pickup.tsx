import {
  driverStatus,
  driverLocale,
  driverError,
  driverCopy,
  useAppLanguage,
} from '@/src/i18n/copy';
import { Text } from '@/src/i18n/NativeText';

import {
  getPickupReadiness,
  recordPickupArrival,
  type PickupReadiness,
} from '@/src/services/api/pickupReadiness';
import { ShipmentContactCard } from '@/src/components/trip/ShipmentContactCard';
import { tripContact } from '@/src/services/shipmentContact';
import { loadExplicitTrip } from '@/src/services/loadExplicitTrip';
import { TripGuidance } from '@/src/components/trip/TripGuidance';
import React, { useState, useCallback } from 'react';
import { View, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import {
  Truck,
  Clock,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Building2,
  RefreshCw,
  QrCode,
} from 'lucide-react-native';
import {
  ScreenWrapper,
  Header,
  Card,
  Badge,
  TextInput,
  Button,
  LoadingIndicator,
  ErrorState,
  OTPInput,
} from '@/src/components';
import { tripRepository, evidenceRepository } from '@/src/repositories';

import { useAuthStore } from '@/src/stores/useAuthStore';
import type { Trip, TripMilestone } from '@/src/models/trip';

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

export default function PickupArrivalScreen() {
  useAppLanguage();

  const { tripId, mode, consignmentId } = useLocalSearchParams<{
    tripId?: string;
    mode?: string;
    consignmentId?: string;
  }>();
  const router = useRouter();

  const driver = useAuthStore((s) => s.driver);
  const resolutionStatus = useAuthStore((s) => s.resolutionStatus);
  const isApproved = driver?.kycStatus === 'approved';

  const [trip, setTrip] = useState<Trip | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [arrivalMilestone, setArrivalMilestone] =
    useState<TripMilestone | null>(null);
  const [readiness, setReadiness] = useState<PickupReadiness | null>(null);
  const [readinessError, setReadinessError] = useState<string | null>(null);
  const [pickupOtp, setPickupOtp] = useState<string>('');
  const [otpError, setOtpError] = useState<string | undefined>();
  const [verificationMode, setVerificationMode] = useState<'qr' | 'otp'>(
    mode === 'qr' ? 'qr' : 'otp',
  );
  const [qrInputValue, setQrInputValue] = useState<string>('');
  const [qrError, setQrError] = useState<string | undefined>();
  const [selectedConsignmentIndex, setSelectedConsignmentIndex] =
    useState<number>(0);

  const loadTripData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      if (resolutionStatus === 'idle') {
        await useAuthStore.getState().resolveSession();
      }

      let targetTrip: Trip | null = await loadExplicitTrip(
        tripId,
        consignmentId,
        tripRepository,
      );

      if (!targetTrip) {
        const activeRes = await tripRepository.getActiveTrip();
        if (activeRes.success && activeRes.data) {
          targetTrip = activeRes.data;
        }
      }

      if (!targetTrip) {
        // Find driver trips prioritizing active work awaiting pickup
        const historyRes = await tripRepository.getTripHistory();
        if (historyRes.success && historyRes.data.length > 0) {
          targetTrip =
            historyRes.data.find((t) => t.status === 'assigned') ||
            historyRes.data.find((t) => t.status === 'at_pickup') ||
            historyRes.data.find((t) => t.status === 'in_transit') ||
            historyRes.data.find(
              (t) => t.status !== 'delivered' && t.status !== 'cancelled',
            ) ||
            null;
        }
      }

      if (targetTrip && consignmentId) {
        const selected =
          targetTrip.consignments?.findIndex((c) => c.id === consignmentId) ??
          -1;
        if (selected < 0)
          throw new Error('Selected consignment is not on this trip.');
        setSelectedConsignmentIndex(selected);
      }
      setTrip(targetTrip);
      setReadiness(null);
      setReadinessError(null);
      if (
        targetTrip &&
        ['assigned', 'at_pickup', 'loading', 'in_transit'].includes(
          targetTrip.status,
        )
      ) {
        try {
          setReadiness(await getPickupReadiness(targetTrip.tripId));
        } catch {
          setReadinessError(
            'Pickup status could not be refreshed. You can still verify the latest seller code.',
          );
        }
      }

      if (targetTrip) {
        const milestone = targetTrip.milestones.find(
          (m) =>
            m.type === 'pickup_arrival' &&
            m.consignmentId ===
              (consignmentId || targetTrip.consignments?.[0]?.id),
        );
        setArrivalMilestone(milestone || null);
      } else {
        setArrivalMilestone(null);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load pickup trip context.');
    } finally {
      setIsLoading(false);
    }
  }, [tripId, consignmentId, resolutionStatus]);

  useFocusEffect(
    useCallback(() => {
      loadTripData();
    }, [loadTripData]),
  );

  const handleVerifySellerCode = async () => {
    if (
      !trip ||
      isSubmitting ||
      trip.driverId !== driver?.driverId ||
      !isApproved
    )
      return;

    if (!/^\d{6}$/.test(pickupOtp.trim())) {
      setOtpError('Please enter the 6-digit seller pickup handover code.');
      return;
    }

    setOtpError(undefined);
    setIsSubmitting(true);

    try {
      // Readiness is a snapshot: the seller may have issued a code since it
      // was fetched. The verification endpoint checks live pickup eligibility.
      const activeConsignment =
        trip.consignments?.[selectedConsignmentIndex] || trip.consignments?.[0];
      const targetConsignmentId = activeConsignment?.id || trip.shipmentId;
      const otpRes = await evidenceRepository.submitPickupVerification(
        trip.tripId,
        pickupOtp,
        targetConsignmentId,
      );
      if (!otpRes.success) {
        setOtpError(otpRes.error.message);
        setIsSubmitting(false);
        return;
      }

      setPickupOtp('');
      router.replace({
        pathname: '/(app)/trip/checklist',
        params: { tripId: trip.tripId, consignmentId: targetConsignmentId },
      });
    } catch (err: any) {
      setOtpError(
        err?.message || 'Failed to verify the seller pickup code. Try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmQrArrival = async () => {
    if (!trip || isSubmitting) return;

    const cleaned = qrInputValue.trim();
    if (!cleaned) {
      setQrError('Please scan or enter the consignment QR code payload.');
      return;
    }

    // Accepts current and previously issued consignment QR codes.
    const extractedId = cleaned
      .replace(/^(?:prayaan|vt|vt):consignment:/i, '')
      .trim();
    const isMatching =
      extractedId.toLowerCase() === trip.shipmentId.toLowerCase() ||
      (trip.consignments &&
        trip.consignments.some(
          (c) =>
            c.id.toLowerCase() === extractedId.toLowerCase() ||
            (c.publicRef &&
              c.publicRef.toLowerCase() === extractedId.toLowerCase()),
        ));

    if (!isMatching) {
      setQrError(
        'Scanned QR does not match this trip consignment. Please check the dock waybill.',
      );
      return;
    }

    setQrError(undefined);
    setVerificationMode('otp');
    Alert.alert(
      driverCopy('Consignment Matched'),
      driverCopy(
        'This identifies cargo only. Ask the seller for the pickup handover code; QR does not authorize pickup.',
      ),
    );
  };

  if (isLoading) {
    return (
      <ScreenWrapper>
        <Header
          title={driverCopy('Pickup Arrival')}
          showBack
          onBack={() => router.back()}
        />
        <View className="flex-1 justify-center items-center p-6">
          <LoadingIndicator
            label={driverCopy('Loading pickup terminal context...')}
          />
        </View>
      </ScreenWrapper>
    );
  }

  if (error) {
    return (
      <ScreenWrapper>
        <Header
          title={driverCopy('Pickup Arrival')}
          showBack
          onBack={() => router.back()}
        />
        <View className="flex-1 p-4 justify-center">
          <ErrorState message={driverError(error)} onRetry={loadTripData} />
        </View>
      </ScreenWrapper>
    );
  }

  if (!trip || trip.status === 'delivered' || trip.status === 'cancelled') {
    return (
      <ScreenWrapper>
        <Header
          title={driverCopy('Pickup Arrival')}
          showBack
          onBack={() => router.back()}
        />
        <View className="flex-1 p-6 justify-center items-center">
          <View className="w-16 h-16 rounded-full bg-surface-subtle items-center justify-center mb-4 border border-outline">
            <CheckCircle2 size={32} color="#15803D" />
          </View>
          <Text className="text-base font-space-bold text-on-surface text-center mb-1">
            {driverCopy('No Active Pickup Required')}
          </Text>
          <Text className="text-xs font-work text-on-surface-variant text-center max-w-xs mb-6">
            {driverCopy(
              'All assigned consignments have already completed pickup or have reached terminal delivery. Check your shipments to start an upcoming dispatch.',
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

  const isOwner = trip.driverId === driver?.driverId;
  const isAlreadyArrived = arrivalMilestone !== null;
  const selectedReadiness = readiness?.consignments.find(
    (c) =>
      c.consignmentId ===
      (trip.consignments?.[selectedConsignmentIndex]?.id || trip.shipmentId),
  );

  return (
    <ScreenWrapper
      scrollable={false}
      header={
        <Header
          title={driverCopy('Pickup Arrival')}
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
                {driverCopy('REFRESH')}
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
        <TripGuidance trip={trip} />
        {/* 1. In-Cab Safety Interlock Banner */}
        <View className="bg-surface-subtle p-3 rounded-lg border border-outline mb-3">
          <View className="flex-row items-center">
            <AlertTriangle size={14} color="#B45309" />
            <Text className="text-[11px] font-mono-bold text-primary ml-1.5 uppercase">
              {driverCopy('CAB SAFETY INTERLOCK')}
            </Text>
          </View>
          <Text className="text-xs font-work text-on-surface-variant mt-1 leading-relaxed">
            {driverCopy(
              'Only operate gate arrival controls once your vehicle is brought to a complete stop at the shipper facility checkpost.',
            )}
          </Text>
        </View>

        {/* 2. Corridor Context & Status Card */}
        <Card level={2} className="mb-3">
          <View className="flex-row items-center justify-between pb-3 border-b border-outline">
            <View className="flex-1 pr-2">
              <Text className="text-[10px] font-mono text-on-surface-variant uppercase tracking-wider">
                {driverCopy('CORRIDOR ASSIGNMENT')}
              </Text>
              <Text className="text-base font-space-bold text-on-surface mt-0.5">
                {trip.origin.city} → {trip.destination.city}
              </Text>
            </View>
            <Badge
              label={driverStatus(trip.status.toUpperCase().replace('_', ' '))}
              variant={
                trip.status === 'in_transit'
                  ? 'assigned'
                  : trip.status === 'at_pickup'
                    ? 'pending'
                    : trip.status === 'assigned'
                      ? 'chassis'
                      : 'neutral'
              }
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

        {/* 4. Shipper Facility & Site Contact Card */}
        <Card
          level={1}
          subtitle={driverCopy('SHIPPER FACILITY')}
          title={driverCopy('Pickup Location')}
          className="mb-3"
        >
          <View className="p-3 bg-surface-lowest rounded border border-outline mb-3">
            <View className="flex-row items-start">
              <Building2 size={16} color="#165B33" className="mt-0.5" />
              <View className="ml-2 flex-1">
                <Text className="text-sm font-space-bold text-on-surface">
                  {trip.origin.name}
                </Text>
                <Text className="text-xs font-work text-on-surface-variant mt-1">
                  {trip.origin.addressLine}, {trip.origin.city} -{' '}
                  {trip.origin.pincode}
                </Text>
              </View>
            </View>
          </View>

          {/* Site Contact Person */}
          <ShipmentContactCard
            kind="pickup"
            contact={tripContact(
              trip,
              'origin',
              trip.consignments?.[selectedConsignmentIndex]?.id,
            )}
          />
        </Card>

        {/* 5. Statutory Gating Feedback */}
        {!isApproved ? (
          <Card
            level={2}
            subtitle={driverCopy('STATUTORY INTERLOCK')}
            title={driverCopy('Dispatch Action Locked')}
            className="mb-3"
          >
            <View className="bg-status-pending-bg p-3 rounded border border-status-pending mb-2">
              <Text className="text-xs font-space-bold text-primary">
                {driverCopy('⚠️ DRIVER KYC REQUIRED')}
              </Text>
              <Text className="text-xs font-work text-on-surface-variant mt-1 leading-relaxed">
                {driverCopy(
                  'Complete the required driver review before seller handover. Physical arrival is recorded separately under assignment access.',
                )}
              </Text>
            </View>
            <Button
              variant="primary"
              size="md"
              title={driverCopy('COMPLETE KYC VERIFICATION →')}
              onPress={() => router.push('/(app)/kyc')}
            />
          </Card>
        ) : !isOwner ? (
          <View className="bg-status-blocked-bg p-3 rounded border border-status-blocked mb-3">
            <Text className="text-xs font-space-bold text-status-blocked">
              {driverCopy('⛔ ASSIGNMENT RESTRICTION')}
            </Text>
            <Text className="text-xs font-work text-on-surface-variant mt-1">
              {driverCopy('This trip is assigned to driver ID')}{' '}
              <Text className="font-mono-bold">{trip.driverId}</Text>
              {driverCopy(
                '. Gate arrival can only be confirmed by the designated driver.',
              )}
            </Text>
          </View>
        ) : null}

        {/* 6. Milestone Confirmation State & Action Controls */}
        <Card
          level={2}
          subtitle={driverCopy('MILESTONE RECORD')}
          title={driverCopy('Arrival and seller handover')}
          className="mb-3"
        >
          <View className="gap-3 mb-4">
            <Text>
              {isAlreadyArrived
                ? arrivalMilestone?.syncStatus === 'confirmed'
                  ? driverCopy('Physical arrival confirmed by server')
                  : driverCopy('Arrival pending sync; pickup is not authorized')
                : driverCopy(
                    'Optional check-in: record your arrival or waiting time. Verify the seller code below to continue to inspection.',
                  )}
            </Text>
            {arrivalMilestone && (
              <Text>{formatDateTime(arrivalMilestone.capturedAt)}</Text>
            )}
            <Button
              title={driverCopy('RECORD ARRIVAL / WAITING (OPTIONAL)')}
              variant="outline"
              loading={isSubmitting}
              disabled={
                !isOwner ||
                isSubmitting ||
                isAlreadyArrived ||
                readiness?.canRecordArrival !== true
              }
              onPress={async () => {
                if (!trip || isSubmitting) return;
                setIsSubmitting(true);
                try {
                  setArrivalMilestone(
                    await recordPickupArrival(
                      trip.tripId,
                      trip.consignments?.[selectedConsignmentIndex]?.id,
                    ),
                  );
                } catch (error) {
                  Alert.alert(
                    driverCopy('Arrival not recorded'),
                    error instanceof Error ? error.message : 'Please refresh.',
                  );
                } finally {
                  setIsSubmitting(false);
                }
              }}
            />
            {!selectedReadiness?.codeVerified && (
              <Button
                title={driverCopy('VIEW PRE-LOAD INSPECTION')}
                variant="outline"
                onPress={() =>
                  router.push({
                    pathname: '/(app)/trip/checklist',
                    params: {
                      tripId: trip.tripId,
                      consignmentId:
                        trip.consignments?.[selectedConsignmentIndex]?.id ||
                        trip.shipmentId,
                    },
                  })
                }
              />
            )}
            <Text>
              {driverCopy(
                'Inspection and arrival do not authorize loading or departure. Seller handover and server checks still apply.',
              )}
            </Text>
            {readinessError && (
              <Text accessibilityRole="alert">{readinessError}</Text>
            )}
            {selectedReadiness?.blockers.some(
              (b) => !b.code.startsWith('PICKUP_CODE_'),
            ) && <Text>{driverCopy('Last checked pickup requirements:')}</Text>}
            {selectedReadiness?.blockers
              .filter((b) => !b.code.startsWith('PICKUP_CODE_'))
              .map((b) => (
                <Text key={b.code}>
                  {b.responsibleRole}: {b.action}
                </Text>
              ))}
            <Button
              title={driverCopy('REVIEW E-WAY EVIDENCE')}
              variant="outline"
              onPress={() =>
                router.push({
                  pathname: '/(app)/trip/eway-bill',
                  params: { tripId: trip.tripId },
                })
              }
            />
            <Button
              title={driverCopy('REFRESH PICKUP READINESS')}
              variant="outline"
              onPress={loadTripData}
            />
          </View>
          {
            /* Pending Arrival Action with Gate Security OTP / QR Pass */
            <View className="flex-col gap-3">
              {/* Packaging Readiness Interlock */}
              {selectedReadiness?.cargoReady !== true ? (
                <View className="bg-status-pending-bg p-3.5 rounded-xl border border-[#FDE68A]">
                  <View className="flex-row items-center">
                    <Clock size={16} color="#B45309" />
                    <Text className="text-xs font-mono-bold text-[#B45309] ml-2 uppercase">
                      {selectedReadiness?.cargoReady === false
                        ? driverCopy('⏳ CARGO PACKAGING IN PROGRESS')
                        : driverCopy('CARGO READINESS UNKNOWN')}
                    </Text>
                  </View>
                  <Text className="text-xs font-work text-[#92400E] mt-2 leading-relaxed">
                    {selectedReadiness?.cargoReady === false
                      ? driverCopy(
                          'The seller has not confirmed this consignment is ready. You can record physical arrival and inspect while waiting; seller handover and loading remain blocked.',
                        )
                      : driverCopy(
                          'Refresh to confirm this consignment’s packaging and handover readiness. Missing data does not authorize loading.',
                        )}
                  </Text>
                  <TouchableOpacity
                    onPress={loadTripData}
                    activeOpacity={0.8}
                    className="mt-3 min-h-[48px] bg-primary rounded-xl flex-row items-center justify-center"
                  >
                    <RefreshCw size={14} color="#FFFFFF" />
                    <Text className="text-xs font-mono-bold text-white ml-2">
                      {driverCopy('↻ CHECK READINESS')}
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View className="bg-status-confirmed-bg p-3 rounded-xl border border-[#BBF7D0] flex-row items-center">
                  <CheckCircle2 size={15} color="#15803D" />
                  <Text className="text-[11px] font-mono-bold text-status-confirmed ml-2 uppercase">
                    {driverCopy(
                      '✓ Cargo packaging ready · handover checks still apply',
                    )}
                  </Text>
                </View>
              )}

              {/* Origin Facility Coordinator Contact */}

              {/* Multi-Consignment Selector for Pooled Trips */}
              {trip.consignments && trip.consignments.length > 1 && (
                <View className="p-3 bg-surface rounded border border-outline mb-1">
                  <Text className="text-[10px] font-mono text-on-surface-variant uppercase mb-2">
                    {driverCopy(
                      'SELECT DOCK CONSIGNMENT ({value0} OF  {value1})',
                      {
                        value0: selectedConsignmentIndex + 1,
                        value1: trip.consignments.length,
                      },
                    )}
                  </Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    className="flex-row"
                  >
                    {trip.consignments.map((c, idx) => (
                      <TouchableOpacity
                        key={c.id || idx}
                        activeOpacity={0.8}
                        onPress={() => {
                          setSelectedConsignmentIndex(idx);
                          setPickupOtp('');
                          setOtpError(undefined);
                          setArrivalMilestone(
                            trip.milestones.find(
                              (m) =>
                                m.type === 'pickup_arrival' &&
                                m.consignmentId === c.id,
                            ) || null,
                          );
                        }}
                        className={`mr-2 px-3 py-1.5 rounded border ${
                          selectedConsignmentIndex === idx
                            ? 'bg-primary border-primary'
                            : 'bg-surface-subtle border-outline'
                        }`}
                      >
                        <Text
                          className={`text-[10px] font-mono-bold ${
                            selectedConsignmentIndex === idx
                              ? 'text-white'
                              : 'text-on-surface'
                          }`}
                        >
                          {c.publicRef ||
                            driverCopy('CON-{value0}', {
                              value0: (c.id || '').slice(0, 8).toUpperCase(),
                            })}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              )}

              {selectedReadiness?.codeVerified ? (
                <View>
                  <Text>
                    {driverCopy(
                      'Seller pickup code verified. Continue to pre-load inspection; loading checks still apply.',
                    )}
                  </Text>
                  <Button
                    title={driverCopy('CONTINUE TO PRE-LOAD INSPECTION →')}
                    disabled={isSubmitting || !isApproved || !isOwner}
                    onPress={() =>
                      router.replace({
                        pathname: '/(app)/trip/checklist',
                        params: {
                          tripId: trip.tripId,
                          consignmentId:
                            trip.consignments?.[selectedConsignmentIndex]?.id ||
                            trip.shipmentId,
                        },
                      })
                    }
                  />
                </View>
              ) : (
                <>
                  {/* QR identifies cargo; the seller code authorizes handover. */}
                  <View className="flex-row border border-outline rounded p-0.5 bg-surface-subtle">
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => setVerificationMode('qr')}
                      className={`flex-1 py-1.5 rounded flex-row items-center justify-center ${
                        verificationMode === 'qr'
                          ? 'bg-primary'
                          : 'bg-transparent'
                      }`}
                    >
                      <QrCode
                        size={13}
                        color={
                          verificationMode === 'qr' ? '#FFFFFF' : '#4B6355'
                        }
                      />
                      <Text
                        className={`text-[10px] font-mono-bold ml-1.5 ${
                          verificationMode === 'qr'
                            ? 'text-white'
                            : 'text-on-surface-variant'
                        }`}
                      >
                        {driverCopy('IDENTIFY CARGO')}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => setVerificationMode('otp')}
                      className={`flex-1 py-1.5 rounded flex-row items-center justify-center ${
                        verificationMode === 'otp'
                          ? 'bg-primary'
                          : 'bg-transparent'
                      }`}
                    >
                      <ShieldCheck
                        size={13}
                        color={
                          verificationMode === 'otp' ? '#FFFFFF' : '#4B6355'
                        }
                      />
                      <Text
                        className={`text-[10px] font-mono-bold ml-1.5 ${
                          verificationMode === 'otp'
                            ? 'text-white'
                            : 'text-on-surface-variant'
                        }`}
                      >
                        {driverCopy('SELLER PICKUP CODE')}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {verificationMode === 'qr' ? (
                    /* Mode 1: Consignment Dock QR Verification */
                    <View className="space-y-2 pt-1">
                      <Text className="text-[11px] font-work text-on-surface-variant">
                        {driverCopy(
                          'Scan or enter the consignment QR barcode from the seller gate pass or waybill:',
                        )}
                      </Text>
                      <TextInput
                        value={qrInputValue}
                        onChangeText={(val) => {
                          setQrInputValue(val);
                          if (qrError) setQrError(undefined);
                        }}
                        placeholder={driverCopy(
                          'Scan or enter a consignment code',
                        )}
                        autoCapitalize="none"
                        error={driverError(qrError)}
                        className="font-mono text-xs"
                      />

                      <Button
                        title={driverCopy('IDENTIFY CONSIGNMENT QR →')}
                        variant="primary"
                        size="lg"
                        loading={isSubmitting}
                        disabled={
                          isSubmitting ||
                          !isApproved ||
                          !isOwner ||
                          selectedReadiness?.canVerifyCode !== true
                        }
                        onPress={handleConfirmQrArrival}
                      />
                    </View>
                  ) : (
                    /* Mode 2: 6-Digit Gate OTP Input */
                    <View className="pt-1">
                      <Text className="text-xs font-work text-on-surface-variant mb-2">
                        {driverCopy(
                          'Enter the latest 6-digit pickup code provided by the seller. Verify checks this code and the current pickup requirements.',
                        )}
                      </Text>
                      <OTPInput
                        label={driverCopy(
                          'Seller pickup handover code (6 digits)',
                        )}
                        value={pickupOtp}
                        onChange={(val: string) => {
                          setPickupOtp(val);
                          if (otpError) setOtpError(undefined);
                        }}
                        error={driverError(otpError)}
                        length={6}
                      />

                      <Button
                        title={driverCopy('VERIFY SELLER CODE & CONTINUE →')}
                        variant="primary"
                        size="lg"
                        loading={isSubmitting}
                        disabled={
                          isSubmitting ||
                          !isApproved ||
                          !isOwner ||
                          !/^\d{6}$/.test(pickupOtp.trim())
                        }
                        onPress={handleVerifySellerCode}
                      />
                    </View>
                  )}
                </>
              )}
            </View>
          }
        </Card>
      </ScrollView>
    </ScreenWrapper>
  );
}
