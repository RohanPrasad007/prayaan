import { tripContact } from '@/src/services/shipmentContact';
import {
  scopeDeliveryTrip,
  deliveryHandoverVerified,
  deliveryReceiptComplete,
} from '@/src/services/deliveryScope';
import { useMeasurementSession } from '@/src/hooks/useMeasurementSession';
import { Text } from '@/src/i18n/NativeText';
import { driverError, driverCopy, useAppLanguage } from '@/src/i18n/copy';

import { TripContactCard } from '@/src/components/trip/ShipmentContactCard';
import React, { useState, useCallback, useRef } from 'react';
import { View, ScrollView, Alert } from 'react-native';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { ShieldCheck, CheckCircle2, Info } from 'lucide-react-native';
import {
  ScreenWrapper,
  Header,
  Card,
  Badge,
  Button,
  OTPInput,
  LoadingIndicator,
  ErrorState,
} from '@/src/components';
import {
  tripRepository,
  shipmentRepository,
  evidenceRepository,
} from '@/src/repositories';
import { useAuthStore } from '@/src/stores/useAuthStore';
import type { Trip, Shipment } from '@/src/models';

export default function DeliveryOTPScreen() {
  const { tripId, consignmentId } = useLocalSearchParams<{
    tripId?: string;
    consignmentId?: string;
  }>();
  const driverId = useAuthStore((s) => s.driver?.driverId);
  return <DeliveryOTPForm key={`${driverId}:${tripId}:${consignmentId}`} />;
}
function DeliveryOTPForm() {
  useAppLanguage();

  const { tripId, consignmentId } = useLocalSearchParams<{
    tripId?: string;
    consignmentId?: string;
  }>();
  const { assertCurrent, isCurrent } = useMeasurementSession();
  const [verified, setVerified] = useState(false);
  const [receiptComplete, setReceiptComplete] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const router = useRouter();

  const driver = useAuthStore((s) => s.driver);
  const resolutionStatus = useAuthStore((s) => s.resolutionStatus);
  const isApproved = driver?.kycStatus === 'approved';

  const [trip, setTrip] = useState<Trip | null>(null);
  const [shipment, setShipment] = useState<Shipment | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isVerifying, setIsVerifying] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // OTP Form State
  const [otpValue, setOtpValue] = useState<string>('');
  const [otpError, setOtpError] = useState<string | undefined>(undefined);
  const [evidenceIds, setEvidenceIds] = useState<string[]>([]);
  const [recovery, setRecovery] = useState<'proof' | 'code' | 'status' | null>(
    null,
  );
  const verificationLock = useRef(false);

  const generationRef = useRef(0);
  const loadData = useCallback(async () => {
    const generation = ++generationRef.current;
    const assertLoad = () => {
      assertCurrent();
      if (generation !== generationRef.current)
        throw new Error('Delivery read superseded');
    };
    setIsLoading(true);
    setError(null);
    try {
      assertLoad();
      if (resolutionStatus === 'idle') {
        await useAuthStore.getState().resolveSession();
      }

      let targetTrip: Trip | null = null;
      if (tripId) {
        const tripRes = await tripRepository.getTripById(tripId);
        if (!tripRes.success || !tripRes.data)
          throw new Error(
            'Selected trip is unavailable. Refresh or contact your fleet operator.',
          );
        if (tripRes.success && tripRes.data) {
          targetTrip = tripRes.data;
        }
      }

      assertLoad();
      if (!targetTrip)
        throw new Error('Open delivery verification from its assigned trip.');
      targetTrip = scopeDeliveryTrip(targetTrip, consignmentId);
      if (targetTrip.hasPooledRoute) {
        setRedirecting(true);
        router.replace({
          pathname: '/(app)/trip/pooled',
          params: { tripId: targetTrip.tripId },
        });
        return;
      }
      setVerified(deliveryHandoverVerified(targetTrip));
      setReceiptComplete(deliveryReceiptComplete(targetTrip));
      setTrip(targetTrip);

      // Load Shipment Details
      const shpRes = await shipmentRepository.getShipmentById(
        targetTrip.shipmentId,
      );
      assertLoad();
      if (!shpRes.success) throw new Error(shpRes.error.message);
      if (shpRes.success && shpRes.data) {
        setShipment(shpRes.data);
      }

      // Collect evidence IDs for this delivery
      const evdRes = await evidenceRepository.getEvidenceByTrip(
        targetTrip.tripId,
        'delivery',
      );
      assertLoad();
      if (!evdRes.success) throw new Error(evdRes.error.message);
      if (evdRes.success) {
        setEvidenceIds(
          evdRes.data
            .filter(
              (e) =>
                e.syncStatus === 'confirmed' &&
                (e.consignmentId === targetTrip!.shipmentId ||
                  (!e.consignmentId && targetTrip!.consignments?.length === 1)),
            )
            .map((e) => e.evidenceId),
        );
      }
    } catch (err: any) {
      if (isCurrent() && generation === generationRef.current)
        setError(err?.message || 'Failed to load delivery OTP context.');
    } finally {
      if (isCurrent() && generation === generationRef.current)
        setIsLoading(false);
    }
  }, [
    tripId,
    consignmentId,
    resolutionStatus,
    assertCurrent,
    isCurrent,
    router,
  ]);

  useFocusEffect(
    useCallback(() => {
      void loadData();
      return () => {
        generationRef.current++;
      };
    }, [loadData]),
  );

  const handleVerifyOTP = async () => {
    if (!trip || isVerifying || verified || verificationLock.current) return;

    if (otpValue.trim().length !== 6) {
      setOtpError('Please enter the full 6-digit receiver security code.');
      return;
    }

    verificationLock.current = true;
    setIsVerifying(true);
    setOtpError(undefined);
    setRecovery(null);

    try {
      assertCurrent();
      const fresh = await tripRepository.getTripById(trip.tripId);
      assertCurrent();
      if (!fresh.success || !fresh.data)
        throw new Error('Refresh this delivery before verifying its PIN.');
      const current = scopeDeliveryTrip(fresh.data, trip.shipmentId);
      if (deliveryHandoverVerified(current)) {
        setVerified(true);
        setReceiptComplete(deliveryReceiptComplete(current));
        setTrip(current);
        setOtpValue('');
        return;
      }
      if (current.hasPooledRoute) {
        router.replace({
          pathname: '/(app)/trip/pooled',
          params: { tripId: trip.tripId },
        });
        return;
      }
      const targetConsignmentId = trip.shipmentId;
      // 1. Submit receiver verification to the configured repository
      const verifyRes = await evidenceRepository.submitDeliveryVerification(
        trip.tripId,
        'otp',
        otpValue,
        evidenceIds,
        targetConsignmentId,
      );

      assertCurrent();
      if (!verifyRes.success) {
        setOtpError(verifyRes.error.message);
        setRecovery(
          [
            'DELIVERY_PROOF_MISMATCH',
            'DELIVERY_EVIDENCE_NOT_READY',
            'DELIVERY_EVIDENCE_MISSING',
          ].includes(verifyRes.error.code)
            ? 'proof'
            : verifyRes.error.code === 'INVALID_DELIVERY_CODE'
              ? 'code'
              : 'status',
        );
        setIsVerifying(false);
        return;
      }

      if (verifyRes.data.deliveryComplete !== true)
        throw new Error(
          'Delivery completion was not confirmed. Refresh the exact delivery before retrying.',
        );
      setVerified(true);
      setReceiptComplete(true);
      setOtpValue('');
      Alert.alert(
        driverCopy('Delivery complete'),
        driverCopy(
          'Goods received. This delivery is complete; no additional Buyer confirmation is required.',
        ),
        [
          {
            text: driverCopy('View Trip'),
            onPress: () =>
              router.replace({
                pathname: '/(app)/trip/active',
                params: { tripId: trip.tripId },
              }),
          },
        ],
      );
      return;
    } catch (err: any) {
      if (isCurrent()) {
        setOtpError(err?.message || 'Failed to verify receiver OTP.');
        setRecovery('status');
      }
    } finally {
      verificationLock.current = false;
      if (isCurrent()) setIsVerifying(false);
    }
  };

  if (redirecting)
    return (
      <ScreenWrapper>
        <Text>
          {driverCopy('Opening this trip’s per-Buyer delivery steps…')}
        </Text>
      </ScreenWrapper>
    );
  if (!isLoading && !error && verified && trip)
    return (
      <ScreenWrapper>
        <Header
          title={
            receiptComplete
              ? driverCopy('Delivery complete')
              : driverCopy('Handover verified')
          }
        />
        <Text>
          {shipment?.publicRef || trip.shipmentId} ·{' '}
          {trip.destination.addressLine || trip.destination.city}
        </Text>
        <Text>
          {driverCopy(
            receiptComplete
              ? 'Goods received. This delivery is complete; no additional Buyer confirmation is required.'
              : 'This Buyer’s PIN was verified earlier, but final receipt needs reviewed reconciliation. Do not request another PIN or upload the saved proof again.',
          )}
        </Text>
        <Button
          title={driverCopy('VIEW DELIVERY SUMMARY')}
          onPress={() =>
            router.replace({
              pathname: '/(app)/trip/summary',
              params: { tripId: trip.tripId, consignmentId: trip.shipmentId },
            })
          }
        />
      </ScreenWrapper>
    );
  if (isLoading) {
    return (
      <ScreenWrapper>
        <Header
          title={driverCopy('Delivery Verification')}
          showBack
          onBack={() => router.back()}
        />
        <View className="flex-1 justify-center items-center p-6">
          <LoadingIndicator
            label={driverCopy('Loading receiver OTP verification challenge...')}
          />
        </View>
      </ScreenWrapper>
    );
  }

  if (error || !trip || !shipment) {
    return (
      <ScreenWrapper>
        <Header
          title={driverCopy('Delivery Verification')}
          showBack
          onBack={() => router.back()}
        />
        <View className="flex-1 p-4 justify-center">
          <ErrorState
            message={driverError(
              error || driverCopy('Trip verification context not found.'),
            )}
            onRetry={loadData}
          />
        </View>
      </ScreenWrapper>
    );
  }

  const isOwner = trip.driverId === driver?.driverId;
  const isAlreadyDelivered = trip.status === 'delivered';
  const deliveryGate =
    tripContact(trip, 'destination', trip.shipmentId) ||
    ((trip.consignments?.length || 0) <= 1 ? trip.destination : undefined);
  const openEvidence = () =>
    router.push({
      pathname: '/(app)/trip/evidence',
      params: { tripId: trip.tripId, consignmentId: trip.shipmentId },
    });

  return (
    <ScreenWrapper
      scrollable={false}
      header={
        <Header
          title={driverCopy('Delivery Verification')}
          subtitle={shipment.publicRef || shipment.orderReference}
          showBack
          onBack={() => router.back()}
          rightAction={
            isAlreadyDelivered ? (
              <Badge
                label={driverCopy('DELIVERED')}
                variant="confirmed"
                size="sm"
              />
            ) : (
              <Badge
                label={driverCopy('RECEIVER OTP')}
                variant="assigned"
                size="sm"
              />
            )
          }
        />
      }
    >
      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingBottom: 50,
          width: '100%',
          maxWidth: 720,
          alignSelf: 'center',
        }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Receiver Security Code Notice */}
        <View className="bg-surface-subtle p-3.5 rounded-lg border border-outline mb-3">
          <View className="flex-row items-center">
            <Info size={14} color="#B45309" />
            <Text className="text-[11px] font-mono-bold text-primary ml-1.5 uppercase">
              {driverCopy('RECEIVER DELIVERY HANDOFF')}
            </Text>
          </View>
          <Text className="text-xs font-work text-on-surface-variant mt-1.5 leading-relaxed">
            {driverCopy(
              'Request the 6-digit verification code from the receiver upon physical handover of unloaded cargo at the destination dock.',
            )}
          </Text>
        </View>

        {/* 2. Destination Dock & Contact Card */}
        <Card level={2} className="mb-3">
          <View className="pb-3 border-b border-outline">
            <Text className="text-[10px] font-mono text-on-surface-variant uppercase tracking-wider">
              {driverCopy('CONSIGNEE DESTINATION')}
            </Text>
            <Text className="text-sm font-space-bold text-on-surface mt-0.5">
              {deliveryGate?.name ||
                deliveryGate?.city ||
                driverCopy('Address unavailable')}
            </Text>
            <Text className="text-xs font-work text-on-surface-variant mt-0.5">
              {deliveryGate?.addressLine || driverCopy('Address unavailable')}
            </Text>
          </View>

          <Text>{shipment.publicRef || trip.shipmentId}</Text>
          <TripContactCard
            trip={trip}
            kind="delivery"
            consignmentId={trip.shipmentId}
          />
        </Card>

        {/* 3. Receiver OTP Entry Card */}
        <Card
          level={1}
          title={driverCopy('Enter this Buyer’s delivery PIN')}
          className="mb-3"
        >
          <Text className="text-xs font-work text-on-surface-variant mb-4 leading-relaxed">
            {driverCopy(
              'Ask the authorized delivery-code recipient for the 6-digit code. The call contact may be a different person.',
            )}
          </Text>

          <View className="py-2 mb-2">
            <OTPInput
              length={6}
              pasteEnabled
              accessibilityLabel={driverCopy('Buyer delivery PIN')}
              disabled={isVerifying || !isApproved || !isOwner}
              value={otpValue}
              onChange={(val) => {
                setOtpValue(val);
                if (otpError) setOtpError(undefined);
                setRecovery(null);
              }}
              error={driverError(otpError)}
            />
          </View>

          {recovery ? (
            <View className="gap-2 mb-3">
              <Text
                accessibilityLiveRegion="polite"
                className="font-work text-sm"
              >
                {driverCopy(
                  recovery === 'proof'
                    ? 'Check this delivery’s saved proof before retrying the PIN.'
                    : recovery === 'code'
                      ? 'Ask this Buyer for the current PIN for this exact delivery. Check all six digits.'
                      : 'The outcome may be unconfirmed. Refresh this delivery’s status before retrying.',
                )}
              </Text>
              <Button
                title={driverCopy('Check delivery status')}
                variant="outline"
                disabled={isVerifying}
                onPress={loadData}
              />
            </View>
          ) : null}
          {isAlreadyDelivered ? (
            <View className="bg-status-confirmed-bg p-3 rounded border border-status-confirmed flex-row items-center mt-2">
              <CheckCircle2 size={16} color="#15803D" />
              <Text className="text-xs font-space-bold text-status-confirmed ml-2">
                {driverCopy('DELIVERY ALREADY VERIFIED & DELIVERED')}
              </Text>
            </View>
          ) : (
            <View className="mt-4 flex-col gap-2.5">
              <Button
                title={driverCopy('VERIFY RECEIVER OTP →')}
                variant="primary"
                size="lg"
                loading={isVerifying}
                disabled={
                  isVerifying ||
                  otpValue.length !== 6 ||
                  !isApproved ||
                  !isOwner
                }
                onPress={handleVerifyOTP}
              />

              <Button
                title={driverCopy('VIEW DELIVERY EVIDENCE SUMMARY')}
                variant="outline"
                size="md"
                onPress={openEvidence}
              />
            </View>
          )}
        </Card>

        {/* 4. Statutory & Assignment Gating */}
        {!isApproved ? (
          <View className="bg-status-pending-bg p-3 rounded border border-status-pending mb-3">
            <Text className="text-xs font-space-bold text-primary">
              {driverCopy('⚠️ DRIVER KYC REQUIRED')}
            </Text>
            <Text className="text-xs font-work text-on-surface-variant mt-1">
              {driverCopy(
                'Your driver identity documents are under review. OTP verification cannot be confirmed until your account is approved.',
              )}
            </Text>
          </View>
        ) : !isOwner ? (
          <View className="bg-status-blocked-bg p-3 rounded border border-status-blocked mb-3">
            <Text className="text-xs font-space-bold text-status-blocked">
              {driverCopy('⛔ ASSIGNMENT RESTRICTION')}
            </Text>
            <Text className="text-xs font-work text-on-surface-variant mt-1">
              {driverCopy('This trip is assigned to driver')}{' '}
              <Text className="font-mono-bold">{trip.driverId}</Text>
              {driverCopy(
                '. Only the designated driver can confirm delivery verification.',
              )}
            </Text>
          </View>
        ) : null}

        {/* 5. Production Protocol Footer */}
        <View className="p-3 bg-surface-lowest rounded border border-outline">
          <View className="flex-row items-center">
            <ShieldCheck size={14} color="#4B6355" />
            <Text className="text-[10px] font-mono-bold text-on-surface-variant uppercase ml-1.5 ">
              {driverCopy('SECURITY AUDIT PROTOCOL')}
            </Text>
          </View>
          <Text className="text-[11px] font-work text-on-surface-variant mt-1 leading-relaxed">
            {driverCopy(
              'Successful Driver verification of this Buyer’s PIN confirms goods received and completes this exact delivery. Other deliveries and payment remain separate.',
            )}
          </Text>
        </View>
      </ScrollView>
    </ScreenWrapper>
  );
}
