import { useAuthStore } from '@/src/stores/useAuthStore';
import { historyWeights } from '@/src/services/historyWeights';
import {
  driverStatus,
  driverLocale,
  driverError,
  driverCopy,
  useAppLanguage,
} from '@/src/i18n/copy';
import { Text } from '@/src/i18n/NativeText';

import { TripContactCard } from '@/src/components/trip/ShipmentContactCard';
import React, { useState, useCallback } from 'react';
import { useInitialLoad } from '@/src/hooks/useInitialLoad';
import { View, ScrollView, Image } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Truck, Clock, CheckCircle2 } from 'lucide-react-native';
import {
  ScreenWrapper,
  Header,
  Card,
  Badge,
  Button,
  ErrorState,
  LoadingIndicator,
} from '@/src/components';
import { TripIncidentHistory } from '@/src/components/trip/TripIncidentHistory';
import {
  tripRepository,
  shipmentRepository,
  evidenceRepository,
} from '@/src/repositories';
import type { Trip } from '@/src/models/trip';
import type { Shipment } from '@/src/models/shipment';
import type { EvidenceItem, QuantityRecord } from '@/src/models/evidence';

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

function getMilestoneTitle(type: string): string {
  switch (type) {
    case 'pickup_arrival':
      return driverCopy('Origin Terminal Gate Arrival');
    case 'loading_complete':
      return driverCopy('Loading & Scale Weighbridge Complete');
    case 'transit_start':
      return driverCopy('Corridor Highway Transit Departure');
    case 'delivery_arrival':
      return driverCopy('Consignee Dock Gate Arrival');
    case 'unloading_complete':
      return driverCopy('Offload & Challan Verification');
    case 'delivery_verified':
      return driverCopy('Consignee OTP Handover Verified');
    default:
      return type.replace(/_/g, ' ').toUpperCase();
  }
}

