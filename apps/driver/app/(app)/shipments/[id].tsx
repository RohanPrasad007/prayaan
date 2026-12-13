import {
  driverLabel,
  driverStatus,
  driverLocale,
  driverError,
  driverCopy,
  useAppLanguage,
} from '@/src/i18n/copy';
import { Text } from '@/src/i18n/NativeText';

import { isProfileAllowance } from '@/src/services/weightMeasurement';
import { ShipmentContactCard } from '@/src/components/trip/ShipmentContactCard';
import {
  nextStep,
  shipmentAction,
} from '@/src/presentation/shipmentPresentation';
import { useDriverMessages } from '@/src/i18n/useDriverMessages';
import React, { useState, useCallback } from 'react';
import { useInitialLoad } from '@/src/hooks/useInitialLoad';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MapPin, ShieldCheck } from 'lucide-react-native';
import {
  ScreenWrapper,
  Header,
  Card,
  Badge,
  Button,
  ErrorState,
  LoadingIndicator,
} from '@/src/components';
import { shipmentRepository } from '@/src/repositories';
import { useAuthStore } from '@/src/stores/useAuthStore';
import type { Shipment, ShipmentStatus } from '@/src/models';

function getShipmentStatusBadge(status: ShipmentStatus) {
  switch (status) {
    case 'in_transit':
      return { label: driverCopy('IN TRANSIT'), variant: 'assigned' as const };
    case 'allocated':
      return { label: driverCopy('ALLOCATED'), variant: 'chassis' as const };
    case 'at_pickup':
      return { label: driverCopy('AT PICKUP'), variant: 'pending' as const };
    case 'loaded':
      return { label: driverCopy('LOADED'), variant: 'chassis' as const };
    case 'at_delivery':
      return { label: driverCopy('AT DELIVERY'), variant: 'assigned' as const };
    case 'delivered':
      return { label: driverCopy('DELIVERED'), variant: 'confirmed' as const };
    case 'disputed':
      return { label: driverCopy('DISPUTED'), variant: 'blocked' as const };
    default:
      return {
        label: driverStatus((status as string).toUpperCase().replace('_', ' ')),
        variant: 'neutral' as const,
      };
  }
}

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

