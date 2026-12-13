import {
  driverLabel,
  driverError,
  driverCopy,
  useAppLanguage,
} from '@/src/i18n/copy';
import { Text, TextInput } from '@/src/i18n/NativeText';

import { TripLocationContext } from '@/src/components/trip/TripLocationContext';
import React, { useState, useCallback } from 'react';
import { useInitialLoad } from '@/src/hooks/useInitialLoad';
import { View, ScrollView, TouchableOpacity, Image, Alert } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Camera, Image as ImageIcon, Trash2, Info } from 'lucide-react-native';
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
  incidentRepository,
  evidenceRepository,
} from '@/src/repositories';
import { useAuthStore } from '@/src/stores/useAuthStore';
import type { Trip, IncidentCategory } from '@/src/models';

interface CategoryOption {
  code: IncidentCategory;
  label: string;
  description: string;
}

const CATEGORY_OPTIONS: CategoryOption[] = [
  {
    code: 'breakdown',
    label: 'Vehicle Breakdown',
    description:
      'Engine failure, tyre puncture, transmission issue, or mechanical fault',
  },
  {
    code: 'cargo_damage',
    label: 'Cargo Damage / Discrepancy',
    description:
      'Packaging tears, moisture ingress, load shifting, or carton abrasions',
  },
  {
    code: 'roadblock',
    label: 'Highway Roadblock / Delay',
    description:
      'Highway construction, police diversion, roadblock, or route obstruction',
  },
  {
    code: 'accident',
    label: 'Traffic Collision / Accident',
    description:
      'Collision, graze, or accident involving your vehicle or third party',
  },
  {
    code: 'toll_dispute',
    label: 'FASTag / Toll Plaza Dispute',
    description:
      'Plaza FASTag deduction error, barrier failure, or unmapped toll',
  },
  {
    code: 'other',
    label: 'Other Exception',
    description: 'Documentation dispute or other operational disruption',
  },
];