export default function PastTripDetailScreen() {
  const driverId = useAuthStore((state) => state.driver?.driverId);
  return <PastTripDetailScreenContent key={driverId || 'signed-out'} />;
}
function PastTripDetailScreenContent() {
  useAppLanguage();

  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const [trip, setTrip] = useState<Trip | null>(null);
  const [shipment, setShipment] = useState<Shipment | null>(null);
  const [quantities, setQuantities] = useState<QuantityRecord[]>([]);
  const [evidenceList, setEvidenceList] = useState<EvidenceItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadTripDetails = useCallback(async () => {
    if (!id) {
      setError('No trip reference specified.');
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const tripRes = await tripRepository.getTripById(id);
      if (!tripRes.success || !tripRes.data) {
        setError(
          tripRes.success
            ? 'Trip record not found in fleet storage.'
            : tripRes.error.message,
        );
        setIsLoading(false);
        return;
      }

      setTrip(tripRes.data);

      // Load linked shipment manifest
      const shpRes = await shipmentRepository.getShipmentById(
        tripRes.data.shipmentId,
      );
      if (shpRes.success && shpRes.data) {
        setShipment(shpRes.data);
      }

      // Load quantities and photo evidence
      const [qtyRes, evdRes] = await Promise.all([
        evidenceRepository.getQuantitiesByTrip(id),
        evidenceRepository.getEvidenceByTrip(id),
      ]);

      if (qtyRes.success) setQuantities(qtyRes.data);
      if (evdRes.success) setEvidenceList(evdRes.data);
    } catch (err: any) {
      setError(err?.message || 'Failed to load trip record.');
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useInitialLoad(loadTripDetails);

  if (isLoading) {
    return (
      <ScreenWrapper>
        <Header
          title={driverCopy('Historical Trip Record')}
          showBack
          onBack={() => router.back()}
        />
        <View className="flex-1 justify-center items-center p-6">
          <LoadingIndicator
            label={driverCopy('Compiling historical trip record...')}
          />
        </View>
      </ScreenWrapper>
    );
  }

  if (error || !trip) {
    return (
      <ScreenWrapper>
        <Header
          title={driverCopy('Historical Trip Record')}
          showBack
          onBack={() => router.back()}
        />
        <View className="flex-1 p-4 justify-center">
          <ErrorState
            message={driverError(
              error || driverCopy('Trip record unavailable.'),
            )}
            onRetry={loadTripDetails}
          />
        </View>
      </ScreenWrapper>
    );
  }

  const primaryCargo = shipment?.cargoItems[0];
  const {
    pickup: originWeight,
    delivery: deliveredWeight,
    variance,
  } = historyWeights(quantities, trip.shipmentId);
  const formatWeight = (value?: number) =>
    value === undefined
      ? driverCopy('Not recorded')
      : `${value.toLocaleString(driverLocale())} kg`;

  return (
    <ScreenWrapper
      scrollable={false}
      header={
        <Header
          title={driverCopy('Trip Dossier')}
          subtitle={driverCopy('Trip ID ends {value0}', {
            value0: trip.tripId.slice(-8),
          })}
          showBack
          onBack={() => router.back()}
          rightAction={
            <Badge
              label={driverStatus(trip.status.toUpperCase())}
              variant={trip.status === 'delivered' ? 'confirmed' : 'assigned'}
              size="sm"
            />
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
        showsVerticalScrollIndicator={false}
      >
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

        <Text className="text-sm font-work text-on-surface-variant my-3">
          {driverCopy(
            'Trip records. Refresh for the latest status; pending local milestones are labelled separately.',
          )}
        </Text>
        {/* 2. Corridor Header Card */}
        <Card level={2} className="mb-3">
          <View className="flex-row items-center justify-between pb-3 border-b border-outline">
            <View className="flex-1 pr-2">
              <Text className="text-[10px] font-mono text-on-surface-variant uppercase tracking-wider">
                {driverCopy('FREIGHT CORRIDOR')}
              </Text>
              <Text className="text-base font-space-bold text-on-surface mt-0.5">
                {trip.origin.city} → {trip.destination.city}
              </Text>
            </View>
            <Badge
              label={driverStatus(
                trip.status === 'delivered'
                  ? driverCopy('COMPLETED')
                  : trip.status.toUpperCase(),
              )}
              variant="confirmed"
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
              {driverCopy('Driver: {value0}', { value0: trip.driverId })}
            </Text>
          </View>

          <View className="flex-row items-center justify-between pt-2 mt-2 border-t border-outline/50">
            <Text className="text-[10px] font-mono text-on-surface-variant">
              {driverCopy('Started: {value0}', {
                value0: formatDateTime(trip.startedAt || trip.createdAt),
              })}
            </Text>
            <Text className="text-[10px] font-mono text-on-surface-variant">
              {driverCopy('Completed: {value0}', {
                value0: formatDateTime(trip.completedAt),
              })}
            </Text>
          </View>
        </Card>

        {/* 3. Facility Terminals Card */}
        <Card
          level={1}
          subtitle={driverCopy('FACILITY CONTACTS')}
          title={driverCopy('Route Terminals')}
          className="mb-3"
        >
          {/* Origin */}
          <View className="pb-3 border-b border-outline">
            <View className="flex-row items-center justify-between">
              <Text className="text-[10px] font-mono-bold text-primary uppercase">
                {driverCopy('ORIGIN FACILITY')}
              </Text>
              <TripContactCard trip={trip} kind="pickup" />
            </View>
            <Text className="text-xs font-space-bold text-on-surface mt-1">
              {trip.origin.name}
            </Text>
            <Text className="text-[11px] font-work text-on-surface-variant mt-0.5">
              {trip.origin.addressLine}, {trip.origin.city} -{' '}
              {trip.origin.pincode}
            </Text>
          </View>

          {/* Destination */}
          <View className="pt-3">
            <View className="flex-row items-center justify-between">
              <Text className="text-[10px] font-mono-bold text-status-confirmed uppercase">
                {driverCopy('DESTINATION TERMINAL')}
              </Text>
              <TripContactCard trip={trip} kind="delivery" />
            </View>
            <Text className="text-xs font-space-bold text-on-surface mt-1">
              {trip.destination.name}
            </Text>
            <Text className="text-[11px] font-work text-on-surface-variant mt-0.5">
              {trip.destination.addressLine}, {trip.destination.city} -{' '}
              {trip.destination.pincode}
            </Text>
          </View>
        </Card>

        {/* 4. Cargo Manifest & Reconciled Metrics */}
        <Card
          level={1}
          subtitle={driverCopy('CONSIGNMENT MANIFEST')}
          title={driverCopy('Cargo & Weight Summary')}
          className="mb-3"
        >
          <View className="p-2.5 bg-surface-subtle rounded border border-outline mb-3">
            <Text className="text-xs font-space-bold text-on-surface">
              {shipment?.publicRef || trip.shipmentId} ·{' '}
              {primaryCargo?.description ||
                driverCopy('Commercial Freight Consignment')}
            </Text>
            <Text className="text-[11px] font-work text-on-surface-variant mt-0.5">
              {driverCopy('Category: {value0} •  {value1}', {
                value0: primaryCargo?.category || driverCopy('General Freight'),
                value1: primaryCargo?.packageCount
                  ? driverCopy('{value0} Packages', {
                      value0: primaryCargo.packageCount,
                    })
                  : driverCopy('Bulk Manifest'),
              })}
            </Text>
          </View>

          <View className="flex-row justify-between pb-2 border-b border-outline">
            <View>
              <Text className="text-[10px] font-mono text-on-surface-variant uppercase">
                {driverCopy('LOADED SCALE')}
              </Text>
              <Text className="text-sm font-mono-bold text-on-surface mt-0.5">
                {formatWeight(originWeight)}
              </Text>
            </View>
            <View className="items-center">
              <Text className="text-[10px] font-mono text-on-surface-variant uppercase">
                {driverCopy('DELIVERED SCALE')}
              </Text>
              <Text className="text-sm font-mono-bold text-on-surface mt-0.5">
                {formatWeight(deliveredWeight)}
              </Text>
            </View>
            <View className="items-end">
              <Text className="text-[10px] font-mono text-on-surface-variant uppercase">
                {driverCopy('VARIANCE')}
              </Text>
              <Text
                className={`text-sm font-mono-bold mt-0.5 ${variance === 0 ? 'text-status-confirmed' : 'text-primary'}`}
              >
                {variance === undefined
                  ? driverCopy('Not recorded')
                  : `${variance > 0 ? '+' : ''}${formatWeight(variance)}`}
              </Text>
            </View>
          </View>
        </Card>

        {/* 5. Milestone Audit Trail */}
        <Card
          level={1}
          subtitle={driverCopy('CHRONOLOGICAL TIMELINE')}
          title={driverCopy('Milestones Audit ({value0})', {
            value0: trip.milestones?.length || 0,
          })}
          className="mb-3"
        >
          {!trip.milestones || trip.milestones.length === 0 ? (
            <Text className="text-xs font-work text-on-surface-variant py-2">
              {driverCopy('No milestones recorded for this trip.')}
            </Text>
          ) : (
            <View className="flex-col gap-3 py-1">
              {trip.milestones.map((m, idx) => (
                <View
                  key={m.milestoneId || idx}
                  className="flex-row items-start"
                >
                  <View className="w-5 items-center mr-2 mt-0.5">
                    <CheckCircle2 size={14} color="#15803D" />
                    {idx < trip.milestones.length - 1 && (
                      <View className="w-0.5 h-6 bg-outline mt-1" />
                    )}
                  </View>
                  <View className="flex-1 pb-1">
                    <Text className="text-xs font-space-bold text-on-surface">
                      {getMilestoneTitle(m.type)}
                    </Text>
                    {m.note && (
                      <Text className="text-[11px] font-work text-on-surface-variant mt-0.5">
                        {m.note}
                      </Text>
                    )}
                    <View className="flex-row items-center mt-1">
                      <Clock size={10} color="#4B6355" />
                      <Text className="text-[10px] font-mono text-on-surface-variant ml-1">
                        {formatDateTime(m.capturedAt)}
                      </Text>
                      <View className="ml-2">
                        <Badge
                          label={
                            m.syncStatus === 'confirmed'
                              ? driverCopy('CONFIRMED')
                              : driverCopy('LOCAL')
                          }
                          variant={
                            m.syncStatus === 'confirmed'
                              ? 'confirmed'
                              : 'pending'
                          }
                          size="sm"
                        />
                      </View>
                    </View>
                  </View>
                </View>
              ))}
            </View>
          )}
        </Card>

        {/* 6. Archived Evidence Assets (if any) */}
        {evidenceList.length > 0 && (
          <Card
            level={1}
            subtitle={driverCopy('PROOF ARCHIVE')}
            title={driverCopy('Photo Evidence ({value0})', {
              value0: evidenceList.length,
            })}
            className="mb-3"
          >
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="py-2"
            >
              <View className="flex-row gap-3">
                {evidenceList.map((photo) => (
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
                        {photo.type.replace(/_/g, ' ')}
                      </Text>
                      <View className="mt-1">
                        <Badge
                          label={driverCopy(
                            photo.syncStatus === 'confirmed'
                              ? 'CONFIRMED'
                              : 'LOCAL',
                          )}
                          variant={
                            photo.syncStatus === 'confirmed'
                              ? 'confirmed'
                              : 'pending'
                          }
                          size="sm"
                        />
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            </ScrollView>
          </Card>
        )}

        <TripIncidentHistory tripId={trip.tripId} />

        {/* 7. Document Action Buttons */}
        <Card
          level={2}
          subtitle={driverCopy('RELATED RECORDS')}
          title={driverCopy('Archived Documents')}
          className="mb-4"
        >
          <View className="flex-col gap-2.5">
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

            <Button
              title={driverCopy('E-WAY BILL AVAILABILITY →')}
              variant="outline"
              size="md"
              onPress={() =>
                router.push({
                  pathname: '/(app)/trip/eway-bill',
                  params: { tripId: trip.tripId },
                })
              }
            />
          </View>
        </Card>
      </ScrollView>
    </ScreenWrapper>
  );
}