export default function ShipmentDetailsScreen() {
  useAppLanguage();

  const { id } = useLocalSearchParams<{ id: string }>();
  const { messages: m } = useDriverMessages();
  const router = useRouter();

  const driver = useAuthStore((s) => s.driver);
  const resolutionStatus = useAuthStore((s) => s.resolutionStatus);
  // isApproved is deliberately derived from resolutionStatus:
  // if the store hasn't resolved yet (idle/resolving), we do NOT show the
  // KYC lock button — we wait until we know the real KYC state.
  const isStoreResolved =
    resolutionStatus === 'authenticated_approved' ||
    resolutionStatus === 'authenticated_kyc_pending' ||
    resolutionStatus === 'suspended';
  const isApproved = isStoreResolved ? driver?.kycStatus === 'approved' : null;

  const [shipment, setShipment] = useState<Shipment | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      // Ensure the auth store is fully hydrated before checking isApproved.
      // resolveSession is idempotent — safe to call if already resolved.
      if (useAuthStore.getState().resolutionStatus === 'idle') {
        await useAuthStore.getState().resolveSession();
      }

      const targetId = id;
      if (!targetId) {
        throw new Error('Consignment ID is missing from the route.');
      }
      const shipmentRes = await shipmentRepository.getShipmentById(targetId);

      if (shipmentRes.success && shipmentRes.data) {
        setShipment(shipmentRes.data);
      } else {
        const errorMsg = !shipmentRes.success
          ? shipmentRes.error.message
          : `Consignment ${targetId} could not be located in local fleet records.`;
        throw new Error(errorMsg);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load consignment details.');
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useInitialLoad(loadData);

  // 1. Loading State
  if (isLoading) {
    return (
      <ScreenWrapper
        header={
          <Header
            title={driverCopy('Consignment Details')}
            showBack
            onBack={() => router.back()}
            statusBadge={driverCopy('SYNCING')}
          />
        }
        scrollable={false}
      >
        <View className="flex-1 items-center justify-center p-6">
          <LoadingIndicator
            label={driverCopy('LOADING CONSIGNMENT DETAILS...')}
            size="large"
          />
        </View>
      </ScreenWrapper>
    );
  }

  // 2. Error State
  if (error || !shipment) {
    return (
      <ScreenWrapper
        header={
          <Header
            title={driverCopy('Consignment Details')}
            showBack
            onBack={() => router.back()}
            statusBadge={driverCopy('ERROR')}
          />
        }
        scrollable
      >
        <ErrorState
          title={driverCopy('Consignment Not Found')}
          message={driverError(
            error ||
              driverCopy('Shipment {value0} could not be retrieved.', {
                value0: id,
              }),
          )}
          code="ERR_SHIPMENT_NOT_FOUND"
          retryTitle={driverCopy('RETRY LOADING')}
          onRetry={loadData}
        />
        <Button
          variant="outline"
          size="md"
          title={driverCopy('← RETURN TO SHIPMENTS LIST')}
          onPress={() => router.back()}
          className="mt-3"
        />
      </ScreenWrapper>
    );
  }

  const statusInfo = getShipmentStatusBadge(shipment.status);
  const action = shipmentAction(shipment);
  const actionLabel =
    shipment.status === 'delivered'
      ? m.summary
      : shipment.status === 'allocated' || shipment.status === 'at_pickup'
        ? m.pickupAction
        : m.tripAction;
  const cargoItem = shipment.cargoItems?.[0];
  const cargoWeightKg = cargoItem?.expectedQuantity
    ? cargoItem.expectedQuantity.toLocaleString(driverLocale())
    : null;
  const packageCount = cargoItem?.packageCount || shipment.packageCount;
  const vehicle = driver?.assignedVehicle;

  return (
    <ScreenWrapper
      header={
        <Header
          title={driverCopy('Consignment Details')}
          subtitle={driverCopy('REF: {value0}', {
            value0: shipment.publicRef || shipment.shipmentId,
          })}
          showBack
          onBack={() => router.back()}
          statusBadge={driverLabel(statusInfo.label)}
        />
      }
      scrollable
    >
      <View className="flex-col gap-3">
        <Text className="text-sm text-on-surface">
          {m.next}: {nextStep(shipment, m)}
        </Text>
        {isProfileAllowance(shipment.cargoMeasurementSource) && (
          <Text className="text-sm text-on-surface-variant">
            {driverCopy(
              'Seller-confirmed packing allowances, not scale measurements. Driver records actual pickup and delivery measurements separately.',
            )}
          </Text>
        )}
        {shipment.cargoMeasurementSource === 'PROVISIONAL' && (
          <Text className="text-sm text-on-surface-variant">
            {m.provisional}
          </Text>
        )}
        {/* 1. Assignment Summary Banner */}
        <View className="bg-primary p-4 rounded border-2 border-primary flex-col gap-2">
          <View className="flex-row items-center justify-between border-b border-primary-container pb-2">
            <View>
              <Text className="text-[10px] font-mono text-secondary-fixed uppercase tracking-wider">
                {driverCopy('COMMERCIAL ORDER REF')}
              </Text>
              <Text className="text-base font-space-bold text-on-primary">
                {shipment.orderReference}
              </Text>
            </View>
            <Badge
              label={driverLabel(statusInfo.label)}
              variant={statusInfo.variant}
              size="sm"
            />
          </View>

          <View className="flex-row items-center justify-between">
            <View>
              <Text className="text-[10px] font-mono text-secondary-fixed uppercase">
                {driverCopy('CORRIDOR ROUTE')}
              </Text>
              <Text className="text-sm font-space-bold text-on-primary">
                {shipment.origin.city} → {shipment.destination.city}
              </Text>
            </View>
            <View className="items-end">
              <Text className="text-[10px] font-mono text-secondary-fixed uppercase">
                {driverCopy('ASSIGNMENT STATUS')}
              </Text>
              <Text className="text-xs font-mono-bold text-secondary-fixed uppercase">
                {shipment.assignmentStatus.replace('_', ' ')}
              </Text>
            </View>
          </View>
        </View>

        {/* 2. Pickup Facility Card (Origin) */}
        <Card
          level={2}
          subtitle={driverCopy('ORIGIN / PICKUP FACILITY')}
          title={shipment.origin.name}
          headerRight={
            <Badge
              label={driverCopy('STAGE 1: PICKUP')}
              variant="pending"
              size="sm"
            />
          }
        >
          <View className="flex-col gap-2 py-1 border-b border-outline-variant/40">
            <View className="flex-row items-start gap-2">
              <MapPin size={14} color="#165B33" className="mt-0.5" />
              <View className="flex-1">
                <Text className="text-xs font-work text-on-surface leading-relaxed">
                  {shipment.origin.addressLine}, {shipment.origin.city} -{' '}
                  {shipment.origin.pincode}
                </Text>
              </View>
            </View>

            <ShipmentContactCard kind="pickup" contact={shipment.origin} />
          </View>

          <View className="pt-2 flex-row items-center justify-between">
            <Text className="text-[10px] font-mono text-outline uppercase">
              {driverCopy('PLANNED PICKUP WINDOW')}
            </Text>
            <Text className="text-xs font-mono-bold text-primary">
              {formatDateTime(shipment.plannedPickupAt)}
            </Text>
          </View>
        </Card>

        {/* 3. Delivery Facility Card (Destination) */}
        <Card
          level={2}
          subtitle={driverCopy('DESTINATION / RECEIVER HUB')}
          title={shipment.destination.name}
          headerRight={
            <Badge
              label={driverCopy('STAGE 2: DELIVERY')}
              variant="assigned"
              size="sm"
            />
          }
        >
          <View className="flex-col gap-2 py-1 border-b border-outline-variant/40">
            <View className="flex-row items-start gap-2">
              <MapPin size={14} color="#165B33" className="mt-0.5" />
              <View className="flex-1">
                <Text className="text-xs font-work text-on-surface leading-relaxed">
                  {shipment.destination.addressLine},{' '}
                  {shipment.destination.city} - {shipment.destination.pincode}
                </Text>
              </View>
            </View>

            <ShipmentContactCard
              kind="delivery"
              contact={shipment.destination}
            />
          </View>

          <View className="pt-2 flex-row items-center justify-between">
            <Text className="text-[10px] font-mono text-outline uppercase">
              {driverCopy('PLANNED DELIVERY DEADLINE')}
            </Text>
            <Text className="text-xs font-mono-bold text-primary">
              {formatDateTime(shipment.plannedDeliveryAt)}
            </Text>
          </View>
        </Card>

        {/* 4. Cargo Manifest & Physical Metrics Card */}
        <Card
          level={2}
          subtitle={driverCopy('PHYSICAL CONSIGNMENT')}
          title={driverCopy('Cargo Manifest Details')}
        >
          <View className="flex-row items-center justify-between py-1.5 border-b border-outline-variant/40">
            <View className="flex-1 pr-2">
              <Text className="text-[10px] font-mono text-outline uppercase">
                {driverCopy('COMMODITY DESCRIPTION')}
              </Text>
              <Text className="text-sm font-space-bold text-primary">
                {cargoItem?.description ||
                  driverCopy('Commercial Freight Cargo')}
              </Text>
              <Text className="text-[11px] font-work text-on-surface-variant">
                {driverCopy('Category: {value0}', {
                  value0: cargoItem?.category || driverCopy('Standard Goods'),
                })}
              </Text>
            </View>
            <Badge
              label={
                cargoItem?.isHazardous
                  ? driverCopy('HAZARDOUS')
                  : driverCopy('NON-HAZARDOUS')
              }
              variant={cargoItem?.isHazardous ? 'blocked' : 'confirmed'}
              size="sm"
            />
          </View>

          <View className="flex-row items-center justify-between py-2">
            <View>
              <Text className="text-[10px] font-mono text-outline uppercase">
                {driverCopy('GROSS WEIGHT')}
              </Text>
              <Text className="text-sm font-mono-bold text-primary">
                {cargoWeightKg
                  ? driverCopy('{value0} KG', { value0: cargoWeightKg })
                  : 'N/A'}
              </Text>
            </View>
            <View className="items-center">
              <Text className="text-[10px] font-mono text-outline uppercase">
                {driverCopy('PACKAGE COUNT')}
              </Text>
              <Text className="text-sm font-mono-bold text-primary">
                {packageCount != null
                  ? driverCopy('{value0} Units', { value0: packageCount })
                  : m.unknownPackages}
              </Text>
            </View>
            <View className="items-end">
              <Text className="text-[10px] font-mono text-outline uppercase">
                {driverCopy('BILLING UNIT')}
              </Text>
              <Text className="text-sm font-mono-bold text-primary">
                {cargoItem?.unit || 'KG'}
              </Text>
            </View>
          </View>
        </Card>

        {/* 5. Assigned Vehicle Telematics (Acceptance Criteria: Driver cannot replace vehicle) */}
        <Card
          level={2}
          subtitle={driverCopy('DISPATCHED ASSET')}
          title={vehicle?.model || driverCopy('Commercial Hauler')}
          headerRight={
            <Badge
              label={driverCopy('LOCKED ASSET')}
              variant="neutral"
              size="sm"
            />
          }
        >
          <View className="flex-row items-center justify-between py-1.5 border-b border-outline-variant/40">
            <View>
              <Text className="text-[10px] font-mono text-outline uppercase">
                {driverCopy('REGISTRATION PLATE')}
              </Text>
              <Text className="text-base font-space-bold text-primary">
                {vehicle?.plateNumber || shipment.assignedVehicleId}
              </Text>
            </View>
            <View className="items-end">
              <Text className="text-[10px] font-mono text-outline uppercase">
                {driverCopy('PAYLOAD CAPACITY')}
              </Text>
              <Text className="text-xs font-mono-bold text-primary">
                {vehicle?.payloadCapacityKg
                  ? driverCopy('{value0} MT', {
                      value0: (vehicle.payloadCapacityKg / 1000).toFixed(1),
                    })
                  : driverCopy('Multi-Axle')}
              </Text>
            </View>
          </View>

          <View className="pt-2 flex-row items-center gap-1.5">
            <ShieldCheck size={14} color="#7A9184" />
            <Text className="text-[10px] font-mono text-outline flex-1">
              {driverCopy(
                'Fleet Assigned • Vehicle cannot be replaced by driver without dispatcher authorization.',
              )}
            </Text>
          </View>
        </Card>

        <View className="mt-1 pt-2 border-t border-outline-variant/40 gap-2">
          {action && isApproved === true ? (
            <Button
              title={actionLabel}
              size="lg"
              onPress={() => router.push(action as any)}
            />
          ) : action ? (
            <View className="gap-2">
              <Text className="text-sm text-on-surface-variant">
                {m.kycHelp}
              </Text>
              <Button title={m.kyc} onPress={() => router.push('/(app)/kyc')} />
            </View>
          ) : !shipment.tripId ? (
            <Text className="text-error">{m.missingTrip}</Text>
          ) : null}
          {shipment.tripId && (
            <Button
              title={driverCopy('E-WAY BILL AVAILABILITY')}
              variant="outline"
              onPress={() =>
                router.push({
                  pathname: '/(app)/trip/eway-bill',
                  params: {
                    tripId: shipment.tripId,
                    consignmentId: shipment.shipmentId,
                  },
                })
              }
            />
          )}
        </View>
      </View>
    </ScreenWrapper>
  );
}
