import {
  driverLabel,
  driverStatus,
  driverLocale,
  driverError,
  driverCopy,
  useAppLanguage,
} from '@/src/i18n/copy';

import { Text } from '@/src/i18n/NativeText';

import React, { useCallback, useState } from 'react';
import { TouchableOpacity, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { AlertTriangle, ChevronRight } from 'lucide-react-native';
import { incidentRepository } from '@/src/repositories';
import type { IncidentCategory, IncidentReport } from '@/src/models';
import { Card } from '@/src/components/ui/Card';
import { Badge, type BadgeVariant } from '@/src/components/ui/Badge';
import { LoadingIndicator } from '@/src/components/ui/LoadingIndicator';
import { ErrorState } from '@/src/components/feedback/ErrorState';
import { EmptyState } from '@/src/components/feedback/EmptyState';

const CATEGORY_LABELS: Record<IncidentCategory, string> = {
  breakdown: 'Breakdown',
  cargo_damage: 'Cargo Damage',
  roadblock: 'Roadblock',
  accident: 'Accident',
  toll_dispute: 'Toll Dispute',
  other: 'Other',
};

function statusVariant(status: string): BadgeVariant {
  const normalized = status.toLowerCase();
  if (normalized === 'resolved' || normalized === 'closed') return 'confirmed';
  if (normalized === 'responded' || normalized === 'under_review')
    return 'assigned';
  if (normalized === 'open' || normalized === 'submitted') return 'pending';
  return 'neutral';
}

export interface TripIncidentHistoryProps {
  tripId: string;
  onSelectIncident?: (incidentId: string) => void;
}

export function TripIncidentHistory({
  tripId,
  onSelectIncident,
}: TripIncidentHistoryProps) {
  useAppLanguage();

  const router = useRouter();
  const [incidents, setIncidents] = useState<IncidentReport[] | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchIncidents = useCallback(async () => {
    try {
      const res = await incidentRepository.getIncidentsByTrip(tripId);
      if (!res.success || !Array.isArray(res.data)) {
        setIncidents(null);
        setError(
          !res.success
            ? res.error.message || 'Could not load trip incidents.'
            : 'Invalid incident list response.',
        );
        return;
      }
      setError(null);
      setIncidents(res.data);
    } catch (err: any) {
      setIncidents(null);
      setError(err?.message || 'Could not load trip incidents.');
    } finally {
      setIsLoading(false);
    }
  }, [tripId]);

  const handleRetry = useCallback(() => {
    setIsLoading(true);
    setError(null);
    void fetchIncidents();
  }, [fetchIncidents]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      incidentRepository
        .getIncidentsByTrip(tripId)
        .then((res) => {
          if (!active) return;
          if (!res.success || !Array.isArray(res.data)) {
            setIncidents(null);
            setError(
              !res.success
                ? res.error.message || 'Could not load trip incidents.'
                : 'Invalid incident list response.',
            );
            return;
          }
          setError(null);
          setIncidents(res.data);
        })
        .catch((err: any) => {
          if (!active) return;
          setIncidents(null);
          setError(err?.message || 'Could not load trip incidents.');
        })
        .finally(() => {
          if (active) setIsLoading(false);
        });
      return () => {
        active = false;
      };
    }, [tripId]),
  );

  const handleOpenIncident = (incidentId: string) => {
    if (onSelectIncident) {
      onSelectIncident(incidentId);
      return;
    }
    router.push({
      pathname: '/(app)/incident/[id]',
      params: { id: incidentId },
    });
  };

  return (
    <Card
      level={1}
      subtitle={driverCopy('CONNECTED INCIDENT HISTORY')}
      title={driverCopy('Trip Incident Reports')}
      className="mb-4"
    >
      {isLoading ? (
        <LoadingIndicator label={driverCopy('Loading incident history...')} />
      ) : error ? (
        <ErrorState
          title={driverCopy('Could Not Load Incidents')}
          message={driverError(error)}
          onRetry={handleRetry}
          retryTitle={driverCopy('RETRY INCIDENT HISTORY')}
        />
      ) : !incidents || incidents.length === 0 ? (
        <EmptyState
          title={driverCopy('No Incidents Reported')}
          description={driverCopy(
            'No road, cargo, or breakdown incidents have been filed for this trip.',
          )}
        />
      ) : (
        <View className="flex-col gap-2.5">
          {incidents.map((item) => {
            const categoryLabel =
              CATEGORY_LABELS[item.category] || item.category;
            const reportedAt = new Date(item.reportedAt).toLocaleString(
              driverLocale(),
              {
                day: '2-digit',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              },
            );

            return (
              <TouchableOpacity
                key={item.incidentId}
                activeOpacity={0.8}
                accessibilityRole="button"
                onPress={() => handleOpenIncident(item.incidentId)}
                className="flex-row items-center justify-between p-3 bg-surface-subtle rounded-lg border border-outline"
              >
                <View className="flex-1 pr-2">
                  <View className="flex-row items-center justify-between mb-1">
                    <View className="flex-row items-center gap-1.5">
                      <AlertTriangle size={14} color="#D97706" />
                      <Text className="text-xs font-space-bold text-on-surface">
                        {driverLabel(categoryLabel)}
                      </Text>
                    </View>
                    <Badge
                      label={driverStatus(item.status.toUpperCase())}
                      variant={statusVariant(item.status)}
                      size="sm"
                    />
                  </View>
                  <Text
                    className="text-xs font-work text-on-surface-variant"
                    numberOfLines={2}
                  >
                    {item.description}
                  </Text>
                  <Text className="text-[10px] font-mono text-on-surface-variant mt-1">
                    {reportedAt}
                    {item.evidenceIds.length > 0
                      ? driverCopy(
                          item.evidenceIds.length === 1
                            ? ' • {value0} photo'
                            : ' • {value0} photos',
                          {
                            value0: item.evidenceIds.length,
                          },
                        )
                      : ''}
                  </Text>
                </View>
                <ChevronRight size={16} color="#A8A29E" />
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </Card>
  );
}