export default function ReportIncidentScreen() {
  useAppLanguage();

  const { tripId } = useLocalSearchParams<{ tripId?: string }>();
  const router = useRouter();

  const resolutionStatus = useAuthStore((s) => s.resolutionStatus);

  const [trip, setTrip] = useState<Trip | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Form State
  const [selectedCategory, setSelectedCategory] =
    useState<IncidentCategory>('breakdown');
  const [description, setDescription] = useState<string>('');
  const [attachedUris, setAttachedUris] = useState<string[]>([]);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      if (resolutionStatus === 'idle') {
        await useAuthStore.getState().resolveSession();
      }

      let targetTrip: Trip | null = null;
      if (tripId) {
        const tripRes = await tripRepository.getTripById(tripId);
        if (tripRes.success && tripRes.data) {
          targetTrip = tripRes.data;
        }
      }

      if (!targetTrip) {
        const activeRes = await tripRepository.getActiveTrip();
        if (activeRes.success && activeRes.data) {
          targetTrip = activeRes.data;
        } else {
          const historyRes = await tripRepository.getTripHistory();
          if (historyRes.success && historyRes.data.length > 0) {
            targetTrip = historyRes.data[0];
          }
        }
      }

      if (!targetTrip) {
        setError('No active trip found to associate incident with.');
        return;
      }

      setTrip(targetTrip);
    } catch (err: any) {
      setError(
        err?.message || 'Failed to load trip context for incident reporting.',
      );
    } finally {
      setIsLoading(false);
    }
  }, [tripId, resolutionStatus]);

  useInitialLoad(loadData);

  // Image Attachment Handlers
  const handleCapturePhoto = async (source: 'camera' | 'gallery') => {
    if (attachedUris.length >= 5) {
      Alert.alert(
        driverCopy('Photo limit'),
        driverCopy('Attach up to five incident photos.'),
      );
      return;
    }
    try {
      if (source === 'camera') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          Alert.alert(
            driverCopy('Camera Access Required'),
            driverCopy(
              'Please enable camera permissions to photograph incident evidence.',
            ),
          );
          return;
        }

        const result = await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          quality: 0.8,
        });

        if (!result.canceled && result.assets && result.assets.length > 0) {
          setAttachedUris((prev) => [...prev, result.assets[0].uri]);
        }
      } else {
        const permission =
          await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          Alert.alert(
            driverCopy('Gallery Access Required'),
            driverCopy(
              'Please enable photo library permissions to select photo files.',
            ),
          );
          return;
        }

        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          quality: 0.8,
        });

        if (!result.canceled && result.assets && result.assets.length > 0) {
          setAttachedUris((prev) => [...prev, result.assets[0].uri]);
        }
      }
    } catch {
      Alert.alert(
        driverCopy('Photo Unavailable'),
        driverCopy(
          'Could not capture or select a photo on this device. Please try again.',
        ),
      );
    }
  };

  const handleRemovePhoto = (index: number) => {
    setAttachedUris((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async () => {
    if (!trip || isSubmitting) return;

    if (description.trim().length < 10) {
      Alert.alert(
        driverCopy('Description Required'),
        driverCopy(
          'Please provide a detailed description of the incident (at least 10 characters) explaining the situation on the road.',
        ),
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const now = new Date().toISOString();
      const evidenceIds: string[] = [];

      // Upload photos before submitting; a failed upload must not become a text-only success.
      for (const uri of attachedUris) {
        const evdRes = await evidenceRepository.saveEvidencePhoto({
          tripId: trip.tripId,
          stage: 'pickup', // default stage
          type: 'incident_photo',
          localUri: uri,
          capturedAt: now,
        });
        if (!evdRes.success) {
          Alert.alert(
            driverCopy('Photo upload failed'),
            driverError(
              `${evdRes.error.message} Remove the photo to queue a text-only report, or retry when online.`,
            ),
          );
          return;
        }
        evidenceIds.push(evdRes.data.evidenceId);
      }

      // Record incident report
      const incidentRes = await incidentRepository.reportIncident({
        tripId: trip.tripId,
        category: selectedCategory,
        description: description.trim(),
        evidenceIds,
      });

      if (!incidentRes.success) {
        Alert.alert(
          driverCopy('Reporting Error'),
          driverError(incidentRes.error),
        );
        setIsSubmitting(false);
        return;
      }

      const isLocal = incidentRes.data.syncStatus !== 'confirmed';
      Alert.alert(
        isLocal ? 'Saved on this device' : 'Incident sent',
        isLocal
          ? 'The operations desk has not received this report yet. Open Sync Queue to track delivery.'
          : 'The server confirmed this incident report.',
        [
          {
            text: isLocal ? 'View Sync Queue' : 'View Incident Status',
            onPress: () =>
              isLocal
                ? router.replace('/(app)/sync')
                : router.replace({
                    pathname: '/(app)/incident/[id]',
                    params: { id: incidentRes.data.incidentId },
                  }),
          },
        ],
      );
    } catch (err: any) {
      Alert.alert(
        driverCopy('Error'),
        driverError(err?.message || 'Failed to submit incident report.'),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <ScreenWrapper>
        <Header
          title={driverCopy('Report Incident')}
          showBack
          onBack={() => router.back()}
        />
        <View className="flex-1 justify-center items-center p-6">
          <LoadingIndicator
            label={driverCopy('Loading incident reporting context...')}
          />
        </View>
      </ScreenWrapper>
    );
  }

  if (error || !trip) {
    return (
      <ScreenWrapper>
        <Header
          title={driverCopy('Report Incident')}
          showBack
          onBack={() => router.back()}
        />
        <View className="flex-1 p-4 justify-center">
          <ErrorState
            message={driverError(
              error || driverCopy('Trip context not found.'),
            )}
            onRetry={loadData}
          />
        </View>
      </ScreenWrapper>
    );
  }

  return (
    <ScreenWrapper
      scrollable={false}
      header={
        <Header
          title={driverCopy('Report Incident')}
          subtitle={trip.tripId}
          showBack
          onBack={() => router.back()}
        />
      }
    >
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 50 }}
        showsVerticalScrollIndicator={false}
      >
        <TripLocationContext trip={trip} />
        {/* 1. Truth in Operations Notice */}
        <View className="bg-surface-subtle p-3 rounded-lg border border-outline mb-3">
          <View className="flex-row items-center">
            <Info size={14} color="#B45309" />
            <Text className="text-[11px] font-mono-bold text-primary ml-1.5 uppercase">
              {driverCopy('INCIDENT REPORTING')}
            </Text>
          </View>
          <Text className="text-xs font-work text-on-surface-variant mt-1 leading-relaxed">
            {driverCopy(
              'Text-only reports can wait in the sync queue when offline. Attached photos must upload before the report is submitted. The operations desk receives the report after server confirmation.',
            )}
          </Text>
        </View>

        {/* 2. Corridor Context */}
        <Card level={2} className="mb-3">
          <View className="flex-row items-center justify-between">
            <View>
              <Text className="text-[10px] font-mono text-on-surface-variant uppercase">
                {driverCopy('ACTIVE CORRIDOR')}
              </Text>
              <Text className="text-sm font-space-bold text-on-surface mt-0.5">
                {trip.origin.city} → {trip.destination.city}
              </Text>
            </View>
            <View className="items-end">
              <Text className="text-[10px] font-mono text-on-surface-variant uppercase">
                {driverCopy('VEHICLE')}
              </Text>
              <Text className="text-xs font-mono-bold text-on-surface mt-0.5">
                {trip.vehicleId}
              </Text>
            </View>
          </View>
        </Card>

        {/* 3. Category Selection */}
        <Text className="text-xs font-mono-bold text-on-surface-variant uppercase tracking-wider mb-2 px-1">
          {driverCopy('INCIDENT CLASSIFICATION *')}
        </Text>

        <View className="flex-col gap-2 mb-4">
          {CATEGORY_OPTIONS.map((cat) => {
            const isSelected = selectedCategory === cat.code;
            return (
              <TouchableOpacity
                key={cat.code}
                activeOpacity={0.8}
                onPress={() => setSelectedCategory(cat.code)}
                className={`p-3 rounded border ${
                  isSelected
                    ? 'bg-primary/5 border-primary'
                    : 'bg-surface border-outline'
                }`}
              >
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center flex-1 pr-2">
                    <View
                      className={`w-4 h-4 rounded-full border items-center justify-center mr-2.5 ${
                        isSelected
                          ? 'border-primary bg-primary'
                          : 'border-outline-variant bg-transparent'
                      }`}
                    >
                      {isSelected && (
                        <View className="w-1.5 h-1.5 rounded-full bg-white" />
                      )}
                    </View>
                    <Text
                      className={`text-xs font-space-bold ${isSelected ? 'text-primary' : 'text-on-surface'}`}
                    >
                      {driverLabel(cat.label)}
                    </Text>
                  </View>
                  <Badge
                    label={cat.code.toUpperCase()}
                    variant={isSelected ? 'assigned' : 'neutral'}
                    size="sm"
                  />
                </View>
                <Text className="text-[11px] font-work text-on-surface-variant mt-1.5 ml-6 leading-relaxed">
                  {driverLabel(cat.description)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* 4. Incident Description Input */}
        <Card
          level={1}
          subtitle={driverCopy('EXPLANATION')}
          title={driverCopy('Detailed Incident Description *')}
          className="mb-3"
        >
          <Text className="text-xs font-work text-on-surface-variant mb-2">
            {driverCopy(
              'Describe the location, nature of delay or mechanical problem, and any immediate actions taken:',
            )}
          </Text>

          <TextInput
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={4}
            placeholder={driverCopy(
              'e.g. Right rear dual tyre puncture near Ghoti toll plaza on NH44. Vehicle parked safely in service lane. Awaiting mobile tyre technician.',
            )}
            placeholderTextColor="#A8A29E"
            className="bg-surface-lowest border border-outline rounded p-3 text-xs font-work text-on-surface min-h-[90px]"
            textAlignVertical="top"
          />

          <View className="flex-row justify-between items-center mt-2">
            <Text className="text-[10px] font-mono text-on-surface-variant">
              {driverCopy('Minimum 10 characters')}
            </Text>
            <Text className="text-[10px] font-mono text-on-surface-variant">
              {driverCopy('{value0} characters', {
                value0: description.length,
              })}
            </Text>
          </View>
        </Card>

        {/* 5. Optional Supporting Photo Evidence */}
        <Card
          level={1}
          subtitle={driverCopy('OPTIONAL EVIDENCE')}
          title={driverCopy('Supporting Photos')}
          className="mb-4"
        >
          <Text className="text-xs font-work text-on-surface-variant mb-3">
            {driverCopy(
              'Attach photo proof of vehicle component, highway obstruction, or damaged goods (optional):',
            )}
          </Text>

          {attachedUris.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="mb-3"
            >
              <View className="flex-row gap-2.5">
                {attachedUris.map((uri, idx) => (
                  <View
                    key={idx}
                    className="relative w-24 h-24 rounded overflow-hidden border border-outline bg-surface-lowest"
                  >
                    <Image
                      source={{ uri }}
                      className="w-full h-full"
                      resizeMode="cover"
                    />
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => handleRemovePhoto(idx)}
                      className="absolute top-1 right-1 bg-black/70 p-1 rounded-full"
                    >
                      <Trash2 size={12} color="#FFFFFF" />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            </ScrollView>
          )}

          <View className="flex-row gap-2">
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => handleCapturePhoto('camera')}
              className="flex-1 bg-surface border border-outline p-2.5 rounded items-center justify-center flex-row"
            >
              <Camera size={14} color="#4B6355" />
              <Text className="text-xs font-mono-bold text-on-surface ml-1.5">
                {driverCopy('CAMERA')}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => handleCapturePhoto('gallery')}
              className="flex-1 bg-surface border border-outline p-2.5 rounded items-center justify-center flex-row"
            >
              <ImageIcon size={14} color="#4B6355" />
              <Text className="text-xs font-mono-bold text-on-surface ml-1.5">
                {driverCopy('GALLERY')}
              </Text>
            </TouchableOpacity>
          </View>
        </Card>

        {/* 6. Submission Button */}
        <Button
          title={driverCopy('SUBMIT INCIDENT REPORT →')}
          variant="primary"
          size="lg"
          loading={isSubmitting}
          disabled={isSubmitting || description.trim().length < 10}
          onPress={handleSubmit}
        />
      </ScrollView>
    </ScreenWrapper>
  );
}
