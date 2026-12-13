import {
  driverLocale,
  driverStatus,
  driverLabel,
  driverError,
  driverCopy,
  useAppLanguage,
} from '@/src/i18n/copy';

import { Text, TextInput } from '@/src/i18n/NativeText';

import React, { useState, useCallback } from 'react';
import { useInitialLoad } from '@/src/hooks/useInitialLoad';
import { View, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ClipboardCheck,
  CheckCircle2,
  Circle,
  Truck,
  ShieldCheck,
  Save,
  MessageSquare,
  ChevronDown,
  ChevronUp,
} from 'lucide-react-native';
import {
  ScreenWrapper,
  Header,
  Card,
  Badge,
  Button,
  LoadingIndicator,
  ErrorState,
} from '@/src/components';
import { tripRepository } from '@/src/repositories';
import { mapStopAddress } from '@/src/services/api/stopAddress';
import { useAuthStore } from '@/src/stores/useAuthStore';
import type { Trip, TripChecklist, ChecklistCategory } from '@/src/models/trip';

function getCategoryMeta(category: ChecklistCategory): {
  label: string;
  variant: 'assigned' | 'pending' | 'chassis';
} {
  switch (category) {
    case 'vehicle_safety':
      return { label: driverCopy('VEHICLE SAFETY'), variant: 'chassis' };
    case 'cargo_securing':
      return { label: driverCopy('CARGO SECURING'), variant: 'assigned' };
    case 'statutory_weighbridge':
      return { label: driverCopy('STATUTORY SCALE'), variant: 'pending' };
    default:
      return { label: driverCopy('CHECK'), variant: 'chassis' };
  }
}

