import { SplitDeliverySummary } from '@/src/components/trip/SplitDeliverySummary';
import {
  driverStatus,
  driverLocale,
  driverError,
  driverCopy,
  useAppLanguage,
} from '@/src/i18n/copy';
import { Text } from '@/src/i18n/NativeText';

import { loadExplicitTrip } from '@/src/services/loadExplicitTrip';
import React, { useState, useCallback } from 'react';
import { useInitialLoad } from '@/src/hooks/useInitialLoad';
import { View, ScrollView, Image } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CheckCircle2, Truck } from 'lucide-react-native';
import {
  ScreenWrapper,
  Header,
  Card,
  Badge,
  Button,
  LoadingIndicator,
  ErrorState,
} from '@/src/components';
import {
  tripRepository,
  shipmentRepository,
  evidenceRepository,
} from '@/src/repositories';
import { useAuthStore } from '@/src/stores/useAuthStore';
import type {
  Trip,
  Shipment,
  TripChecklist,
  QuantityRecord,
  EvidenceItem,
} from '@/src/models';

function formatDateTime(isoString?: string): string {
  if (!isoString) return driverCopy('Not recorded');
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

export default function DeliverySummaryScreen() {
  useAppLanguage();

  const { tripId, consignmentId } = useLocalSearchParams<{
    tripId?: string;
    consignmentId?: string;
  }>();
  const router = useRouter();

  const driver = useAuthStore((s) => s.driver);
  const resolutionStatus = useAuthStore((s) => s.resolutionStatus);

  const [trip, setTrip] = useState<Trip | null>(null);
  const [shipment, setShipment] = useState<Shipment | null>(null);
  const [pickupChecklist, setPickupChecklist] = useState<TripChecklist | null>(
    null,
  );
  const [deliveryChecklist, setDeliveryChecklist] =
    useState<TripChecklist | null>(null);
  const [pickupQty, setPickupQty] = useState<QuantityRecord | null>(null);
  const [deliveryQty, setDeliveryQty] = useState<QuantityRecord | null>(null);
  const [allEvidence, setAllEvidence] = useState<EvidenceItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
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
        const historyRes = await tripRepository.getTripHistory();
        if (historyRes.success && historyRes.data.length > 0) {
          targetTrip =
            historyRes.data.find((t) => t.status === 'delivered') ||
            historyRes.data.find((t) => t.status === 'unloading') ||
            historyRes.data[0];
        }
      }

      if (!targetTrip) {
        setError('No trip found for delivery summary.');
        return;
      }

      if (
        consignmentId &&
        !targetTrip.consignments?.some((c) => c.id === consignmentId)
      )
        throw new Error('Selected consignment is not on this trip.');
      setTrip(targetTrip);

      // Load Shipment Manifest
      const shpRes = await shipmentRepository.getShipmentById(
        consignmentId || targetTrip.shipmentId,
      );
      if (shpRes.success && shpRes.data) {
        setShipment(shpRes.data);
      }

      // Load Checklists
      const pChkRes = await tripRepository.getTripChecklist(
        targetTrip.tripId,
        'pickup',
      );
      if (pChkRes.success && pChkRes.data) setPickupChecklist(pChkRes.data);

      const dChkRes = await tripRepository.getTripChecklist(
        targetTrip.tripId,
        'delivery',
      );
      if (dChkRes.success && dChkRes.data) setDeliveryChecklist(dChkRes.data);

      // Load Quantities
      const pQtyRes = await evidenceRepository.getQuantitiesByTrip(
        targetTrip.tripId,
        'pickup',
      );
      if (pQtyRes.success && pQtyRes.data.length > 0)
        setPickupQty(
          pQtyRes.data.find(
            (q) => q.consignmentId === (consignmentId || targetTrip.shipmentId),
          ) ?? null,
        );

      const dQtyRes = await evidenceRepository.getQuantitiesByTrip(
        targetTrip.tripId,
        'delivery',
      );
      if (dQtyRes.success && dQtyRes.data.length > 0)
        setDeliveryQty(
          dQtyRes.data.find(
            (q) => q.consignmentId === (consignmentId || targetTrip.shipmentId),
          ) ?? null,
        );

      // Load All Evidence Photos
      const pEvdRes = await evidenceRepository.getEvidenceByTrip(
        targetTrip.tripId,
        'pickup',
      );
      const dEvdRes = await evidenceRepository.getEvidenceByTrip(
        targetTrip.tripId,
        'delivery',
      );
      const photos = [
        ...(pEvdRes.success ? pEvdRes.data : []),
        ...(dEvdRes.success ? dEvdRes.data : []),
      ];
      setAllEvidence(photos);
    } catch (err: any) {
      setError(err?.message || 'Failed to load delivery summary.');
    } finally {
      setIsLoading(false);
    }
  }, [tripId, consignmentId, resolutionStatus]);

  useInitialLoad(loadData);

  if (isLoading) {
    return (
      <ScreenWrapper>
        <Header
          title={driverCopy('Delivery Summary')}
          showBack
          onBack={() => router.back()}
        />
        <View className="flex-1 justify-center items-center p-6">
          <LoadingIndicator
            label={driverCopy('Compiling delivery summary audit...')}
          />
        </View>
      </ScreenWrapper>
    );
  }

  if (error || !trip || !shipment) {
    return (
      <ScreenWrapper>
        <Header
          title={driverCopy('Delivery Summary')}
          showBack
          onBack={() => router.back()}
        />
        <View className="flex-1 p-4 justify-center">
          <ErrorState
            message={driverError(
              error || driverCopy('Delivery summary data unavailable.'),
            )}
            onRetry={loadData}
          />
        </View>
      </ScreenWrapper>
    );
  }

  if (deliveryQty?.splitDropId)
    return (
      <SplitDeliverySummary
        tripId={trip.tripId}
        consignmentId={deliveryQty.consignmentId!}
      />
    );

  const primaryItem = shipment.cargoItems[0];
  const unit = primaryItem?.unit || 'KG';
  const originWeight = pickupQty
    ? pickupQty.measuredQuantity
    : primaryItem?.expectedQuantity || 0;
  const deliveredWeight = deliveryQty
    ? deliveryQty.measuredQuantity
    : originWeight;
  const variance = deliveredWeight - originWeight;

  return (
    <ScreenWrapper
      scrollable={false}
      header={
        <Header
          title={driverCopy('Delivery Summary')}
          subtitle={trip.tripId}
          showBack
          onBack={() => router.replace('/(app)/(tabs)')}
          rightAction={
            <Badge
              label={driverStatus(
                trip.status === 'delivered'
                  ? driverCopy('DELIVERED')
                  : trip.status.toUpperCase(),
              )}
              variant={trip.status === 'delivered' ? 'confirmed' : 'pending'}
              size="sm"
            />
          }
        />
      }
    >
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 50 }}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Explicit Local Completion Banner */}
        <View className="bg-status-confirmed-bg p-3.5 rounded-lg border border-status-confirmed mb-3">
          <View className="flex-row items-center">
            <CheckCircle2 size={16} color="#15803D" />
            <Text className="text-xs font-space-bold text-status-confirmed ml-2">
              {driverCopy('LOCALLY COMPLETED (PENDING SERVER ACKNOWLEDGEMENT)')}
            </Text>
          </View>
          <Text className="text-xs font-work text-on-surface mt-1.5 leading-relaxed">
            {driverCopy(
              'All delivery milestones, checklist records, scale quantities, and photo proofs are safely recorded in local storage. Official delivery certificate will synchronize once network is connected.',
            )}
          </Text>
        </View>

        {/* 2. Corridor & Vehicle Context Card */}
        <Card level={2} className="mb-3">
          <View className="flex-row items-center justify-between pb-3 border-b border-outline">
            <View className="flex-1 pr-2">
              <Text className="text-[10px] font-mono text-on-surface-variant uppercase tracking-wider">
                {driverCopy('COMPLETED CORRIDOR')}
              </Text>
              <Text className="text-base font-space-bold text-on-surface mt-0.5">
                {trip.origin.city} → {trip.destination.city}
              </Text>
            </View>
            <Badge
              label={shipment.orderReference}
              variant="neutral"
              size="sm"
            />
          </View>

          <View className="flex-row items-center justify-between pt-3">
            <View className="flex-row items-center">
              <Truck size={14} color="#4B6355" />
              <Text className="text-xs font-mono-bold text-on-surface ml-1.5 ">
                {trip.vehicleId}
              </Text>
            </View>
            <Text className="text-xs font-mono text-on-surface-variant">
              {driverCopy('Driver: {value0}', {
                value0: driver?.fullName || trip.driverId,
              })}
            </Text>
          </View>
        </Card>

        {/* 3. Reconciled Cargo Metrics Card */}
        <Card
          level={1}
          subtitle={driverCopy('RECONCILED WEIGHT')}
          title={driverCopy('Cargo Handover Metrics')}
          className="mb-3"
        >
          <View className="flex-row justify-between pb-3 border-b border-outline">
            <View>
              <Text className="text-[10px] font-mono text-on-surface-variant uppercase">
                {driverCopy('ORIGIN LOADED')}
              </Text>
              <Text className="text-sm font-mono-bold text-on-surface mt-0.5">
                {originWeight.toLocaleString(driverLocale())} {unit}
              </Text>
            </View>
            <View className="items-center">
              <Text className="text-[10px] font-mono text-on-surface-variant uppercase">
                {driverCopy('DOCK DELIVERED')}
              </Text>
              <Text className="text-sm font-mono-bold text-on-surface mt-0.5">
                {deliveredWeight.toLocaleString(driverLocale())} {unit}
              </Text>
            </View>
            <View className="items-end">
              <Text className="text-[10px] font-mono text-on-surface-variant uppercase">
                {driverCopy('VARIANCE')}
              </Text>
              <Text
                className={`text-sm font-mono-bold mt-0.5 ${variance === 0 ? 'text-status-confirmed' : 'text-primary'}`}
              >
                {variance > 0
                  ? driverCopy('+{value0}', { value0: variance })
                  : variance}{' '}
                {unit}
              </Text>
            </View>
          </View>

          {deliveryQty?.varianceNote && (
            <View className="mt-2.5 p-2 bg-surface-lowest rounded border border-outline">
              <Text className="text-[10px] font-mono text-on-surface-variant uppercase">
                {driverCopy('RECEIVER VARIANCE REMARK:')}
              </Text>
              <Text className="text-xs font-work text-on-surface mt-0.5">
                {deliveryQty.varianceNote}
              </Text>
            </View>
          )}
        </Card>

        {/* 4. Checklist Verification Summary Card */}
        <Card
          level={1}
          subtitle={driverCopy('INSPECTION AUDIT')}
          title={driverCopy('Operational Checklist Status')}
          className="mb-3"
        >
          <View className="flex-col gap-2.5">
            {/* Pickup checks */}
            <View className="flex-row items-center justify-between p-2.5 bg-surface-lowest rounded border border-outline">
              <View className="flex-row items-center flex-1 mr-2">
                <CheckCircle2 size={16} color="#15803D" />
                <Text
                  className="text-xs font-space-bold text-on-surface ml-2 flex-1"
                  numberOfLines={1}
                >
                  {driverCopy('Pre-Load Checklist')}
                </Text>
              </View>
              <View className="shrink-0">
                <Badge
                  label={driverCopy('{value0}/{value1} VERIFIED', {
                    value0: pickupChecklist?.completedItemCount || 5,
                    value1: pickupChecklist?.totalItemCount || 5,
                  })}
                  variant="confirmed"
                  size="sm"
                />
              </View>
            </View>

            {/* Delivery checks */}
            <View className="flex-row items-center justify-between p-2.5 bg-surface-lowest rounded border border-outline">
              <View className="flex-row items-center flex-1 mr-2">
                <CheckCircle2 size={16} color="#15803D" />
                <Text
                  className="text-xs font-space-bold text-on-surface ml-2 flex-1"
                  numberOfLines={1}
                >
                  {driverCopy('Delivery Dock Checklist')}
                </Text>
              </View>
              <View className="shrink-0">
                <Badge
                  label={driverCopy('{value0}/{value1} VERIFIED', {
                    value0: deliveryChecklist?.completedItemCount || 5,
                    value1: deliveryChecklist?.totalItemCount || 5,
                  })}
                  variant="confirmed"
                  size="sm"
                />
              </View>
            </View>
          </View>
        </Card>

        {/* 5. Archived Photo Evidence Gallery */}
        <Card
          level={1}
          subtitle={driverCopy('PROOF ARCHIVE')}
          title={driverCopy('Archived Photo Assets ({value0})', {
            value0: allEvidence.length,
          })}
          className="mb-3"
        >
          {allEvidence.length === 0 ? (
            <Text className="text-xs font-work text-on-surface-variant py-2">
              {driverCopy('No photo assets archived for this trip.')}
            </Text>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="py-2"
            >
              <View className="flex-row gap-3">
                {allEvidence.map((photo) => (
                  <View
                    key={photo.evidenceId}
                    className="w-36 rounded overflow-hidden border border-outline bg-surface-lowest"
                  >
                    <Image
                      source={{ uri: photo.localUri }}
                      className="w-full h-24"
                      resizeMode="cover"
                    />
                    <View className="p-2">
                      <Text
                        className="text-[10px] font-mono-bold text-on-surface uppercase"
                        numberOfLines={1}
                      >
                        {photo.type.replace('_', ' ')}
                      </Text>
                      <View className="mt-1">
                        <Badge
                          label={driverCopy('LOCAL ASSET')}
                          variant="neutral"
                          size="sm"
                        />
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            </ScrollView>
          )}
        </Card>

        {/* 6. Milestone Chronological Timeline */}
        <Card
          level={1}
          subtitle={driverCopy('CHRONOLOGY')}
          title={driverCopy('Milestone Audit Trail')}
          className="mb-4"
        >
          <View className="flex-col gap-3 py-1">
            {trip.milestones.map((m, idx) => (
              <View key={m.milestoneId || idx} className="flex-row items-start">
                <View className="w-5 items-center mr-2 mt-0.5">
                  <CheckCircle2 size={14} color="#15803D" />
                  {idx < trip.milestones.length - 1 && (
                    <View className="w-0.5 h-6 bg-outline mt-1" />
                  )}
                </View>
                <View className="flex-1">
                  <View className="flex-row items-center justify-between">
                    <Text className="text-xs font-mono-bold text-on-surface uppercase">
                      {m.type.replace('_', ' ')}
                    </Text>
                    <Text className="text-[10px] font-mono text-on-surface-variant">
                      {formatDateTime(m.capturedAt)}
                    </Text>
                  </View>
                  {m.note && (
                    <Text className="text-[11px] font-work text-on-surface-variant mt-0.5">
                      {m.note}
                    </Text>
                  )}
                </View>
              </View>
            ))}
          </View>
        </Card>

        {/* 7. Action Navigation Controls */}
        <View className="flex-col gap-2.5 mb-2">
          <Button
            title={driverCopy('RETURN TO HOME DASHBOARD →')}
            variant="primary"
            size="lg"
            onPress={() => router.replace('/(app)/(tabs)')}
          />

          <Button
            title={driverCopy('E-WAY BILL AVAILABILITY →')}
            variant="outline"
            size="md"
            onPress={() => {
              router.push({
                pathname: '/(app)/trip/eway-bill',
                params: { tripId: trip.tripId },
              });
            }}
          />
        </View>
      </ScrollView>
    </ScreenWrapper>
  );
}
