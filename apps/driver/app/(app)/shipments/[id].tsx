import {
  driverCopy,
  driverError,
  driverLabel,
  driverLocale,
} from '@/src/i18n/copy';
import { Text } from '@/src/i18n/NativeText';
import React, { useState, useCallback, useRef } from 'react';
import { View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import {
  ScreenWrapper,
  Header,
  Card,
  Badge,
  Button,
  ErrorState,
  LoadingIndicator,
} from '@/src/components';
import { ShipmentContactCard } from '@/src/components/trip/ShipmentContactCard';
import {
  ShipmentCargoFacts,
  ShipmentRecordDetails,
} from '@/src/components/shipments/ShipmentFacts';
import { shipmentRepository } from '@/src/repositories';
import { useAuthStore } from '@/src/stores/useAuthStore';
import { useDriverMessages } from '@/src/i18n/useDriverMessages';
import {
  nextStep,
  shipmentAction,
  isCurrentShipment,
  statusLabel,
} from '@/src/presentation/shipmentPresentation';
import type { Shipment } from '@/src/models';

export default function ShipmentDetailsScreen() {
  const params = useLocalSearchParams<{ id: string | string[] }>();
  const id = typeof params.id === 'string' ? params.id : '';
  const driverId = useAuthStore((s) => s.driver?.driverId);
  return (
    <DriverShipmentDetails
      key={`${driverId}:${id}`}
      id={id}
      driverId={driverId}
    />
  );
}
function DriverShipmentDetails({
  id,
  driverId,
}: {
  id: string;
  driverId?: string;
}) {
  const router = useRouter();
  const { messages: m } = useDriverMessages();
  const driver = useAuthStore((s) => s.driver),
    resolution = useAuthStore((s) => s.resolutionStatus);
  const generation = useRef(0);
  const [state, setState] = useState<{
    shipment: Shipment | null;
    loading: boolean;
    error?: string;
  }>({ shipment: null, loading: true });
  const load = useCallback(async () => {
    const run = ++generation.current;
    const valid = () =>
      run === generation.current &&
      useAuthStore.getState().driver?.driverId === driverId;
    setState((old) => ({ ...old, loading: true, error: undefined }));
    try {
      if (!driverId) throw new Error('Sign in to view your assigned work.');
      if (!id) throw new Error('Consignment ID is missing from the route.');
      const result = await shipmentRepository.getShipmentById(id);
      if (!result.success) throw new Error(result.error.message);
      const shipment = result.data;
      if (
        !shipment ||
        (shipment.shipmentId !== id && shipment.publicRef !== id)
      )
        throw new Error('Consignment does not match the selected record.');
      if (isCurrentShipment(shipment) && shipment.assignedDriverId !== driverId)
        throw new Error(
          'This consignment is no longer assigned to this Driver. Refresh work.',
        );
      if (valid()) setState({ shipment, loading: false });
    } catch (error) {
      if (valid())
        setState((old) => ({
          ...old,
          loading: false,
          error:
            error instanceof Error
              ? error.message
              : 'Failed to load consignment details.',
        }));
    }
  }, [id, driverId]);
  useFocusEffect(
    useCallback(() => {
      void load();
      return () => {
        generation.current++;
      };
    }, [load]),
  );
  const shipment = state.shipment;
  const approved =
    resolution === 'authenticated_approved' && driver?.kycStatus === 'approved';
  const resolved = [
    'authenticated_approved',
    'authenticated_kyc_pending',
    'suspended',
  ].includes(resolution);
  const suspended =
    resolution === 'suspended' ||
    ['suspended', 'blocked'].includes(driver?.dutyStatus || '');
  const action = shipment ? shipmentAction(shipment) : null;
  const ended =
    shipment &&
    shipment.status !== 'delivered' &&
    ['completed', 'cancelled'].includes(shipment.assignmentStatus);
  const safe = () =>
    !state.loading &&
    !state.error &&
    useAuthStore.getState().driver?.driverId === driverId;
  const vehicle =
    shipment &&
    driver?.assignedVehicle?.vehicleId === shipment.assignedVehicleId
      ? driver.assignedVehicle
      : null;
  const label =
    shipment?.status === 'delivered'
      ? m.summary
      : shipment && ['allocated', 'at_pickup'].includes(shipment.status)
        ? m.pickupAction
        : m.tripAction;
  return (
    <ScreenWrapper
      scrollable
      contentContainerStyle={{
        width: '100%',
        maxWidth: 720,
        alignSelf: 'center',
      }}
      header={
        <Header
          title={driverCopy('Consignment Details')}
          showBack
          onBack={() => router.back()}
        />
      }
    >
      <View className="gap-4 pb-4">
        {state.loading && <LoadingIndicator label={m.loading} />}
        {state.error && (
          <ErrorState
            title={driverCopy('Could not load this consignment')}
            message={driverError(state.error)}
            retryTitle={m.retry}
            onRetry={load}
          />
        )}
        {shipment && !state.loading && !state.error && (
          <>
            <Card
              variant="primary"
              title={`${shipment.origin.city || m.unknownAddress} → ${shipment.destination.city || m.unknownAddress}`}
              subtitle={`${m.reference}: ${shipment.publicRef || shipment.shipmentId}`}
            >
              <View className="gap-3">
                <Badge
                  label={
                    ended
                      ? driverCopy('Assignment ended')
                      : statusLabel(
                          shipment.status,
                          m,
                          shipment.awaitingBuyerConfirmation,
                        )
                  }
                  variant={
                    shipment.status === 'delivered'
                      ? 'confirmed'
                      : ended ||
                          shipment.status === 'cancelled' ||
                          shipment.status === 'disputed'
                        ? 'neutral'
                        : 'assigned'
                  }
                />
                <Text className="font-work-bold text-on-surface">
                  {m.next}:{' '}
                  {ended
                    ? driverCopy(
                        'Assignment ended. Refresh work or contact Fleet before continuing.',
                      )
                    : nextStep(shipment, m)}
                </Text>
                {action && approved && (
                  <Button
                    title={label}
                    disabled={suspended}
                    onPress={() => {
                      if (safe() && !suspended) router.push(action as any);
                    }}
                  />
                )}
                {action && !approved && resolved && !suspended && (
                  <View className="gap-2">
                    <Text className="text-sm font-work text-on-surface-variant">
                      {m.kycHelp}
                    </Text>
                    <Button
                      title={m.kyc}
                      onPress={() => router.push('/(app)/kyc')}
                    />
                  </View>
                )}
                {action && !resolved && (
                  <Text className="text-sm font-work text-on-surface-variant">
                    {driverCopy(
                      'Refresh to check the current assignment before continuing.',
                    )}
                  </Text>
                )}
                {suspended && (
                  <Text className="text-sm font-work text-error">
                    {driverCopy(
                      'Your profile is currently suspended by fleet operations. Availability changes are disabled.',
                    )}
                  </Text>
                )}
                {!shipment.tripId && (
                  <Text className="text-sm font-work text-error">
                    {m.missingTrip}
                  </Text>
                )}
              </View>
            </Card>
            <Card title={driverCopy('Seller / pickup')}>
              <View className="gap-3">
                <Text className="font-work-bold text-on-surface">
                  {shipment.origin.name || m.unknownAddress}
                </Text>
                {Boolean(shipment.origin.addressLine) &&
                  shipment.origin.addressLine !== shipment.origin.name && (
                    <Text className="text-sm font-work text-on-surface-variant">
                      {shipment.origin.addressLine}
                    </Text>
                  )}
                <ShipmentContactCard kind="pickup" contact={shipment.origin} />
              </View>
            </Card>
            <Card title={driverCopy('Buyer / delivery')}>
              <View className="gap-3">
                <Text className="font-work-bold text-on-surface">
                  {shipment.destination.name || m.unknownAddress}
                </Text>
                {Boolean(shipment.destination.addressLine) &&
                  shipment.destination.addressLine !==
                    shipment.destination.name && (
                    <Text className="text-sm font-work text-on-surface-variant">
                      {shipment.destination.addressLine}
                    </Text>
                  )}
                <ShipmentContactCard
                  kind="delivery"
                  contact={shipment.destination}
                />
              </View>
            </Card>
            <Card title={driverCopy('Cargo details')}>
              <View className="gap-3">
                <ShipmentCargoFacts shipment={shipment} />
                {shipment.cargoItemSource !== 'CARGO_TOTALS' &&
                shipment.cargoItems?.length ? (
                  shipment.cargoItems.map((item) => (
                    <View
                      key={item.itemId}
                      className="gap-1 border-t border-outline-variant pt-3"
                    >
                      <Text className="font-work-bold text-on-surface">
                        {item.description ||
                          driverCopy('Commercial Freight Cargo')}
                      </Text>
                      <Text className="text-sm font-work text-on-surface-variant">
                        {driverCopy('Quantity')}:{' '}
                        {Number.isFinite(item.expectedQuantity)
                          ? item.expectedQuantity.toLocaleString(driverLocale())
                          : driverCopy('Unknown')}{' '}
                        {item.unit || driverCopy('Unit unavailable')}
                      </Text>
                      {typeof item.isHazardous === 'boolean' && (
                        <Text className="text-sm font-work text-on-surface-variant">
                          {driverLabel(
                            item.isHazardous ? 'HAZARDOUS' : 'NON-HAZARDOUS',
                          )}
                        </Text>
                      )}
                    </View>
                  ))
                ) : (
                  <Text className="text-sm font-work text-on-surface-variant">
                    {driverCopy('No item details were supplied.')}
                  </Text>
                )}
                {Boolean(shipment.instructions) && (
                  <Text className="text-sm font-work text-on-surface">
                    {shipment.instructions}
                  </Text>
                )}
              </View>
            </Card>
            <Card title={driverCopy('Assigned vehicle')}>
              <View className="gap-2">
                <Text className="font-work-bold text-on-surface">
                  {vehicle?.plateNumber ||
                    driverCopy('Vehicle details unavailable')}
                </Text>
                {Boolean(vehicle?.model) && (
                  <Text className="text-sm font-work text-on-surface-variant">
                    {vehicle?.model}
                  </Text>
                )}
                {!vehicle && (
                  <Text className="text-sm font-work text-on-surface-variant">
                    {driverCopy(
                      'No current vehicle details match this assignment.',
                    )}
                  </Text>
                )}
                <Text className="text-xs font-work text-on-surface-variant">
                  {driverCopy(
                    'Fleet Assigned • Vehicle cannot be replaced by driver without dispatcher authorization.',
                  )}
                </Text>
              </View>
            </Card>
            <ShipmentRecordDetails shipment={shipment} />
            {shipment.tripId && !ended && shipment.status !== 'cancelled' && (
              <Button
                title={driverCopy('E-WAY BILL AVAILABILITY')}
                variant="outline"
                onPress={() => {
                  if (safe())
                    router.push({
                      pathname: '/(app)/trip/eway-bill',
                      params: {
                        tripId: shipment.tripId!,
                        consignmentId: shipment.shipmentId,
                      },
                    });
                }}
              />
            )}
          </>
        )}
        <Button
          title={m.refresh}
          variant="outline"
          loading={state.loading}
          onPress={load}
        />
        <Button
          title={m.queue}
          variant="outline"
          onPress={() => router.push('/(app)/(tabs)/shipments')}
        />
      </View>
    </ScreenWrapper>
  );
}