export default function PreLoadChecklistScreen() {
  useAppLanguage();

  const { tripId, consignmentId } = useLocalSearchParams<{
    tripId?: string;
    consignmentId?: string;
  }>();
  const router = useRouter();

  const driver = useAuthStore((s) => s.driver);
  const resolutionStatus = useAuthStore((s) => s.resolutionStatus);
  const isApproved = driver?.kycStatus === 'approved';

  const [trip, setTrip] = useState<Trip | null>(null);
  const [checklist, setChecklist] = useState<TripChecklist | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedNotes, setExpandedNotes] = useState<Record<string, boolean>>(
    {},
  );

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

      if (!targetTrip && !tripId) {
        const historyRes = await tripRepository.getTripHistory();
        if (historyRes.success && historyRes.data.length > 0) {
          targetTrip =
            historyRes.data.find(
              (t) => t.status === 'at_pickup' || t.status === 'loading',
            ) ||
            historyRes.data.find((t) => t.status === 'assigned') ||
            historyRes.data[0];
        }
      }

      if (!targetTrip) {
        setError('No active trip found for inspection.');
        return;
      }

      if (
        consignmentId &&
        !targetTrip.consignments?.some((c) => c.id === consignmentId)
      )
        throw new Error(
          'This cargo is not assigned to this trip. Return to the pickup and select its order.',
        );
      if (!consignmentId && (targetTrip.consignments?.length || 0) > 1)
        throw new Error(
          'Select the pickup order before opening its inspection.',
        );
      const pickupCargoId = consignmentId || targetTrip.shipmentId;
      const pickupCargo = targetTrip.consignments?.find(
        (c) => c.id === pickupCargoId,
      );
      targetTrip = {
        ...targetTrip,
        shipmentId: pickupCargoId,
        ...(pickupCargo?.origin
          ? { origin: mapStopAddress(pickupCargo.origin) }
          : {}),
        ...(pickupCargo?.destination
          ? { destination: mapStopAddress(pickupCargo.destination) }
          : {}),
      };
      setTrip(targetTrip);

      // Each pickup has its own inspection, including later on-route pickups.
      const chkRes = await tripRepository.getTripChecklist(
        targetTrip.tripId,
        'pickup',
        targetTrip.shipmentId,
      );
      if (chkRes.success && chkRes.data) {
        setChecklist(chkRes.data);
        if (
          chkRes.data.status === 'completed' &&
          (targetTrip.status === 'at_pickup' ||
            targetTrip.status === 'assigned')
        ) {
          try {
            const result = await tripRepository.updateTripStatus(
              targetTrip.tripId,
              'loading',
              {
                consignmentId: targetTrip.shipmentId,
                note: 'Pre-load inspection verified and locked',
              },
            );
            if (result.success) setTrip(result.data.trip);
          } catch {
            // Non-blocking auto transition
          }
        }
      } else {
        setError('Failed to load pre-load checklist.');
      }
    } catch (err: any) {
      setError(err?.message || 'Error loading pre-load inspection context.');
    } finally {
      setIsLoading(false);
    }
  }, [tripId, consignmentId, resolutionStatus]);

  useInitialLoad(loadData);

  const toggleItem = (itemId: string) => {
    if (!checklist || checklist.status === 'completed') return;

    const now = new Date().toISOString();
    const updatedItems = checklist.items.map((item) => {
      if (item.id === itemId) {
        const nextState = !item.isCompleted;
        return {
          ...item,
          isCompleted: nextState,
          completedAt: nextState ? now : undefined,
        };
      }
      return item;
    });

    const completedCount = updatedItems.filter((i) => i.isCompleted).length;
    setChecklist({
      ...checklist,
      items: updatedItems,
      completedItemCount: completedCount,
    });
  };

  const updateItemNotes = (itemId: string, text: string) => {
    if (!checklist || checklist.status === 'completed') return;

    const updatedItems = checklist.items.map((item) => {
      if (item.id === itemId) {
        return { ...item, notes: text };
      }
      return item;
    });

    setChecklist({
      ...checklist,
      items: updatedItems,
    });
  };

  const toggleNoteVisibility = (itemId: string) => {
    setExpandedNotes((prev) => ({
      ...prev,
      [itemId]: !prev[itemId],
    }));
  };

  const handleSaveDraft = async () => {
    if (!checklist || isSaving) return;
    setIsSaving(true);
    try {
      const res = await tripRepository.saveTripChecklist(checklist);
      if (res.success) {
        setChecklist(res.data);
        if (
          res.data.status === 'completed' &&
          trip &&
          (trip.status === 'at_pickup' || trip.status === 'assigned')
        ) {
          try {
            const transRes = await tripRepository.updateTripStatus(
              trip.tripId,
              'loading',
              {
                consignmentId: trip.shipmentId,
                note: 'Pre-load inspection verified and locked',
              },
            );
            if (transRes.success) {
              setTrip(transRes.data.trip);
            }
          } catch {
            // Non-blocking auto status sync
          }
        }
        Alert.alert(
          driverCopy('Draft Saved'),
          driverCopy('Checklist progress saved locally.'),
        );
      } else {
        Alert.alert(driverCopy('Save Failed'), driverError(res.error));
      }
    } catch (err: any) {
      Alert.alert(
        driverCopy('Error'),
        driverError(err?.message || 'Failed to save checklist draft.'),
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmitChecklist = async () => {
    if (!trip || !checklist || isSubmitting) return;

    // 1. Validation of required checks
    const missingRequired = checklist.items.filter(
      (i) => i.isRequired && !i.isCompleted,
    );
    if (missingRequired.length > 0) {
      const missingTitles = missingRequired
        .map((m) => `• ${driverLabel(m.title)}`)
        .join('\n');
      Alert.alert(
        driverCopy('Incomplete Mandatory Checks'),
        driverCopy(
          'The following required checks must be verified before loading can begin:\n\n{value0}\n\nPlease inspect and confirm all required items.',
          { value0: missingTitles },
        ),
        [{ text: 'Review Checklist', style: 'cancel' }],
      );
      return;
    }

    // 2. Optional items advisory confirmation
    const missingOptional = checklist.items.filter(
      (i) => !i.isRequired && !i.isCompleted,
    );
    if (missingOptional.length > 0) {
      Alert.alert(
        driverCopy('Optional Checks Incomplete'),
        driverCopy(
          'You have {value0} advisory check(s) unchecked. Do you want to proceed to cargo loading?',
          { value0: missingOptional.length },
        ),
        [
          { text: 'Review', style: 'cancel' },
          { text: 'Confirm & Proceed', onPress: () => executeSubmission() },
        ],
      );
      return;
    }

    await executeSubmission();
  };

  const executeSubmission = async () => {
    if (!trip || !checklist) return;
    setIsSubmitting(true);

    try {
      const now = new Date().toISOString();
      const completedChecklist: TripChecklist = {
        ...checklist,
        status: 'completed',
        completedAt: now,
      };

      // Save finalized checklist
      const saveRes =
        await tripRepository.saveTripChecklist(completedChecklist);
      if (!saveRes.success) {
        Alert.alert(driverCopy('Error'), driverError(saveRes.error));
        setIsSubmitting(false);
        return;
      }
      setChecklist(saveRes.data);

      // Check this pickup even while the shared trip is already in transit.
      {
        const transRes = await tripRepository.updateTripStatus(
          trip.tripId,
          'loading',
          {
            consignmentId: trip.shipmentId,
            note: `Pre-load inspection completed (${completedChecklist.completedItemCount}/${completedChecklist.totalItemCount} items verified)`,
            details: {
              checklistId: completedChecklist.checklistId,
              completedAt: now,
            },
          },
        );

        if (!transRes.success) {
          Alert.alert(
            driverCopy('Transition Error'),
            driverError(transRes.error),
          );
          setIsSubmitting(false);
          return;
        }
        setTrip(transRes.data.trip);
      }

      Alert.alert(
        driverCopy('Inspection Complete'),
        driverCopy(
          'Inspection recorded. Continue to measured quantities for this pickup; the trip route is unchanged.',
        ),
        [
          {
            text: 'Proceed to Cargo Quantities →',
            onPress: () => {
              router.replace({
                pathname: '/(app)/trip/quantity',
                params: {
                  tripId: trip.tripId,
                  consignmentId: trip.shipmentId,
                  ...(trip.hasPooledRoute ? { poolMode: '1' } : {}),
                },
              });
            },
          },
        ],
      );
    } catch (err: any) {
      Alert.alert(
        driverCopy('Submission Error'),
        driverError(err?.message || 'Failed to complete checklist.'),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <ScreenWrapper>
        <Header
          title={driverCopy('Pre-Load Checklist')}
          showBack
          onBack={() => router.back()}
        />
        <View className="flex-1 justify-center items-center p-6">
          <LoadingIndicator
            label={driverCopy('Loading pre-load inspection checklist...')}
          />
        </View>
      </ScreenWrapper>
    );
  }

  if (error || !trip || !checklist) {
    return (
      <ScreenWrapper>
        <Header
          title={driverCopy('Pre-Load Checklist')}
          showBack
          onBack={() => router.back()}
        />
        <View className="flex-1 p-4 justify-center">
          <ErrorState
            message={driverError(
              error || driverCopy('Checklist context not found.'),
            )}
            onRetry={loadData}
          />
        </View>
      </ScreenWrapper>
    );
  }

  const isOwner = trip.driverId === driver?.driverId;
  const isAlreadyCompleted = checklist.status === 'completed';
  const totalRequired = checklist.items.filter((i) => i.isRequired).length;
  const completedRequired = checklist.items.filter(
    (i) => i.isRequired && i.isCompleted,
  ).length;
  const totalCompleted = checklist.items.filter((i) => i.isCompleted).length;
  const progressPercent = Math.round(
    (totalCompleted / checklist.items.length) * 100,
  );

  return (
    <ScreenWrapper
      scrollable={false}
      header={
        <Header
          title={driverCopy('Pre-Load Checklist')}
          subtitle={trip.tripId}
          showBack
          onBack={() => router.back()}
          rightAction={
            isAlreadyCompleted ? (
              <Badge
                label={driverCopy('VERIFIED')}
                variant="confirmed"
                size="sm"
              />
            ) : (
              <TouchableOpacity
                onPress={handleSaveDraft}
                activeOpacity={0.8}
                disabled={isSaving}
                className="min-h-[40px] px-3 py-1.5 bg-surface-low border border-outline-variant rounded-xl flex-row items-center"
              >
                <Save size={12} color="#165B33" />
                <Text className="text-[10px] font-mono-bold text-primary ml-1.5">
                  {isSaving ? driverCopy('SAVING...') : driverCopy('SAVE')}
                </Text>
              </TouchableOpacity>
            )
          }
        />
      }
    >
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 50 }}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Trip & Vehicle Context Header */}
        <Card level={2} className="mb-3">
          <View className="flex-row items-center justify-between pb-3 border-b border-outline">
            <View className="flex-1 pr-2">
              <Text className="text-[10px] font-mono text-on-surface-variant uppercase tracking-wider">
                {driverCopy('LOADING TERMINAL')}
              </Text>
              <Text className="text-sm font-space-bold text-on-surface mt-0.5">
                {trip.origin.name}
              </Text>
            </View>
            <Badge
              label={driverStatus(trip.status.toUpperCase().replace('_', ' '))}
              variant={trip.status === 'loading' ? 'confirmed' : 'pending'}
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
              {trip.origin.city} → {trip.destination.city}
            </Text>
          </View>
        </Card>

        {/* 2. Progress Tracker Card */}
        <Card level={1} className="mb-3">
          <View className="flex-row items-center justify-between mb-2">
            <View className="flex-row items-center">
              <ClipboardCheck size={16} color="#165B33" />
              <Text className="text-xs font-mono-bold text-primary ml-1.5 uppercase">
                {driverCopy('INSPECTION PROGRESS')}
              </Text>
            </View>
            <Text className="text-xs font-mono-bold text-on-surface">
              {driverCopy(
                '{value0}/{value1} REQUIRED ({value2}/ {value3} TOTAL)',
                {
                  value0: completedRequired,
                  value1: totalRequired,
                  value2: totalCompleted,
                  value3: checklist.items.length,
                },
              )}
            </Text>
          </View>

          {/* Progress Bar Container */}
          <View className="w-full h-2.5 bg-surface-subtle rounded-full border border-outline overflow-hidden mb-2">
            <View
              className="h-full bg-primary rounded-full"
              style={{ width: `${progressPercent}%` }}
            />
          </View>

          <Text className="text-[11px] font-work text-on-surface-variant">
            {completedRequired === totalRequired
              ? driverCopy(
                  '✓ All mandatory safety items verified. Ready to begin bay loading.',
                )
              : driverCopy(
                  '⚠️ {value0} mandatory checks remaining before loading authorization.',
                  { value0: totalRequired - completedRequired },
                )}
          </Text>
        </Card>

        {/* 3. Statutory KYC / Ownership Guards */}
        {!isApproved ? (
          <View className="bg-status-pending-bg p-3 rounded border border-status-pending mb-3">
            <Text className="text-xs font-space-bold text-primary">
              {driverCopy('⚠️ KYC VERIFICATION REQUIRED')}
            </Text>
            <Text className="text-xs font-work text-on-surface-variant mt-1">
              {driverCopy(
                'Your driver KYC is under review. Operational checklists cannot be officially submitted until identity documents are approved.',
              )}
            </Text>
          </View>
        ) : !isOwner ? (
          <View className="bg-status-blocked-bg p-3 rounded border border-status-blocked mb-3">
            <Text className="text-xs font-space-bold text-status-blocked">
              {driverCopy('⛔ ASSIGNMENT RESTRICTION')}
            </Text>
            <Text className="text-xs font-work text-on-surface-variant mt-1">
              {driverCopy('This checklist is assigned to driver')}{' '}
              <Text className="font-mono-bold">{trip.driverId}</Text>
              {driverCopy(
                '. Only the designated driver can verify inspection checks.',
              )}
            </Text>
          </View>
        ) : null}

        {/* 4. Inspection Checklist Items */}
        <Text className="text-xs font-mono-bold text-on-surface-variant uppercase tracking-wider mb-2 px-1">
          {driverCopy('OPERATIONAL CHECKS ({value0})', {
            value0: checklist.items.length,
          })}
        </Text>

        <View className="flex-col gap-2.5 mb-4">
          {checklist.items.map((item, index) => {
            const meta = getCategoryMeta(item.category);
            const isNoteOpen =
              expandedNotes[item.id] || (item.notes && item.notes.length > 0);

            return (
              <Card
                key={item.id}
                level={item.isCompleted ? 2 : 1}
                className={
                  item.isCompleted
                    ? 'border-status-confirmed/40 bg-surface'
                    : 'bg-surface'
                }
              >
                {/* Header row: Checkbox, Code, Category, Required Badge */}
                <View className="flex-row items-start justify-between pb-2 border-b border-outline/50">
                  <View className="flex-row items-center flex-1 pr-2">
                    <TouchableOpacity
                      activeOpacity={0.7}
                      disabled={isAlreadyCompleted}
                      onPress={() => toggleItem(item.id)}
                      className="mr-2.5"
                    >
                      {item.isCompleted ? (
                        <CheckCircle2 size={22} color="#15803D" />
                      ) : (
                        <Circle size={22} color="#4B6355" />
                      )}
                    </TouchableOpacity>

                    <View className="flex-1">
                      <View className="flex-row items-center gap-1.5 flex-wrap">
                        <Text className="text-[10px] font-mono text-on-surface-variant">
                          #{index + 1} {item.code}
                        </Text>
                        <Badge
                          label={driverLabel(meta.label)}
                          variant={meta.variant}
                          size="sm"
                        />
                      </View>
                    </View>
                  </View>

                  <Badge
                    label={
                      item.isRequired
                        ? driverCopy('REQUIRED')
                        : driverCopy('ADVISORY')
                    }
                    variant={item.isRequired ? 'pending' : 'neutral'}
                    size="sm"
                  />
                </View>

                {/* Body: Title and Description */}
                <TouchableOpacity
                  activeOpacity={0.7}
                  disabled={isAlreadyCompleted}
                  onPress={() => toggleItem(item.id)}
                  className="pt-2"
                >
                  <Text
                    className={`text-sm font-space-bold ${
                      item.isCompleted ? 'text-on-surface' : 'text-on-surface'
                    }`}
                  >
                    {driverLabel(item.title)}
                  </Text>
                  <Text className="text-xs font-work text-on-surface-variant mt-1 leading-relaxed">
                    {driverLabel(item.description)}
                  </Text>
                </TouchableOpacity>

                {/* Optional Note Row / Toggle */}
                <View className="mt-3 pt-2 border-t border-outline/40">
                  <View className="flex-row items-center justify-between">
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => toggleNoteVisibility(item.id)}
                      className="flex-row items-center"
                    >
                      <MessageSquare size={12} color="#4B6355" />
                      <Text className="text-[11px] font-mono text-on-surface-variant ml-1">
                        {item.notes
                          ? driverCopy('Note added')
                          : driverCopy('Add observation / note')}
                      </Text>
                      {isNoteOpen ? (
                        <ChevronUp size={12} color="#4B6355" className="ml-1" />
                      ) : (
                        <ChevronDown
                          size={12}
                          color="#4B6355"
                          className="ml-1"
                        />
                      )}
                    </TouchableOpacity>

                    {item.isCompleted && item.completedAt ? (
                      <Text className="text-[10px] font-mono text-on-surface-variant">
                        {driverCopy('Checked  {value0}', {
                          value0: new Date(item.completedAt).toLocaleTimeString(
                            driverLocale(),
                            { hour: '2-digit', minute: '2-digit' },
                          ),
                        })}
                      </Text>
                    ) : null}
                  </View>

                  {isNoteOpen && (
                    <View className="mt-2">
                      <TextInput
                        value={item.notes || ''}
                        onChangeText={(txt) => updateItemNotes(item.id, txt)}
                        placeholder={driverCopy(
                          'Add remarks (e.g. tarpaulin eyelets reinforced, bay dry)',
                        )}
                        placeholderTextColor="#A8A29E"
                        editable={!isAlreadyCompleted}
                        multiline
                        numberOfLines={2}
                        className="bg-surface-lowest border border-outline rounded p-2 text-xs font-work text-on-surface"
                      />
                    </View>
                  )}
                </View>
              </Card>
            );
          })}
        </View>

        {/* 5. Submission Action Card */}
        <Card level={2} className="mb-4">
          {isAlreadyCompleted ? (
            <View className="flex-col gap-2.5">
              <View className="flex-row items-center">
                <CheckCircle2 size={16} color="#15803D" />
                <Text className="text-xs font-space-bold text-status-confirmed ml-2">
                  {driverCopy('CHECKLIST RECORDED & LOCKED')}
                </Text>
              </View>
              <Text className="text-xs font-work text-on-surface-variant leading-relaxed">
                {driverCopy(
                  'Inspection is recorded. Loading requires separate server authorization; this checklist does not authorize cargo handover.',
                )}
              </Text>
              <Button
                title={driverCopy('PROCEED TO CARGO QUANTITY ENTRY →')}
                variant="primary"
                size="lg"
                onPress={async () => {
                  const authorized = await tripRepository.updateTripStatus(
                    trip.tripId,
                    'loading',
                    {
                      consignmentId: trip.shipmentId,
                      note: 'Pre-load inspection recorded; checking loading authorization',
                    },
                  );
                  if (!authorized.success) {
                    Alert.alert(
                      driverCopy('Loading not authorized'),
                      driverError(authorized.error),
                    );
                    return;
                  }
                  router.push({
                    pathname: '/(app)/trip/quantity',
                    params: {
                      tripId: trip.tripId,
                      consignmentId: trip.shipmentId,
                      ...(trip.hasPooledRoute ? { poolMode: '1' } : {}),
                    },
                  });
                }}
              />
            </View>
          ) : (
            <View className="flex-col gap-3">
              <View className="flex-row items-start">
                <ShieldCheck size={16} color="#165B33" className="mt-0.5" />
                <View className="ml-2 flex-1">
                  <Text className="text-xs font-space-bold text-on-surface">
                    {driverCopy('Loading Milestone Interlock')}
                  </Text>
                  <Text className="text-[11px] font-work text-on-surface-variant mt-0.5 leading-relaxed">
                    {driverCopy(
                      'Record the inspection for this pickup. Seller handover and server readiness must pass before quantity entry. A pooled trip keeps its existing route and Driver.',
                    )}
                  </Text>
                </View>
              </View>

              <Button
                title={driverCopy('SUBMIT CHECKLIST & BEGIN LOADING →')}
                variant="primary"
                size="lg"
                loading={isSubmitting}
                disabled={isSubmitting || !isApproved || !isOwner}
                onPress={handleSubmitChecklist}
              />

              <Button
                title={driverCopy('SAVE DRAFT PROGRESS')}
                variant="secondary"
                size="md"
                loading={isSaving}
                disabled={isSaving || isSubmitting}
                onPress={handleSaveDraft}
              />
            </View>
          )}
        </Card>
      </ScrollView>
    </ScreenWrapper>
  );
}
