import { useAuthStore } from '@/src/stores/useAuthStore';
import {
  driverLabel,
  driverLocale,
  driverError,
  driverCopy,
  useAppLanguage,
} from '@/src/i18n/copy';
import { Text } from '@/src/i18n/NativeText';

import React, { useState, useCallback } from 'react';
import { useInitialLoad } from '@/src/hooks/useInitialLoad';
import { View, ScrollView, Image } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  AlertTriangle,
  Clock,
  Truck,
  ShieldAlert,
  Calendar,
  Image as ImageIcon,
} from 'lucide-react-native';
import {
  ScreenWrapper,
  Header,
  Card,
  Badge,
  Button,
  LoadingIndicator,
  ErrorState,
  type BadgeVariant,
} from '@/src/components';
import {
  incidentRepository,
  tripRepository,
  evidenceRepository,
} from '@/src/repositories';
import { APP_CONFIG } from '@/src/constants/config';
import type {
  IncidentReport,
  Trip,
  EvidenceItem,
  IncidentCategory,
} from '@/src/models';

const CATEGORY_LABELS: Record<
  IncidentCategory,
  { label: string; variant: BadgeVariant }
> = {
  breakdown: { label: 'Vehicle Breakdown', variant: 'pending' },
  cargo_damage: { label: 'Cargo Damage / Discrepancy', variant: 'pending' },
  roadblock: { label: 'Highway Roadblock / Delay', variant: 'neutral' },
  accident: { label: 'Traffic Collision / Accident', variant: 'blocked' },
  toll_dispute: { label: 'FASTag / Toll Dispute', variant: 'neutral' },
  other: { label: 'Other Operational Exception', variant: 'neutral' },
};

