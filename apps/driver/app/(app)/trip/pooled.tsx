import { Text } from '@/src/i18n/NativeText';
import { driverError, driverCopy, useAppLanguage } from '@/src/i18n/copy';

import { recordPickupArrival } from '@/src/services/api/pickupReadiness';
import { mapStopAddress } from '@/src/services/api/stopAddress';
import React, { useCallback, useRef, useState } from 'react';
import {
  View,
  ScrollView,
  Alert,
  AppState,
  TouchableOpacity,
} from 'react-native';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import {
  ScreenWrapper,
  Header,
  Card,
  Button,
  OTPInput,
  Badge,
} from '@/src/components';
import { useAuthStore } from '@/src/stores/useAuthStore';
import {
  getPoolExecution,
  completePoolStop,
  type PoolExecution,
} from '@/src/services/api/poolExecution';
import {
  mobileApi,
  generateIdempotencyKey,
} from '@/src/services/api/apiClient';
import { useMeasurementSession } from '@/src/hooks/useMeasurementSession';
import { refreshTripLocationWithPermission } from '@/src/services/refreshTripLocation';
import { LocationService } from '@/src/services/locationService';
import { tripRepository } from '@/src/repositories';
export default function PooledTripScreen() {
  useAppLanguage();

  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const driverId = useAuthStore((s) => s.driver?.driverId);
  return (
    <PooledTrip
      key={driverCopy('{value0}:{value1}', {
        value0: driverId,
        value1: tripId,
      })}
      tripId={tripId}
    />
  );
}
function PooledTrip({ tripId }: { tripId: string }) {
  useAppLanguage();

  const router = useRouter(),
    { assertCurrent, isCurrent } = useMeasurementSession();
  const [execution, setExecution] = useState<PoolExecution | null>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [pickupCode, setPickupCode] = useState({
      stopId: '',
      version: 0,
      value: '',
    }),
    [receiver, setReceiver] = useState(''),
    [confirmedReceipts, setConfirmedReceipts] = useState<Set<string>>(
      new Set(),
    ),
    [receiverCode, setReceiverCode] = useState({
      consignmentId: '',
      value: '',
    }),
    [receiverFailure, setReceiverFailure] = useState({
      consignmentId: '',
      message: '',
    });
  const [showCompleted, setShowCompleted] = useState(false);
  const lock = useRef(false),
    attempt = useRef<{ body: string; key: string } | null>(null);
  const loadGeneration = useRef(0);
  const load = useCallback(async () => {
    const generation = ++loadGeneration.current;
    try {
      assertCurrent();
      const next = await getPoolExecution(tripId);
      assertCurrent();
      if (generation !== loadGeneration.current) return;
      setExecution(next);
      setError(next ? '' : 'This trip has no active pooling revision.');
    } catch (e) {
      if (isCurrent() && generation === loadGeneration.current)
        setError(e instanceof Error ? e.message : 'Could not load route');
    }
  }, [tripId, assertCurrent, isCurrent]);
  useFocusEffect(
    useCallback(() => {
      void load();
      const timer = setInterval(() => {
        if (AppState.currentState === 'active') void load();
      }, 15000);
      return () => {
        clearInterval(timer);
        loadGeneration.current++;
      };
    }, [load]),
  );
  const run = async (work: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      assertCurrent();
      await work();
    } catch (e) {
      if (isCurrent())
        setError(e instanceof Error ? e.message : 'Stop action failed');
    } finally {
      lock.current = false;
      if (isCurrent()) setBusy(false);
    }
  };
  const stop = execution?.nextStop,
    consignmentId =
      stop?.pickupConsignmentIds[0] ||
      stop?.dropConsignmentIds[0] ||
      stop?.partialDropConsignmentIds?.[0];
  const pickupCargo = execution?.consignments.find(
    (c) => c.id === consignmentId,
  );
  const pickupBlocked =
    execution?.waiting === true || pickupCargo?.is_cargo_ready === false;
  const pickupVerified = pickupCargo?.pickupCodeVerified === true;
  const loadRecorded = !!pickupCargo?.pickupLoadStatus;
  const loadSaved =
    pickupCargo?.pickupEvidenceSaved === true &&
    !!pickupCargo?.pickupLoadStatus;
  const pickupReview = pickupCargo?.pickupLoadStatus === 'REVIEW_REQUIRED';
  const pickupCanComplete =
    pickupVerified &&
    loadSaved &&
    ['RECORDED', 'RESOLVED'].includes(pickupCargo?.pickupLoadStatus ?? '');
  const otp =
    pickupCode.stopId === stop?.id &&
    pickupCode.version === execution?.tripVersion
      ? pickupCode.value
      : '';
  const setOtp = (value: string) =>
    setPickupCode({
      stopId: stop?.id || '',
      version: execution?.tripVersion || 0,
      value,
    });
  const verifyPickup = () =>
    run(async () => {
      if (pickupVerified) return;
      if (pickupBlocked)
        throw new Error(
          'The seller has not confirmed this consignment is ready. You can record physical arrival and inspect while waiting; seller handover and loading remain blocked.',
        );
      if (!consignmentId || !/^\d{6}$/.test(otp))
        throw new Error('Enter this seller’s six-digit pickup code.');
      const fresh = await getPoolExecution(tripId);
      assertCurrent();
      if (
        fresh?.tripVersion !== execution?.tripVersion ||
        fresh?.nextStop?.id !== stop?.id ||
        fresh?.waiting
      ) {
        await load();
        throw new Error(
          'Refresh the route and complete the current stop before this cargo action',
        );
      }
      // A previous response may have been lost. Trust the refreshed server state
      // rather than consuming/requesting a second code for this same pickup.
      if (
        fresh.consignments.find((c) => c.id === consignmentId)
          ?.pickupCodeVerified === true
      ) {
        setExecution(fresh);
        setOtp('');
        return;
      }
      await mobileApi.post(
        `/api/v1/driver/trips/${tripId}/consignments/${consignmentId}/verify-pickup-otp`,
        { otp },
        { idempotencyKey: generateIdempotencyKey('pool-pickup') },
      );
      assertCurrent();
      setOtp('');
      Alert.alert(
        driverCopy('Seller code verified'),
        driverCopy(
          'Record the load quantities and evidence, then complete this pickup stop.',
        ),
      );
      await load();
    });
  const depart = () =>
    run(async () => {
      if (!stop || !execution) return;
      if (pickupBlocked)
        throw new Error(
          'The seller has not confirmed this consignment is ready. You can record physical arrival and inspect while waiting; seller handover and loading remain blocked.',
        );
      const body = JSON.stringify({
        stopId: stop.id,
        version: execution.tripVersion,
      });
      if (attempt.current?.body !== body)
        attempt.current = { body, key: generateIdempotencyKey('pool-stop') };
      await completePoolStop(
        tripId,
        stop.id,
        execution.tripVersion,
        undefined,
        attempt.current.key,
      );
      assertCurrent();
      await load();
    });
  const pendingReceivers =
    execution?.consignments.filter(
      (c) =>
        c.status === 'DELIVERY_PENDING_CONFIRMATION' &&
        !c.receiptVerifiedAt &&
        !confirmedReceipts.has(c.id) &&
        !execution?.stops.some((s) => s.splitDrop?.consignmentId === c.id),
    ) || [];
  const selectedReceiver =
    pendingReceivers.find((c) => c.id === receiver) ||
    (pendingReceivers.length === 1 ? pendingReceivers[0] : undefined);
  // Bind code input to its cargo, including when a refresh changes selection.
  const receiverOtp =
    receiverCode.consignmentId === selectedReceiver?.id
      ? receiverCode.value
      : '';
  const receiverError =
    receiverFailure.consignmentId === selectedReceiver?.id
      ? receiverFailure.message
      : '';
  const receiverHint = !selectedReceiver
    ? 'Choose the delivery below before entering its buyer’s code.'
    : selectedReceiver.receiptReady !== true
      ? 'Save this order’s quantities, cargo photo and signed proof, and resolve measurement reviews before entering its receipt code.'
      : !selectedReceiver.deliveryEvidenceId
        ? 'Delivery proof is unavailable. Refresh the route before verifying this order.'
        : !/^\d{6}$/.test(receiverOtp)
          ? 'Enter the buyer’s six-digit delivery code to enable verification.'
          : '';
  const receiverDestination = (id: string) => {
    const address = execution?.stops.find((s) =>
      s.dropConsignmentIds.includes(id),
    )?.address;
    return address?.city || address?.address || 'Booked delivery gate';
  };
  const verifyReceiver = () =>
    run(async () => {
      setReceiverFailure({ consignmentId: '', message: '' });
      if (receiverHint || !selectedReceiver?.deliveryEvidenceId) {
        setReceiverFailure({
          consignmentId: selectedReceiver?.id || '',
          message: receiverHint || 'Choose a submitted delivery.',
        });
        return;
      }
      try {
        const fresh = await getPoolExecution(tripId);
        assertCurrent();
        const current = fresh?.consignments.find(
          (c) => c.id === selectedReceiver.id,
        );
        if (!fresh || !current)
          throw new Error(
            'Refresh this Buyer’s delivery before verifying its PIN.',
          );
        setExecution(fresh);
        if (current.receiptVerifiedAt) {
          setReceiverCode({ consignmentId: '', value: '' });
          return;
        }
        if (
          current.receiptReady !== true ||
          current.deliveryEvidenceId !== selectedReceiver.deliveryEvidenceId
        )
          throw new Error(
            'This delivery proof changed. Refresh this Buyer before verifying its PIN.',
          );
        const receipt = await mobileApi.post<any>(
          `/api/v1/driver/trips/${tripId}/consignments/${selectedReceiver.id}/verify-delivery-otp`,
          { otp: receiverOtp, evidenceId: selectedReceiver.deliveryEvidenceId },
          { idempotencyKey: generateIdempotencyKey('pool-receiver') },
        );
        assertCurrent();
        if (
          receipt?.tripId !== tripId ||
          receipt.consignmentId !== selectedReceiver.id ||
          receipt.consignmentStatus !== 'DELIVERED' ||
          receipt.codeVerified !== true ||
          receipt.buyerSignoffRequired !== false ||
          receipt.proofOfDeliveryId !== selectedReceiver.deliveryEvidenceId
        )
          throw new Error(
            'Delivery completion was not confirmed for this exact receipt. Refresh before retrying.',
          );
        setConfirmedReceipts(
          (previous) => new Set([...previous, selectedReceiver.id]),
        );
        setReceiverCode({ consignmentId: '', value: '' });
        Alert.alert(
          driverCopy('Delivery complete'),
          driverCopy(
            'Goods received. This delivery is complete; no additional Buyer confirmation is required.',
          ),
        );
        await load();
      } catch (e) {
        if (isCurrent())
          setReceiverFailure({
            consignmentId: selectedReceiver.id,
            message:
              e instanceof Error
                ? e.message
                : 'Could not verify this buyer’s code.',
          });
      }
    });
  const gps = () =>
    run(async () => {
      const outcome = await refreshTripLocationWithPermission(tripId, {
        checkPermission: () => LocationService.checkPermission(),
        requestPermission: () => LocationService.requestForegroundPermission(),
        capture: (id) => LocationService.getCurrentPosition(id),
        record: (point) => tripRepository.recordLocation(point),
      });
      assertCurrent();
      if (outcome.error) throw new Error(outcome.error.message);
      Alert.alert(
        outcome.queued ? 'GPS queued' : 'GPS uploaded',
        outcome.queued
          ? 'Reconnect before Fleet can match this position.'
          : 'Fleet can now assess on-route pickups.',
      );
    });
  return (
    <ScreenWrapper
      scrollable={false}
      header={
        <Header
          title={driverCopy('Pooled route')}
          showBack
          onBack={() => router.back()}
        />
      }
    >
      <ScrollView
        contentContainerStyle={{
          padding: 16,
          gap: 16,
          paddingBottom: 48,
          width: '100%',
          maxWidth: 720,
          alignSelf: 'center',
        }}
      >
        <Text className="text-xs font-mono text-primary">
          {driverCopy('Fleet-approved route · {value0} · revision  {value1}', {
            value0: execution?.tripStatus || driverCopy('Loading'),
            value1: execution?.tripVersion || '—',
          })}
        </Text>
        <Button
          title={driverCopy('REFRESH CURRENT ROUTE')}
          variant="outline"
          onPress={() => void load()}
          disabled={busy}
        />
        {error ? (
          <Text
            accessibilityRole="alert"
            className="text-sm font-work text-error"
          >
            {driverError(error)}
          </Text>
        ) : null}
        {stop && !stop.splitDropId && consignmentId && (
          <Card
            level={2}
            subtitle={driverCopy('NEXT STOP')}
            title={
              stop.kind === 'PICKUP'
                ? driverCopy('Seller pickup')
                : driverCopy('Buyer delivery')
            }
            headerRight={
              <Badge label={driverCopy('NEXT')} variant="assigned" size="sm" />
            }
          >
            <View className="gap-3">
              <Text className="text-lg font-space-bold text-on-surface">
                {stop.address.city || driverCopy('Booked gate')}
              </Text>
              <Text className="text-sm font-work text-on-surface">
                {stop.address.address || driverCopy('Booked gate')}
              </Text>
              <Text className="text-sm font-work-bold text-primary">
                {pickupCargo?.public_ref || consignmentId}
              </Text>
              <Button
                title={driverCopy('NAVIGATE TO THIS GATE')}
                variant="outline"
                disabled={busy}
                onPress={() =>
                  void run(async () => {
                    const result = await LocationService.openExternalNavigation(
                      mapStopAddress(stop.address),
                    );
                    assertCurrent();
                    if (!result.success) throw new Error(result.error.message);
                  })
                }
              />
              {stop.kind === 'PICKUP' ? (
                <>
                  <View className="rounded-xl bg-surface-container p-3 gap-1">
                    <Text className="text-sm font-work">
                      {driverCopy(
                        pickupVerified
                          ? 'Seller pickup PIN verified'
                          : 'Seller PIN pending',
                      )}
                    </Text>
                    <Text className="text-sm font-work">
                      {driverCopy(
                        loadSaved
                          ? 'Load quantities and photos saved'
                          : 'Load evidence pending',
                      )}
                    </Text>
                  </View>
                  {pickupCargo?.pickupState &&
                    [
                      'SCHEDULED_AWAITING_READINESS',
                      'DELAYED_AWAITING_READINESS',
                    ].includes(pickupCargo.pickupState) &&
                    !pickupCargo.is_cargo_ready && (
                      <Text className="text-sm font-work text-on-surface-variant">
                        {driverCopy('Cargo status: {value0}', {
                          value0: driverError(
                            pickupCargo.pickupState ===
                              'SCHEDULED_AWAITING_READINESS'
                              ? 'SCHEDULED · SELLER READINESS PENDING'
                              : 'DELAYED · SELLER READINESS PENDING',
                          ),
                        })}
                      </Text>
                    )}
                  {pickupCargo?.target_pickup_at && !pickupVerified && (
                    <Text className="text-xs font-work text-on-surface-variant">
                      {driverCopy(
                        'Planned pickup target: {value0} · Seller readiness still required',
                        {
                          value0: new Date(
                            pickupCargo.target_pickup_at,
                          ).toLocaleString(),
                        },
                      )}
                    </Text>
                  )}
                  {pickupBlocked && (
                    <Text accessibilityRole="alert">
                      {driverCopy(
                        'The seller has not confirmed this consignment is ready. You can record physical arrival and inspect while waiting; seller handover and loading remain blocked.',
                      )}
                    </Text>
                  )}
                  {pickupCargo?.arrivedAt ? (
                    <Text>
                      {driverCopy('Physical pickup arrival recorded')}
                    </Text>
                  ) : !pickupVerified ? (
                    <Button
                      title={driverCopy('RECORD PICKUP ARRIVAL')}
                      disabled={busy}
                      onPress={() =>
                        void run(async () => {
                          await recordPickupArrival(tripId, consignmentId);
                          assertCurrent();
                          await load();
                        })
                      }
                    />
                  ) : null}

                  <Button
                    title={driverCopy(
                      loadRecorded
                        ? 'VIEW SAVED LOAD'
                        : 'INSPECT & RECORD THIS LOAD',
                    )}
                    variant="outline"
                    disabled={busy}
                    onPress={() =>
                      router.push({
                        pathname: loadRecorded
                          ? '/(app)/trip/quantity'
                          : '/(app)/trip/checklist',
                        params: {
                          tripId,
                          consignmentId,
                          ...(loadRecorded ? { poolMode: '1' } : {}),
                        },
                      })
                    }
                  />
                  {!pickupVerified && (
                    <>
                      <Text className="text-sm font-work text-on-surface-variant leading-relaxed">
                        {driverCopy(
                          'Ask this seller for their pickup code. Loading still requires ready cargo, accepted freight, payment and verified evidence.',
                        )}
                      </Text>
                      <OTPInput
                        label={driverCopy('Seller pickup code (6 digits)')}
                        accessibilityLabel={driverCopy('Seller pickup code')}
                        disabled={busy || pickupBlocked}
                        value={otp}
                        onChange={setOtp}
                      />
                      <Button
                        title={driverCopy('VERIFY THIS SELLER CODE')}
                        onPress={() => void verifyPickup()}
                        disabled={busy || pickupBlocked}
                      />
                    </>
                  )}
                  {loadRecorded && !loadSaved && (
                    <Text>
                      {driverCopy(
                        'Load quantities saved; photo evidence is pending',
                      )}
                    </Text>
                  )}
                  {pickupReview && pickupCargo?.pickupItemVariance && (
                    <Text accessibilityRole="alert">
                      {driverCopy(
                        'Saved item quantity differs from the order. Ask Fleet to review or correct the saved measurement.',
                      )}
                    </Text>
                  )}
                  {pickupReview && (
                    <Text accessibilityRole="alert">
                      {driverCopy(
                        pickupVerified
                          ? 'Fleet measurement review required. Your PIN is already verified; do not request another code. Open the saved load for details.'
                          : 'Fleet measurement review required. Open the saved load for details.',
                      )}
                    </Text>
                  )}
                  <Button
                    title={driverCopy('COMPLETE PICKUP & CONTINUE')}
                    disabled={busy || pickupBlocked || !pickupCanComplete}
                    onPress={() => void depart()}
                  />
                  <Text className="text-xs font-work text-on-surface-variant leading-relaxed">
                    {driverCopy(
                      'Complete only after measured quantities are confirmed and any Fleet review is resolved.',
                    )}
                  </Text>
                </>
              ) : (
                <>
                  <Text className="text-sm font-work text-on-surface-variant leading-relaxed">
                    {driverCopy(
                      'Unload only this order. Other cargo stays onboard. Record quantities and a separate signed delivery proof. After submission, verify this receiver’s code above before continuing.',
                    )}
                  </Text>
                  <Button
                    title={driverCopy('RECORD THIS DELIVERY & PROOF')}
                    disabled={
                      busy ||
                      execution?.consignments.find(
                        (c) => c.id === consignmentId,
                      )?.status === 'DELIVERY_PENDING_CONFIRMATION'
                    }
                    onPress={() =>
                      router.push({
                        pathname: '/(app)/trip/evidence',
                        params: { tripId, consignmentId, poolMode: '1' },
                      })
                    }
                  />
                </>
              )}
            </View>
          </Card>
        )}
        <Button
          title={driverCopy('UPDATE DRIVER GPS')}
          variant="outline"
          onPress={() => void gps()}
          disabled={busy}
        />
        {pendingReceivers.length > 0 && (
          <Card
            level={2}
            subtitle={driverCopy('BUYER HANDOVER')}
            title={driverCopy('Verify buyer delivery code')}
          >
            <View className="gap-3">
              <Text className="text-sm font-work text-on-surface-variant leading-relaxed">
                {driverCopy(
                  'Quantities and both delivery photos must be saved before this buyer’s code can confirm receipt. This code does not unlock unloading.',
                )}
              </Text>
              {pendingReceivers.length > 1 && (
                <View className="gap-2">
                  <Text className="text-sm font-space-bold text-on-surface">
                    {driverCopy('Choose the delivery to verify')}
                  </Text>
                  {pendingReceivers.map((c) => (
                    <Button
                      key={c.id}
                      title={driverCopy('{value0} · {value1} · {value2}', {
                        value0:
                          selectedReceiver?.id === c.id
                            ? driverCopy('✓ SELECTED')
                            : driverCopy('SELECT'),
                        value1: receiverDestination(c.id),
                        value2: c.public_ref,
                      })}
                      variant={
                        selectedReceiver?.id === c.id ? 'primary' : 'outline'
                      }
                      onPress={() => {
                        if (selectedReceiver?.id !== c.id)
                          setReceiverCode({ consignmentId: c.id, value: '' });
                        setReceiver(c.id);
                        setReceiverFailure({ consignmentId: '', message: '' });
                      }}
                      disabled={busy}
                    />
                  ))}
                </View>
              )}
              {selectedReceiver && (
                <View className="rounded-xl border border-primary bg-surface-low p-3 gap-1">
                  <Text className="text-xs font-mono-bold text-primary">
                    {pendingReceivers.length === 1
                      ? driverCopy('✓ Delivery selected automatically')
                      : driverCopy('✓ Selected delivery')}
                  </Text>
                  <Text className="text-base font-space-bold text-on-surface">
                    {receiverDestination(selectedReceiver.id)}
                  </Text>
                  <Text
                    accessibilityLabel={driverCopy(
                      'Selected delivery reference',
                    )}
                    className="text-xs font-mono text-on-surface-variant"
                  >
                    {selectedReceiver.public_ref}
                  </Text>
                </View>
              )}
              <OTPInput
                label={driverCopy('Buyer delivery code (6 digits)')}
                accessibilityLabel={driverCopy('Receiver handover code')}
                disabled={
                  busy ||
                  !selectedReceiver ||
                  !selectedReceiver.deliveryEvidenceId ||
                  selectedReceiver.receiptReady !== true
                }
                value={receiverOtp}
                onChange={(value) => {
                  setReceiverCode({
                    consignmentId: selectedReceiver?.id || '',
                    value,
                  });
                  setReceiverFailure({ consignmentId: '', message: '' });
                }}
              />
              {receiverError ? (
                <Text
                  accessibilityRole="alert"
                  className="text-sm font-work text-error"
                >
                  {receiverError}
                </Text>
              ) : receiverHint ? (
                <Text className="text-sm font-work text-on-surface-variant">
                  {receiverHint}
                </Text>
              ) : null}
              <Button
                title={driverCopy('VERIFY BUYER DELIVERY CODE')}
                onPress={() => void verifyReceiver()}
                disabled={busy || !!receiverHint}
              />
              <Text className="text-xs font-work text-on-surface-variant leading-relaxed">
                {driverCopy(
                  'This code applies only to the delivery shown above. Other orders stay separate.',
                )}
              </Text>
            </View>
          </Card>
        )}
        {execution?.consignments
          .filter(
            (c) =>
              confirmedReceipts.has(c.id) ||
              (c.status !== 'DELIVERED' &&
                !confirmedReceipts.has(c.id) &&
                Boolean(c.receiptVerifiedAt)) ||
              (showCompleted &&
                (confirmedReceipts.has(c.id) || c.status === 'DELIVERED')),
          )
          .map((c) => (
            <Card
              key={driverCopy('receipt-{value0}', { value0: c.id })}
              level={2}
              subtitle={driverCopy('BUYER RECEIPT')}
              title={receiverDestination(c.id)}
              headerRight={
                <Badge
                  label={driverCopy('VERIFIED')}
                  variant="confirmed"
                  size="sm"
                />
              }
            >
              <Text className="text-sm font-space-bold text-primary">
                {c.status === 'DELIVERED' || confirmedReceipts.has(c.id)
                  ? driverCopy('DELIVERY COMPLETE')
                  : driverCopy('PIN VERIFIED · RECEIPT REVIEW REQUIRED')}
              </Text>
              <Text className="text-xs font-mono text-on-surface-variant">
                {c.public_ref}
              </Text>
              <Text className="text-sm font-work text-on-surface-variant leading-relaxed">
                {driverCopy(
                  'Delivery quantities and photos are already saved.  {value0}',
                  {
                    value0:
                      c.status === 'DELIVERED' || confirmedReceipts.has(c.id)
                        ? driverCopy(
                            'Goods received. This delivery is complete; no additional Buyer confirmation is required.',
                          )
                        : driverCopy(
                            'This Buyer’s PIN was verified earlier, but final receipt needs reviewed reconciliation. Do not request another PIN or upload the saved proof again.',
                          ),
                  },
                )}
              </Text>
              <Button
                title={driverCopy('VIEW DELIVERY SUMMARY · {value0}', {
                  value0: c.public_ref,
                })}
                variant="outline"
                onPress={() =>
                  router.push({
                    pathname: '/(app)/trip/summary',
                    params: { tripId, consignmentId: c.id },
                  })
                }
              />
            </Card>
          ))}
        {execution &&
          (execution.stops.some((s) => s.completed) ||
            execution.consignments.some(
              (c) => c.status === 'DELIVERED' || confirmedReceipts.has(c.id),
            )) && (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityState={{ expanded: showCompleted }}
              onPress={() => setShowCompleted((v) => !v)}
              className="min-h-[48px] rounded-xl border border-outline-variant px-4 justify-center"
            >
              <Text className="font-work-bold text-primary">
                {driverCopy('Completed stops')} ·{' '}
                {execution.stops.filter((s) => s.completed).length}{' '}
                {showCompleted ? '−' : '+'}
              </Text>
            </TouchableOpacity>
          )}
        {execution?.stops
          .filter(
            (s) =>
              (s.id !== stop?.id || Boolean(s.splitDropId)) &&
              (!s.completed || showCompleted),
          )
          .map((s) => (
            <Card
              key={s.id}
              level={2}
              subtitle={driverCopy('STOP TIMELINE')}
              title={driverCopy('Stop {value0} · {value1}', {
                value0: s.sequence + 1,
                value1: s.kind,
              })}
              headerRight={
                <Badge
                  label={
                    s.completed
                      ? driverCopy('COMPLETED')
                      : s.id === stop?.id
                        ? driverCopy('NEXT')
                        : driverCopy('LATER')
                  }
                  variant={
                    s.completed
                      ? 'confirmed'
                      : s.id === stop?.id
                        ? 'assigned'
                        : 'neutral'
                  }
                  size="sm"
                />
              }
            >
              <Text className="text-sm font-work text-on-surface">
                {s.address.address ||
                  s.address.city ||
                  driverCopy('Booked gate')}
              </Text>
              {s.splitDropId && s.id === stop?.id && (
                <Button
                  title={driverCopy('OPEN THIS SPLIT DROP')}
                  onPress={() =>
                    router.push({
                      pathname: '/(app)/trip/split-drop',
                      params: {
                        tripId,
                        dropId: s.splitDropId!,
                        consignmentId: s.splitDrop!.consignmentId,
                      },
                    })
                  }
                />
              )}
              {[
                ...new Set([
                  ...s.pickupConsignmentIds,
                  ...s.dropConsignmentIds,
                  ...(s.partialDropConsignmentIds ?? []),
                ]),
              ].map((id) => {
                const cargo = execution.consignments.find((c) => c.id === id);
                if (!cargo) return null;
                const label =
                  cargo.status === 'ASSIGNED'
                    ? cargo.is_cargo_ready
                      ? 'READY FOR PICKUP'
                      : cargo.arrivedAt
                        ? 'ARRIVED · WAITING FOR SELLER'
                        : cargo.pickupState === 'DELAYED_AWAITING_READINESS'
                          ? 'DELAYED · SELLER READINESS PENDING'
                          : cargo.pickupState === 'SCHEDULED_AWAITING_READINESS'
                            ? 'SCHEDULED · SELLER READINESS PENDING'
                            : 'PLANNED · SELLER READINESS PENDING'
                    : cargo.status === 'IN_TRANSIT'
                      ? 'LOADED · IN TRANSIT'
                      : cargo.status === 'DELIVERED'
                        ? 'DELIVERY COMPLETE'
                        : cargo.status === 'DELIVERY_PENDING_CONFIRMATION'
                          ? 'RECEIPT PENDING'
                          : cargo.status;
                return (
                  <Text key={id}>
                    {cargo.status === 'IN_TRANSIT'
                      ? driverCopy('Cargo already onboard') + ' · '
                      : ''}
                    {driverCopy('Cargo status: {value0}', {
                      value0: driverError(label),
                    })}
                  </Text>
                );
              })}
              {s.pickupConsignmentIds.map((id) => {
                const target = execution.consignments.find(
                  (c) => c.id === id,
                )?.target_pickup_at;
                return target ? (
                  <Text key={`target-${id}`}>
                    {driverCopy(
                      'Planned pickup target: {value0} · Seller readiness still required',
                      { value0: new Date(target).toLocaleString() },
                    )}
                  </Text>
                ) : null;
              })}
              {s.dropConsignmentIds.map((id) => {
                const cargo = execution.consignments.find((c) => c.id === id);
                const eta = cargo?.estimated_delivery_at;
                return eta ? (
                  <Text
                    key={id}
                    className="text-xs font-work text-on-surface-variant"
                  >
                    {driverCopy(
                      cargo?.estimatedDeliveryConditional
                        ? 'Estimated delivery: {value0} · conditional on Seller readiness; waiting time unknown'
                        : 'Estimated delivery: {value0} · current route estimate',
                      { value0: new Date(eta).toLocaleString() },
                    )}
                  </Text>
                ) : null;
              })}
              <Text className="text-xs font-mono text-on-surface-variant">
                {[...s.pickupConsignmentIds, ...s.dropConsignmentIds]
                  .map(
                    (id) =>
                      execution.consignments.find((c) => c.id === id)
                        ?.public_ref || id,
                  )
                  .join(', ')}
              </Text>
            </Card>
          ))}
        {!stop && execution && (
          <Text className="text-sm font-work text-on-surface-variant leading-relaxed">
            {execution.tripStatus === 'DELIVERED'
              ? driverCopy(
                  'Trip complete. All orders have been delivered and confirmed.',
                )
              : pendingReceivers.length > 0
                ? driverCopy(
                    'Delivery evidence is submitted. Confirm receipt with each remaining buyer’s code above.',
                  )
                : driverCopy(
                    'All receiver PINs are verified. Any earlier pending receipts need reviewed reconciliation; do not request another PIN.',
                  )}
          </Text>
        )}
      </ScrollView>
    </ScreenWrapper>
  );
}