export default function IncidentDetailsScreen() {
  const driverId = useAuthStore((state) => state.driver?.driverId);
  const { id } = useLocalSearchParams<{ id?: string }>();
  return (
    <IncidentDetailsContent
      key={`${driverId || 'signed-out'}:${id || 'active'}`}
    />
  );
}
function IncidentDetailsContent() {
  useAppLanguage();

  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const [incident, setIncident] = useState<IncidentReport | null>(null);
  const [trip, setTrip] = useState<Trip | null>(null);
  const [evidenceItems, setEvidenceItems] = useState<EvidenceItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadIncidentData = useCallback(async () => {
    if (!id) {
      setError('Incident ID is required to view incident status.');
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      setError(null);
      setEvidenceItems([]);

      const incRes = await incidentRepository.getIncidentById(id);
      if (!incRes.success) {
        setError(incRes.error.message);
        setIsLoading(false);
        return;
      }

      setIncident(incRes.data);

      // Load associated trip
      const tripRes = await tripRepository.getTripById(incRes.data.tripId);
      if (tripRes.success) {
        setTrip(tripRes.data);
      }

      // Load associated evidence if any
      if (incRes.data.evidenceIds && incRes.data.evidenceIds.length > 0) {
        const evdRes = await evidenceRepository.getEvidenceByTrip(
          incRes.data.tripId,
        );
        if (evdRes.success) {
          const matched = evdRes.data.filter((e) =>
            incRes.data.evidenceIds.includes(e.evidenceId),
          );
          setEvidenceItems(matched);
        }
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load incident report details.');
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useInitialLoad(loadIncidentData);

  if (isLoading) {
    return (
      <ScreenWrapper>
        <Header
          title={driverCopy('Incident Status')}
          subtitle={id || driverCopy('Details')}
          showBack
          onBack={() => router.back()}
        />
        <View className="flex-1 items-center justify-center p-6">
          <LoadingIndicator
            label={driverCopy('RESOLVING INCIDENT DOSSIER...')}
          />
        </View>
      </ScreenWrapper>
    );
  }

  if (error || !incident) {
    return (
      <ScreenWrapper>
        <Header
          title={driverCopy('Incident Status')}
          subtitle={id || driverCopy('Error')}
          showBack
          onBack={() => router.back()}
        />
        <View className="flex-1 p-4 justify-center">
          <ErrorState
            title={driverCopy('Incident Report Not Found')}
            message={driverError(
              error ||
                driverCopy(
                  'Could not load incident report for reference: {value0}',
                  { value0: id },
                ),
            )}
            onRetry={loadIncidentData}
          />
        </View>
      </ScreenWrapper>
    );
  }

  const categoryMeta = CATEGORY_LABELS[incident.category] || {
    label: incident.category,
    variant: 'default' as const,
  };

  const reportedDate = new Date(incident.reportedAt).toLocaleString(
    driverLocale(),
    {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    },
  );

  const triageDeadlineDate = new Date(incident.triageDeadline).toLocaleString(
    driverLocale(),
    {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    },
  );

  return (
    <ScreenWrapper
      scrollable={false}
      header={
        <Header
          title={driverCopy('Incident Status')}
          subtitle={driverCopy('Incident reference ends {value0}', {
            value0: incident.incidentId.slice(-8),
          })}
          showBack
          onBack={() => router.back()}
          rightAction={
            <Badge
              label={
                incident.syncStatus !== 'confirmed'
                  ? driverCopy('Server confirmation pending')
                  : driverCopy('SYNCED')
              }
              variant={
                incident.syncStatus !== 'confirmed' ? 'pending' : 'confirmed'
              }
            />
          }
        />
      }
    >
      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingBottom: 40,
          width: '100%',
          maxWidth: 720,
          alignSelf: 'center',
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Truth in Reporting / Operational Status Banner */}
        <Card level={2} className="mb-4 bg-status-pending-bg border-[#FDE68A]">
          <View className="flex-row items-start">
            <AlertTriangle size={20} color="#B45309" />
            <View className="ml-3 flex-1">
              <Text className="text-xs font-mono-bold text-[#B45309] tracking-wide uppercase">
                {incident.syncStatus !== 'confirmed'
                  ? driverCopy('Server confirmation pending')
                  : driverCopy('RECEIVED BY THE SERVER')}
              </Text>
              <Text className="text-[11px] font-work text-[#92400E] mt-1 leading-relaxed">
                {incident.syncStatus !== 'confirmed'
                  ? driverCopy(
                      'This device has not confirmed receipt. Check Sync Queue before retrying.',
                    )
                  : driverCopy(
                      'The server has recorded this report. An operations response is still pending.',
                    )}
              </Text>
            </View>
          </View>
        </Card>

        {/* 2. Incident Summary Card */}
        <Card
          level={1}
          subtitle={driverCopy('INCIDENT DOSSIER')}
          title={driverCopy('Report Overview')}
          className="mb-4"
        >
          <View className="pb-3 border-b border-outline">
            <View className="flex-row items-center justify-between mb-2">
              <Text className="text-[10px] font-mono text-on-surface-variant uppercase">
                {driverCopy('CATEGORY')}
              </Text>
              <Badge
                label={driverLabel(categoryMeta.label)}
                variant={categoryMeta.variant}
              />
            </View>

            <View className="flex-row items-center justify-between">
              <Text className="text-[10px] font-mono text-on-surface-variant uppercase">
                {driverCopy('REFERENCE NUMBER')}
              </Text>
              <Text className="text-xs font-mono-bold text-on-surface">
                {incident.incidentId}
              </Text>
            </View>
          </View>

          <View className="py-3 border-b border-outline">
            <View className="flex-row items-center justify-between mb-2">
              <View className="flex-row items-center">
                <Calendar size={12} color="#4B6355" />
                <Text className="text-[10px] font-mono text-on-surface-variant ml-1 uppercase">
                  {driverCopy('RECORDED AT')}
                </Text>
              </View>
              <Text className="text-xs font-mono text-on-surface">
                {reportedDate}
              </Text>
            </View>

            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center">
                <Clock size={12} color="#4B6355" />
                <Text className="text-[10px] font-mono text-on-surface-variant ml-1 uppercase">
                  {driverCopy('TRIAGE TARGET (48H PRD)')}
                </Text>
              </View>
              <Text className="text-xs font-mono-bold text-[#B45309]">
                {triageDeadlineDate}
              </Text>
            </View>
          </View>

          {trip && (
            <View className="pt-3">
              <View className="flex-row items-center justify-between mb-1.5">
                <View className="flex-row items-center">
                  <Truck size={12} color="#4B6355" />
                  <Text className="text-[10px] font-mono text-on-surface-variant ml-1 uppercase">
                    {driverCopy('LINKED TRIP')}
                  </Text>
                </View>
                <Text className="text-xs font-mono-bold text-on-surface">
                  {trip.tripId}
                </Text>
              </View>

              <View className="flex-row items-center justify-between">
                <Text className="text-[10px] font-mono text-on-surface-variant uppercase">
                  {driverCopy('ROUTE CORRIDOR')}
                </Text>
                <Text className="text-xs font-space-bold text-on-surface">
                  {trip.origin.city} → {trip.destination.city}
                </Text>
              </View>
            </View>
          )}
        </Card>

        {/* 3. Driver Explanation & Context */}
        <Card
          level={1}
          subtitle={driverCopy('DRIVER STATEMENT')}
          title={driverCopy('Incident Explanation')}
          className="mb-4"
        >
          <View className="p-3 bg-surface-lowest rounded border border-outline">
            <Text className="text-xs font-work text-on-surface leading-relaxed">
              {incident.description}
            </Text>
          </View>
        </Card>

        {/* 4. Supporting Photo Evidence Gallery */}
        <Card
          level={1}
          subtitle={driverCopy('SUPPORTING PROOF')}
          title={driverCopy('Attached Evidence')}
          className="mb-4"
        >
          {evidenceItems.length > 0 ? (
            <View>
              <Text className="text-xs font-work text-on-surface-variant mb-3">
                {driverCopy(
                  'Supporting photos linked to this report: {value0}',
                  {
                    value0: incident.evidenceIds.length,
                  },
                )}
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View className="flex-row gap-2.5">
                  {evidenceItems.map((item) => (
                    <View
                      key={item.evidenceId}
                      className="w-28 h-28 rounded overflow-hidden border border-outline bg-surface-lowest"
                    >
                      <Image
                        source={{ uri: item.localUri }}
                        className="w-full h-full"
                        resizeMode="cover"
                      />
                    </View>
                  ))}
                </View>
              </ScrollView>
            </View>
          ) : (
            <View className="p-3 bg-surface-lowest rounded border border-outline items-center justify-center">
              <ImageIcon size={20} color="#A8A29E" />
              <Text className="text-xs font-work text-on-surface-variant mt-1.5">
                {incident.evidenceIds.length > 0
                  ? driverCopy(
                      '{value0} photos are linked on the server but are not cached on this device.',
                      { value0: incident.evidenceIds.length },
                    )
                  : driverCopy(
                      'No supporting photos were attached to this report.',
                    )}
              </Text>
            </View>
          )}
        </Card>

        {/* 5. Operations Response Notice */}
        <Card level={2} className="mb-6">
          <View className="flex-row items-start">
            <ShieldAlert size={16} color="#4B6355" />
            <View className="ml-2.5 flex-1">
              <Text className="text-xs font-space-bold text-on-surface">
                {driverCopy('48-Hour Operational Triage Target')}
              </Text>
              <Text className="text-[11px] font-work text-on-surface-variant mt-1 leading-relaxed">
                {driverCopy(
                  '{value0} control desk prioritizes highway incidents according to safety severity. Mechanical breakdowns and roadblock diversions receive prioritized routing support.',
                  { value0: APP_CONFIG.BRAND_NAME },
                )}
              </Text>
            </View>
          </View>
        </Card>

        {/* 6. Navigation Actions */}
        <View className="flex-col gap-2.5">
          <Button
            title={driverCopy('RETURN TO ACTIVE TRIP CONSOLE')}
            variant="primary"
            size="lg"
            onPress={() => {
              if (trip) {
                router.replace({
                  pathname: '/(app)/trip/active',
                  params: { tripId: trip.tripId },
                });
              } else {
                router.replace('/(app)/(tabs)');
              }
            }}
          />

          <Button
            title={driverCopy('← BACK TO DASHBOARD')}
            variant="outline"
            size="md"
            onPress={() => router.replace('/(app)/(tabs)')}
          />
        </View>
      </ScrollView>
    </ScreenWrapper>
  );
}
