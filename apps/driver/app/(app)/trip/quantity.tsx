import { MeasurementCorrectionReview } from '@/src/components/trip/MeasurementCorrectionReview';
import { recheckSavedPickup } from '@/src/services/api/recheckSavedPickup';
import { Text, TextInput } from '@/src/i18n/NativeText';
import {
  driverLocale,
  driverError,
  driverCopy,
  useAppLanguage,
} from '@/src/i18n/copy';

import {
  isProfileAllowance,
  measuredKg,
  weightKg,
  weightAssessmentLabel,
} from '@/src/services/weightMeasurement';
import {
  measurementReview,
  measurementReviewMessage,
} from '@/src/services/measurementReview';
import { useMeasurementSession } from '@/src/hooks/useMeasurementSession';
import { LoadItemFields } from '@/src/components/trip/LoadItemFields';
import {
  loadItemManifest,
  restoreItemCounts,
  measurementItems,
  measurementNote,
  type ManifestConsignment,
  type ItemCounts,
} from '@/src/services/loadManifest';
import { pickupDepartureDecision } from '@/src/services/pickupDeparture';
import { getPickupReadiness } from '@/src/services/api/pickupReadiness';
import { WeightMeasurementFields } from '@/src/components/trip/WeightMeasurementFields';

import React, { useState, useCallback, useRef } from 'react';
import { useInitialLoad } from '@/src/hooks/useInitialLoad';
import { View, ScrollView, TouchableOpacity, Image, Alert } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import {
  Scale,
  Camera,
  Image as ImageIcon,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  Boxes,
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
import {
  tripRepository,
  shipmentRepository,
  evidenceRepository,
} from '@/src/repositories';
import { useAuthStore } from '@/src/stores/useAuthStore';
import type { Trip, Shipment, QuantityRecord } from '@/src/models';

export default function QuantityEntryScreen() {
  useAppLanguage();

  const { tripId, consignmentId } = useLocalSearchParams<{
    tripId?: string;
    consignmentId?: string;
  }>();
  const driverId = useAuthStore((s) => s.driver?.driverId);
  return (
    <QuantityForm
      key={driverCopy('{value0}:{value1}:{value2}', {
        value0: driverId,
        value1: tripId,
        value2: consignmentId,
      })}
    />
  );
}
function QuantityForm() {
  useAppLanguage();

  const { tripId, consignmentId, poolMode } = useLocalSearchParams<{
    tripId?: string;
    consignmentId?: string;
    poolMode?: string;
  }>();
  const router = useRouter();

  const driver = useAuthStore((s) => s.driver);
  const resolutionStatus = useAuthStore((s) => s.resolutionStatus);
  const isApproved = driver?.kycStatus === 'approved';
  const { assertCurrent, isCurrent, savePhoto } = useMeasurementSession();
  const submitLock = useRef(false);
  const [itemManifest, setItemManifest] = useState<ManifestConsignment | null>(
    null,
  );
  const [itemCounts, setItemCounts] = useState<ItemCounts>({});

  const [trip, setTrip] = useState<Trip | null>(null);
  const [shipment, setShipment] = useState<Shipment | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [hasConfirmedLoad, setHasConfirmedLoad] = useState(false);
  const [savedLoad, setSavedLoad] = useState<QuantityRecord | null>(null);
  const [editingPickup, setEditingPickup] = useState(false);
  const [correctionReason, setCorrectionReason] = useState('');
  const measurementLocked = hasConfirmedLoad && !editingPickup;
  const [savedReview, setSavedReview] = useState('');
  const [recheckEventId, setRecheckEventId] = useState<string | null>(null);

  // Form State
  const [showScaleDetails, setShowScaleDetails] = useState(false);
  const [grossWeight, setGrossWeight] = useState('');
  const [tareWeight, setTareWeight] = useState('');
  const [assessment, setAssessment] = useState<string>(
    'Server tolerance assessment pending.',
  );
  const [measuredWeight, setMeasuredWeight] = useState<string>('');
  const [measuredPackages, setMeasuredPackages] = useState<string>('');
  const [varianceRemark, setVarianceRemark] = useState<string>('');

  // Evidence Photos State
  const [weighbridgeSlipUri, setWeighbridgeSlipUri] = useState<string | null>(
    null,
  );
  const [cargoBayUri, setCargoBayUri] = useState<string | null>(null);
  const [slipPhotoConfirmed, setSlipPhotoConfirmed] = useState(false);
  const [bayPhotoConfirmed, setBayPhotoConfirmed] = useState(false);
  const [evidenceError, setEvidenceError] = useState('');

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    setItemManifest(null);
    setItemCounts({});
    setVarianceRemark('');
    setHasConfirmedLoad(false);
    setSavedLoad(null);
    setEditingPickup(false);
    setCorrectionReason('');
    setSavedReview('');
    setRecheckEventId(null);
    setMeasuredWeight('');
    setMeasuredPackages('');
    setShowScaleDetails(false);
    setGrossWeight('');
    setTareWeight('');
    try {
      assertCurrent();
      if (resolutionStatus === 'idle') {
        await useAuthStore.getState().resolveSession();
      }

      let targetTrip: Trip | null = null;
      if (tripId) {
        const tripRes = await tripRepository.getTripById(tripId);
        if (!tripRes.success || !tripRes.data)
          throw new Error('Selected trip unavailable. Refresh its shipment.');
        if (tripRes.success && tripRes.data) {
          targetTrip = tripRes.data;
        }
      }

      if (!targetTrip) {
        const historyRes = await tripRepository.getTripHistory();
        if (historyRes.success && historyRes.data.length > 0) {
          targetTrip =
            historyRes.data.find(
              (t) => t.status === 'loading' || t.status === 'at_pickup',
            ) ||
            historyRes.data.find((t) => t.status === 'in_transit') ||
            historyRes.data[0];
        }
      }

      if (!targetTrip) {
        setError('No active trip found for quantity entry.');
        return;
      }

      if (consignmentId) {
        if (!targetTrip.consignments?.some((c) => c.id === consignmentId))
          throw new Error('Selected consignment is not on this trip.');
        targetTrip = { ...targetTrip, shipmentId: consignmentId };
      } else if ((targetTrip.consignments?.length || 0) > 1)
        throw new Error(
          'Select the consignment from Shipments before entering a pooled load weight.',
        );
      assertCurrent();
      const manifest = await loadItemManifest(
        targetTrip.tripId,
        targetTrip.shipmentId,
        'pickup',
      );
      assertCurrent();
      setItemManifest(manifest);
      setTrip(targetTrip);

      // Load Shipment Manifest
      const shpRes = await shipmentRepository.getShipmentById(
        targetTrip.shipmentId,
      );
      if (shpRes.success && shpRes.data) {
        setShipment(shpRes.data);
      } else {
        throw new Error(
          'Cargo manifest unavailable. Refresh shipment details before measuring.',
        );
      }

      // Check existing quantities in storage
      const qtyRes = await evidenceRepository.getQuantitiesByTrip(
        targetTrip.tripId,
        'pickup',
      );
      if (!qtyRes.success) throw new Error(qtyRes.error.message);
      if (qtyRes.success)
        qtyRes.data = qtyRes.data.filter(
          (q) => q.consignmentId === targetTrip.shipmentId,
        );
      if (qtyRes.success && qtyRes.data.length > 0) {
        const existingQty = qtyRes.data[0];
        setSavedLoad(existingQty);
        setHasConfirmedLoad(existingQty.syncStatus === 'confirmed');
        if (
          existingQty.syncStatus === 'confirmed' &&
          existingQty.reviewRequired &&
          existingQty.weightAssessment?.baselineKind === 'PROFILE_ALLOWANCE' &&
          existingQty.weightAssessment.classification === 'NO_BASELINE' &&
          ['assigned', 'loading', 'at_pickup'].includes(targetTrip.status)
        )
          setRecheckEventId(existingQty.quantityRecordId);
        setMeasuredPackages(String(existingQty.packageCount ?? ''));
        setAssessment(weightAssessmentLabel(existingQty.weightAssessment));
        if (existingQty.reviewRequired)
          setSavedReview(
            measurementReviewMessage(
              measurementReview({
                manifest,
                stage: 'pickup',
                items: existingQty.items || [],
                weightKg: existingQty.measuredQuantity,
                baselineWeightKg: isProfileAllowance(
                  shpRes.data.cargoMeasurementSource,
                )
                  ? undefined
                  : shpRes.data.weightKg,
                packages: existingQty.packageCount ?? 0,
                baselinePackages:
                  shpRes.data.packageCount ??
                  shpRes.data.cargoItems[0]?.packageCount,
              }).differences,
            ),
          );
        setShowScaleDetails(
          existingQty.grossWeightKg !== undefined ||
            existingQty.tareWeightKg !== undefined,
        );
        setGrossWeight(
          existingQty.grossWeightKg === undefined
            ? ''
            : String(existingQty.grossWeightKg),
        );
        setTareWeight(
          existingQty.tareWeightKg === undefined
            ? ''
            : String(existingQty.tareWeightKg),
        );
        setMeasuredWeight(existingQty.measuredQuantity.toString());
        if (existingQty.varianceNote) {
          setVarianceRemark(existingQty.varianceNote);
        }
      }

      setItemCounts(restoreItemCounts(manifest, qtyRes.data[0]));
      // Check existing evidence photos
      const evdRes = await evidenceRepository.getEvidenceByTrip(
        targetTrip.tripId,
        'pickup',
      );
      assertCurrent();
      if (evdRes.success && evdRes.data.length > 0) {
        const slip = evdRes.data.find(
          (e) => e.evidenceId === qtyRes.data[0]?.evidenceId,
        );
        const bay =
          (targetTrip.consignments?.length || 0) <= 1
            ? evdRes.data.find((e) => e.type === 'cargo_loaded')
            : undefined;
        if (slip) {
          setWeighbridgeSlipUri(slip.localUri);
          setSlipPhotoConfirmed(slip.syncStatus === 'confirmed');
        }
        if (bay) {
          setCargoBayUri(bay.localUri);
          setBayPhotoConfirmed(bay.syncStatus === 'confirmed');
        }
      }
    } catch (err: any) {
      if (!isCurrent()) return;
      setError(err?.message || 'Failed to load loading context.');
    } finally {
      setIsLoading(false);
    }
  }, [tripId, consignmentId, resolutionStatus, assertCurrent, isCurrent]);

  useInitialLoad(loadData);

  // Image Capture Handler
  const handleCapturePhoto = async (
    type: 'weighbridge_slip' | 'cargo_loaded',
    source: 'camera' | 'gallery',
  ) => {
    try {
      if (source === 'camera') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          Alert.alert(
            driverCopy('Camera Access Required'),
            driverCopy(
              'Please enable camera permissions to capture weighbridge scale and cargo evidence photos.',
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
          const uri = result.assets[0].uri;
          if (type === 'weighbridge_slip') {
            setWeighbridgeSlipUri(uri);
            setSlipPhotoConfirmed(false);
          } else {
            setCargoBayUri(uri);
            setBayPhotoConfirmed(false);
          }
        }
      } else {
        const permission =
          await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          Alert.alert(
            driverCopy('Gallery Access Required'),
            driverCopy(
              'Please enable photo library permissions to select document proof.',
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
          const uri = result.assets[0].uri;
          if (type === 'weighbridge_slip') {
            setWeighbridgeSlipUri(uri);
            setSlipPhotoConfirmed(false);
          } else {
            setCargoBayUri(uri);
            setBayPhotoConfirmed(false);
          }
        }
      }
    } catch {
      Alert.alert(
        driverCopy('Photo Unavailable'),
        driverCopy('Could not open the camera or gallery. Please try again.'),
      );
    }
  };

  const handleSubmitQuantity = async () => {
    if (!trip || !shipment || isSubmitting || submitLock.current) return;

    let items: QuantityRecord['items'];
    let note: string | undefined;
    let measurement: ReturnType<typeof measuredKg>;
    try {
      assertCurrent();
      items = measurementItems(itemManifest, itemCounts);
      note = measurementNote(varianceRemark);
      measurement = measuredKg(measuredWeight, grossWeight, tareWeight);
    } catch (error) {
      Alert.alert(
        driverCopy('Invalid measurement'),
        error instanceof Error ? error.message : 'Check kilograms.',
      );
      return;
    }
    const parsedWeight = measurement.actualWeightKg;
    if (isNaN(parsedWeight) || parsedWeight < 0) {
      Alert.alert(
        driverCopy('Invalid Quantity'),
        driverCopy('Please enter a valid nonnegative net weight in kilograms.'),
      );
      return;
    }

    if (
      !/^\d+$/.test(measuredPackages.trim()) ||
      !Number.isSafeInteger(Number(measuredPackages))
    ) {
      Alert.alert(
        driverCopy('Invalid packages'),
        driverCopy('Enter the actual nonnegative whole package count.'),
      );
      return;
    }

    if (
      editingPickup &&
      (!savedLoad?.canCorrect ||
        !savedLoad.evidenceId ||
        correctionReason.trim().length < 5 ||
        correctionReason.trim().length > 1000)
    ) {
      Alert.alert(
        driverCopy('Check correction'),
        driverCopy('Enter a correction reason of 5–1,000 characters.'),
      );
      return;
    }
    // Required evidence check: weighbridge slip is mandatory per freight specification
    if (!editingPickup && !weighbridgeSlipUri) {
      Alert.alert(
        driverCopy('Missing Mandatory Evidence'),
        driverCopy(
          'Weighbridge scale slip photo is mandatory per shipment instructions. Please photograph or attach the certified weighbridge slip before confirming pickup loading.',
        ),
        [{ text: driverCopy('Attach Weighbridge Slip'), style: 'cancel' }],
      );
      return;
    }

    const comparison = measurementReview({
      manifest: itemManifest!,
      stage: 'pickup',
      items: items!,
      weightKg: parsedWeight,
      baselineWeightKg: isProfileAllowance(shipment.cargoMeasurementSource)
        ? undefined
        : shipment.weightKg,
      packages: Number(measuredPackages),
      baselinePackages:
        shipment.packageCount ?? shipment.cargoItems[0]?.packageCount,
    });
    const submitConfirmed = async () => {
      if (submitLock.current || !isCurrent()) return;
      submitLock.current = true;
      setIsSubmitting(true);
      setEvidenceError('');
      try {
        const now = new Date().toISOString();
        // 1. Save mandatory weighbridge slip photo first to obtain verified evidence record
        let slipEvidenceId: string | undefined = editingPickup
          ? savedLoad?.evidenceId
          : undefined;
        if (!editingPickup) {
          const slipRes = await savePhoto({
            tripId: trip.tripId,
            consignmentId: trip.shipmentId,
            stage: 'pickup',
            type: 'weighbridge_slip',
            localUri: weighbridgeSlipUri!,
            capturedAt: now,
          });
          if (!slipRes.success) {
            setEvidenceError(driverError(slipRes.error));
            throw new Error(slipRes.error.message);
          }
          slipEvidenceId = slipRes.data.evidenceId;
          assertCurrent();
          setSlipPhotoConfirmed(slipRes.data.syncStatus === 'confirmed');
        }

        // 2. Save optional bay photo if attached
        if (cargoBayUri && !editingPickup) {
          const photo = await savePhoto({
            tripId: trip.tripId,
            consignmentId: trip.shipmentId,
            stage: 'pickup',
            type: 'cargo_loaded',
            localUri: cargoBayUri,
            capturedAt: now,
          });
          if (!photo.success) {
            setEvidenceError(driverError(photo.error));
            throw new Error(photo.error.message);
          }
          assertCurrent();
          setBayPhotoConfirmed(photo.data.syncStatus === 'confirmed');
        }

        // 3. Record verified scale quantity with consignment and package count
        assertCurrent();
        const qtyRes = await evidenceRepository.recordQuantity({
          tripId: trip.tripId,
          stage: 'pickup',
          itemId: trip.shipmentId,
          consignmentId: trip.shipmentId,
          packageCount: Number(measuredPackages),
          evidenceId: slipEvidenceId,
          measuredQuantity: parsedWeight,
          grossWeightKg: grossWeight ? Number(grossWeight) : undefined,
          tareWeightKg: tareWeight ? Number(tareWeight) : undefined,
          unit: 'KG',
          ...(editingPickup && savedLoad
            ? {
                correction: {
                  eventId: savedLoad.quantityRecordId,
                  expectedRevision: savedLoad.correctionRevision || 0,
                  reason: correctionReason.trim(),
                },
              }
            : {}),
          items,
          varianceNote: note,
          capturedAt: now,
        });

        assertCurrent();
        if (!qtyRes.success) {
          Alert.alert(
            driverCopy('Quantity Record Failed'),
            driverError(qtyRes.error),
          );
          setIsSubmitting(false);
          return;
        }
        setAssessment(weightAssessmentLabel(qtyRes.data.weightAssessment));
        if (qtyRes.data.syncStatus !== 'confirmed') {
          Alert.alert(
            driverCopy('Saved on this device'),
            driverCopy(
              'The load event is waiting for server confirmation. Finish this step after it syncs.',
            ),
          );
          setIsSubmitting(false);
          return;
        }

        setItemCounts(
          Object.fromEntries(
            items!.map((i) => [i.orderItemId, String(i.actualQuantity)]),
          ),
        );
        setMeasuredWeight(String(parsedWeight));
        setMeasuredPackages(String(Number(measuredPackages)));
        setHasConfirmedLoad(true);
        setSavedLoad(qtyRes.data);
        setEditingPickup(false);
        setCorrectionReason('');
        const reviewMessage = qtyRes.data.reviewRequired
          ? measurementReviewMessage([
              ...comparison.differences,
              weightAssessmentLabel(qtyRes.data.weightAssessment),
            ])
          : '';
        setSavedReview(reviewMessage);
        Alert.alert(
          driverCopy(
            qtyRes.data.reviewRequired
              ? 'Load recorded · review pending'
              : 'Pickup quantities saved',
          ),
          qtyRes.data.reviewRequired
            ? reviewMessage
            : driverCopy(
                qtyRes.data.reviewRequired === false
                  ? 'No measurement review is required. Request departure after all pickup checks pass.'
                  : 'Pickup quantities are saved. Refresh the recorded load to check its assessment.',
              ),
        );
      } catch (err: any) {
        if (!isCurrent()) return;
        Alert.alert(
          driverCopy('Submission Error'),
          driverError(
            err?.message || 'Failed to complete cargo quantity entry.',
          ),
        );
      } finally {
        submitLock.current = false;
        setIsSubmitting(false);
      }
    };
    Alert.alert(
      driverCopy(
        editingPickup
          ? 'Confirm pickup correction'
          : 'Confirm pickup measurement',
      ),
      driverCopy(
        comparison.differences.length
          ? '{value0}\n\nCheck these actual values before saving. Differences may require Fleet review.'
          : '{value0}\n\nCheck these actual values before saving. The server will validate the measurement.',
        { value0: comparison.summary },
      ),
      [
        { text: driverCopy('Back to edit'), style: 'cancel' },
        {
          text: editingPickup ? 'Save correction' : 'Confirm & record pickup',
          onPress: () => void submitConfirmed(),
        },
      ],
    );
  };

  const handleRecheckSavedPickup = async () => {
    if (!trip || !recheckEventId || submitLock.current || !isCurrent()) return;
    submitLock.current = true;
    setIsSubmitting(true);
    try {
      assertCurrent();
      await recheckSavedPickup(trip.tripId, recheckEventId);
      assertCurrent();
      await loadData();
    } catch (error: any) {
      if (isCurrent())
        Alert.alert(
          driverCopy('Pickup reassessment unavailable'),
          driverError(
            error?.message || 'Refresh the saved pickup before retrying.',
          ),
        );
    } finally {
      submitLock.current = false;
      if (isCurrent()) setIsSubmitting(false);
    }
  };

  const handleRequestDeparture = async (allowPendingReview = false) => {
    if (!trip) return;
    if (poolMode === '1') {
      router.replace({
        pathname: '/(app)/trip/pooled',
        params: { tripId: trip.tripId },
      });
      return;
    }
    setIsSubmitting(true);
    try {
      const readiness = await getPickupReadiness(trip.tripId);
      const quantities = await evidenceRepository.getQuantitiesByTrip(
        trip.tripId,
        'pickup',
      );
      if (!quantities.success) throw new Error(quantities.error.message);
      const decision = pickupDepartureDecision(readiness, quantities.data);
      if (decision === 'review' && !allowPendingReview) {
        Alert.alert(
          driverCopy('Weight variance review is pending'),
          driverCopy(
            'You can request departure after all pickup checks pass. Fleet can review the recorded variance when the trip is underway. Departure does not approve the measurement or change payment. Contact Fleet if uncertain.',
          ),
          [
            { text: driverCopy('Stay at pickup'), style: 'cancel' },
            {
              text: driverCopy('Request departure with review pending'),
              onPress: () => {
                void handleRequestDeparture(true);
              },
            },
          ],
        );
        return;
      }
      const result = await tripRepository.updateTripStatus(
        trip.tripId,
        'in_transit',
      );
      if (!result.success) throw new Error(result.error.message);
      setTrip(result.data.trip);
      Alert.alert(
        driverCopy('Departure confirmed'),
        decision === 'review'
          ? 'The server confirmed trip start. Weight variance remains pending Fleet review.'
          : 'The server confirmed trip start. Loading measurements are recorded.',
        [
          {
            text: driverCopy('View active trip'),
            onPress: () =>
              router.replace({
                pathname: '/(app)/trip/active',
                params: { tripId: trip.tripId, consignmentId: trip.shipmentId },
              }),
          },
        ],
      );
    } catch (error) {
      Alert.alert(
        driverCopy('Departure not confirmed'),
        error instanceof Error
          ? error.message
          : 'Refresh pickup readiness and try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <ScreenWrapper>
        <Header
          title={driverCopy(
            editingPickup ? 'Edit saved measurement' : 'Quantity & Evidence',
          )}
          showBack
          onBack={() => router.back()}
        />
        <View className="flex-1 justify-center items-center p-6">
          <LoadingIndicator
            label={driverCopy('Loading cargo scale manifest...')}
          />
        </View>
      </ScreenWrapper>
    );
  }

  if (error || !trip || !shipment) {
    return (
      <ScreenWrapper>
        <Header
          title={driverCopy(
            editingPickup ? 'Edit saved measurement' : 'Quantity & Evidence',
          )}
          showBack
          onBack={() => router.back()}
        />
        <View className="flex-1 p-4 justify-center">
          <ErrorState
            message={driverError(
              error || driverCopy('Cargo context unavailable.'),
            )}
            onRetry={loadData}
          />
        </View>
      </ScreenWrapper>
    );
  }

  const primaryItem = shipment.cargoItems[0];
  const plannedWeight =
    shipment?.weightKg ??
    (primaryItem && ['KG', 'MT'].includes(primaryItem.unit.toUpperCase())
      ? weightKg(primaryItem.expectedQuantity, primaryItem.unit)
      : 0);
  const plannedPackages = shipment.packageCount ?? primaryItem?.packageCount;
  let preview: ReturnType<typeof measurementReview> | undefined;
  try {
    if (/^\d+$/.test(measuredPackages.trim())) {
      preview = measurementReview({
        manifest: itemManifest!,
        stage: 'pickup',
        items: measurementItems(itemManifest, itemCounts),
        weightKg: measuredKg(measuredWeight, grossWeight, tareWeight)
          .actualWeightKg,
        baselineWeightKg: isProfileAllowance(shipment.cargoMeasurementSource)
          ? undefined
          : shipment.weightKg,
        packages: Number(measuredPackages),
        baselinePackages: plannedPackages,
      });
    }
  } catch {
    /* Keep incomplete input editable; submit explains validation. */
  }
  const unit = 'KG';
  const currentWeightNum = parseFloat(measuredWeight) || 0;
  const variance = currentWeightNum - plannedWeight;
  const isOwner = trip.driverId === driver?.driverId;
  const isCompleted =
    (trip.status === 'in_transit' && poolMode !== '1') ||
    trip.status === 'delivered';

  return (
    <ScreenWrapper
      scrollable={false}
      header={
        <Header
          title={driverCopy(
            editingPickup ? 'Edit saved measurement' : 'Quantity & Evidence',
          )}
          subtitle={itemManifest?.consignmentRef || shipment.orderReference}
          showBack
          onBack={() => router.back()}
          rightAction={
            isCompleted ? (
              <Badge
                label={driverCopy('IN TRANSIT')}
                variant="assigned"
                size="sm"
              />
            ) : null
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
        {/* 1. Cab Safety Interlock Banner */}
        <View className="bg-surface-subtle p-3 rounded-lg border border-outline mb-3">
          <View className="flex-row items-center">
            <AlertTriangle size={14} color="#B45309" />
            <Text className="text-[11px] font-mono-bold text-primary ml-1.5 uppercase">
              {driverCopy('VEHICLE STATIONARY INTERLOCK')}
            </Text>
          </View>
          <Text className="text-xs font-work text-on-surface-variant mt-1 leading-relaxed">
            {driverCopy(
              'Bring your commercial vehicle to a complete stop and park safely before operating scale inputs or taking camera evidence photos.',
            )}
          </Text>
        </View>

        {/* 2. Manifest Context Card */}
        <Card level={2} className="mb-3">
          <View className="flex-row items-center justify-between pb-3 border-b border-outline">
            <View className="flex-1 pr-2">
              <Text className="text-[10px] font-mono text-on-surface-variant uppercase tracking-wider">
                {driverCopy('CARGO MANIFEST')}
              </Text>
              <Text className="text-sm font-space-bold text-on-surface mt-0.5">
                {primaryItem?.description || driverCopy('Commercial Freight')}
              </Text>
            </View>
            <Badge
              label={shipment.orderReference}
              variant="neutral"
              size="sm"
            />
          </View>

          <View className="flex-row items-center justify-between pt-3">
            <View>
              <Text className="text-[10px] font-mono text-on-surface-variant uppercase">
                {isProfileAllowance(shipment.cargoMeasurementSource)
                  ? driverCopy('PROFILE CAPACITY ALLOWANCE')
                  : driverCopy('PLANNED WEIGHT')}
              </Text>
              <Text className="text-sm font-space-bold text-on-surface mt-0.5">
                {plannedWeight.toLocaleString(driverLocale())} {unit}
              </Text>
            </View>
            {plannedPackages !== undefined ? (
              <View className="items-end">
                <Text className="text-[10px] font-mono text-on-surface-variant uppercase">
                  {driverCopy('PLANNED PACKAGES')}
                </Text>
                <Text className="text-sm font-space-bold text-on-surface mt-0.5">
                  {driverCopy('{value0} outer packages', {
                    value0: plannedPackages,
                  })}
                </Text>
              </View>
            ) : null}
          </View>
        </Card>

        {/* 3. Measured Scale Quantity Card */}
        <Card
          level={1}
          title={driverCopy('1. Actual scale weight')}
          className="mb-3"
        >
          <Text className="text-xs font-work text-on-surface-variant mb-2">
            {driverCopy(
              'Enter net cargo weight from the facility scale checkpost:',
            )}
          </Text>

          <View className="mb-3">
            <Text className="text-[10px] font-mono-bold text-on-surface-variant uppercase mb-1">
              {driverCopy('ACTUAL MEASURED WEIGHT ({value0}) *', {
                value0: unit,
              })}
            </Text>
            <TextInput
              accessibilityLabel={driverCopy(
                'Actual loaded cargo weight in kilograms',
              )}
              value={measuredWeight}
              onChangeText={setMeasuredWeight}
              keyboardType="numeric"
              editable={!isCompleted && !measurementLocked}
              placeholder={
                isProfileAllowance(shipment.cargoMeasurementSource)
                  ? driverCopy('Enter actual kilograms')
                  : driverCopy('e.g. {value0}', { value0: plannedWeight })
              }
              placeholderTextColor="#A8A29E"
              className="bg-surface-lowest border border-outline rounded p-3 text-base font-mono-bold text-on-surface"
            />
          </View>

          <Text className="text-xs text-on-surface-variant mb-3">
            {driverCopy(
              'Enter the cargo weight loaded for this order, not the whole truck weight. Planned values are references, not measurements. Profile allowances reserve full outer-package capacity, including partial packs; they are not a measured shortage baseline.',
            )}
          </Text>
          <Button
            title={driverCopy('Optional scale details')}
            accessibilityState={{ expanded: showScaleDetails }}
            variant="outline"
            onPress={() => setShowScaleDetails(!showScaleDetails)}
          />
          {showScaleDetails ? (
            <WeightMeasurementFields
              gross={grossWeight}
              tare={tareWeight}
              onGross={setGrossWeight}
              onTare={setTareWeight}
              disabled={isCompleted || measurementLocked}
            />
          ) : null}
          {hasConfirmedLoad ? (
            <Text accessibilityLiveRegion="polite">{assessment}</Text>
          ) : null}
          {savedReview ? (
            <Text accessibilityRole="alert" className="text-red-700">
              {savedReview}
            </Text>
          ) : null}
          {/* Variance Indicator */}
          {!isProfileAllowance(shipment.cargoMeasurementSource) &&
            currentWeightNum > 0 &&
            currentWeightNum !== plannedWeight && (
              <View className="bg-surface-subtle p-2.5 rounded border border-outline mb-3">
                <View className="flex-row items-center justify-between">
                  <Text className="text-[10px] font-mono text-on-surface-variant uppercase">
                    {driverCopy('SCALE VARIANCE:')}
                  </Text>
                  <Text
                    className={`text-xs font-mono-bold ${variance > 0 ? 'text-primary' : 'text-on-surface'}`}
                  >
                    {variance > 0
                      ? driverCopy('+{value0}', {
                          value0: variance.toLocaleString(driverLocale()),
                        })
                      : variance.toLocaleString(driverLocale())}{' '}
                    {unit}
                  </Text>
                </View>
              </View>
            )}
        </Card>

        <Card
          level={1}
          title={driverCopy('2. Purchased item quantities')}
          className="mb-3"
        >
          <Text className="text-sm font-work text-on-surface-variant mb-3">
            {driverCopy(
              'Use the purchased unit shown for each item. This is separate from outer packages and scale weight.',
            )}
          </Text>
          <LoadItemFields
            manifest={itemManifest}
            counts={itemCounts}
            onChange={setItemCounts}
            note={varianceRemark}
            onNote={setVarianceRemark}
            stage="pickup"
            disabled={isCompleted || measurementLocked || isSubmitting}
          />
        </Card>

        <Card
          level={1}
          title={driverCopy('3. Outer packages')}
          className="mb-3"
        >
          <Text className="text-sm font-work text-on-surface-variant mb-3">
            {driverCopy(
              'Count the bags, cartons or other outer packs loaded. Do not enter kilograms here.',
            )}
          </Text>
          {plannedPackages !== undefined && (
            <Text className="text-sm font-work text-on-surface-variant mb-2">
              {driverCopy('Expected: {value0} outer packages', {
                value0: plannedPackages,
              })}
            </Text>
          )}
          {/* Package Count Input */}
          <View>
            <Text className="text-[10px] font-mono-bold text-on-surface-variant uppercase mb-1">
              {driverCopy('Actual outer package count')}
            </Text>
            <TextInput
              accessibilityLabel={driverCopy('Actual loaded package count')}
              value={measuredPackages}
              onChangeText={setMeasuredPackages}
              keyboardType="numeric"
              editable={!isCompleted && !measurementLocked}
              placeholder={driverCopy('Enter actual quantity')}
              placeholderTextColor="#A8A29E"
              className="bg-surface-lowest border border-outline rounded p-2.5 text-sm font-mono text-on-surface"
            />
          </View>
        </Card>

        {/* 4. Photo Evidence Section */}
        <Text className="text-xs font-mono-bold text-on-surface-variant uppercase tracking-wider mb-2 px-1">
          {driverCopy('SUPPORTING PHOTO EVIDENCE')}
        </Text>

        {evidenceError ? (
          <View
            accessibilityRole="alert"
            className="p-3 rounded-xl border border-status-blocked mb-3"
          >
            <Text className="font-space-bold">
              {driverCopy('Photo upload failed')}
            </Text>
            <Text className="font-work">{evidenceError}</Text>
            <Text className="font-work">
              {driverCopy(
                'Your inputs are retained. Retry recording when connected.',
              )}
            </Text>
          </View>
        ) : null}
        {/* Photo Card 1: Weighbridge Slip (Mandatory) */}
        <Card level={weighbridgeSlipUri ? 2 : 1} className="mb-3">
          <View className="flex-row items-center justify-between pb-2 border-b border-outline/50 mb-2">
            <View className="flex-row items-center">
              <Scale size={16} color="#165B33" />
              <Text className="text-xs font-space-bold text-on-surface ml-1.5">
                {driverCopy('Weighbridge Slip Photo')}
              </Text>
            </View>
            <Badge
              label={driverCopy('MANDATORY')}
              variant="pending"
              size="sm"
            />
          </View>

          <Text className="text-xs font-work text-on-surface-variant mb-3 leading-relaxed">
            {driverCopy(
              'Photograph the printed gross weighbridge slip showing terminal slip number and certified truck weight.',
            )}
          </Text>

          {weighbridgeSlipUri ? (
            <View className="relative rounded overflow-hidden border border-outline bg-surface-lowest mb-2">
              <Image
                source={{ uri: weighbridgeSlipUri }}
                className="w-full h-44 rounded"
                resizeMode="cover"
              />
              <View className="absolute top-2 left-2">
                <Badge
                  label={driverCopy(
                    slipPhotoConfirmed
                      ? 'PHOTO UPLOADED'
                      : 'LOCALLY RECORDED (PENDING SERVER SYNC)',
                  )}
                  variant={slipPhotoConfirmed ? 'confirmed' : 'pending'}
                  size="sm"
                />
              </View>
              {!isCompleted && !hasConfirmedLoad && (
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setWeighbridgeSlipUri(null)}
                  className="absolute bottom-2 right-2 bg-black/70 px-2.5 py-1.5 rounded flex-row items-center"
                >
                  <Trash2 size={12} color="#FFFFFF" />
                  <Text className="text-[10px] font-mono text-white ml-1">
                    {driverCopy('RETAKE')}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          ) : (
            <View className="flex-row gap-2">
              <TouchableOpacity
                activeOpacity={0.8}
                disabled={isCompleted || hasConfirmedLoad}
                onPress={() => handleCapturePhoto('weighbridge_slip', 'camera')}
                className="flex-1 bg-primary/10 border border-primary/30 p-3 rounded items-center justify-center flex-row"
              >
                <Camera size={16} color="#165B33" />
                <Text className="text-xs font-mono-bold text-primary ml-1.5">
                  {driverCopy('CAMERA')}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                disabled={isCompleted || hasConfirmedLoad}
                onPress={() =>
                  handleCapturePhoto('weighbridge_slip', 'gallery')
                }
                className="flex-1 bg-surface border border-outline p-3 rounded items-center justify-center flex-row"
              >
                <ImageIcon size={16} color="#4B6355" />
                <Text className="text-xs font-mono-bold text-on-surface ml-1.5">
                  {driverCopy('GALLERY')}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </Card>

        {/* Photo Card 2: Cargo Loaded Bay Photo (Optional) */}
        <Card level={cargoBayUri ? 2 : 1} className="mb-4">
          <View className="flex-row items-center justify-between pb-2 border-b border-outline/50 mb-2">
            <View className="flex-row items-center">
              <Boxes size={16} color="#4B6355" />
              <Text className="text-xs font-space-bold text-on-surface ml-1.5">
                {driverCopy('Loaded Bay Overview Photo')}
              </Text>
            </View>
            <Badge label={driverCopy('OPTIONAL')} variant="neutral" size="sm" />
          </View>

          <Text className="text-xs font-work text-on-surface-variant mb-3 leading-relaxed">
            {driverCopy(
              'Photograph cargo secured on the trailer bed with tarpaulin or lashing chains intact.',
            )}
          </Text>

          {cargoBayUri ? (
            <View className="relative rounded overflow-hidden border border-outline bg-surface-lowest mb-2">
              <Image
                source={{ uri: cargoBayUri }}
                className="w-full h-44 rounded"
                resizeMode="cover"
              />
              <View className="absolute top-2 left-2">
                <Badge
                  label={driverCopy(
                    bayPhotoConfirmed
                      ? 'PHOTO UPLOADED'
                      : 'LOCALLY RECORDED (PENDING SERVER SYNC)',
                  )}
                  variant={bayPhotoConfirmed ? 'confirmed' : 'pending'}
                  size="sm"
                />
              </View>
              {!isCompleted && !hasConfirmedLoad && (
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setCargoBayUri(null)}
                  className="absolute bottom-2 right-2 bg-black/70 px-2.5 py-1.5 rounded flex-row items-center"
                >
                  <Trash2 size={12} color="#FFFFFF" />
                  <Text className="text-[10px] font-mono text-white ml-1">
                    {driverCopy('RETAKE')}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          ) : (
            <View className="flex-row gap-2">
              <TouchableOpacity
                activeOpacity={0.8}
                disabled={isCompleted || hasConfirmedLoad}
                onPress={() => handleCapturePhoto('cargo_loaded', 'camera')}
                className="flex-1 bg-surface border border-outline p-3 rounded items-center justify-center flex-row"
              >
                <Camera size={16} color="#4B6355" />
                <Text className="text-xs font-mono-bold text-on-surface ml-1.5">
                  {driverCopy('CAMERA')}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                disabled={isCompleted || hasConfirmedLoad}
                onPress={() => handleCapturePhoto('cargo_loaded', 'gallery')}
                className="flex-1 bg-surface border border-outline p-3 rounded items-center justify-center flex-row"
              >
                <ImageIcon size={16} color="#4B6355" />
                <Text className="text-xs font-mono-bold text-on-surface ml-1.5">
                  {driverCopy('GALLERY')}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </Card>

        {(weighbridgeSlipUri && !slipPhotoConfirmed) ||
        (cargoBayUri && !bayPhotoConfirmed) ? (
          <Text
            accessibilityLiveRegion="polite"
            className="text-sm font-work text-on-surface-variant mb-3"
          >
            {driverCopy(
              'Attached on this device. Recording uploads photos; server confirmation is still required.',
            )}
          </Text>
        ) : null}
        {/* 5. Gating & Submit Action Card */}
        <Card level={2} className="mb-4">
          {preview && (!hasConfirmedLoad || editingPickup) ? (
            <View className="gap-2 pb-3 mb-3 border-b border-outline">
              <Text className="font-space-bold text-base">
                {driverCopy('Check before saving')}
              </Text>
              <Text
                accessibilityLiveRegion="polite"
                className="font-work text-sm"
              >
                {preview.summary}
              </Text>
              <Text className="font-work text-sm text-on-surface-variant">
                {driverCopy(
                  preview.differences.length
                    ? 'Differences shown above may require review. Check typing and units.'
                    : 'Item and package counts match their references. The server checks the remaining requirements.',
                )}
              </Text>
            </View>
          ) : null}
          {!isApproved ? (
            <View className="bg-status-pending-bg p-3 rounded border border-status-pending mb-3">
              <Text className="text-xs font-space-bold text-primary">
                {driverCopy('⚠️ KYC REQUIRED TO CONFIRM LOADING')}
              </Text>
              <Text className="text-xs font-work text-on-surface-variant mt-1">
                {driverCopy(
                  'Your driver KYC is under review. Loading completion milestones cannot be recorded until identity documents are approved.',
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
                  '. Only the designated driver can verify cargo quantities.',
                )}
              </Text>
            </View>
          ) : isCompleted ? (
            <View className="flex-col gap-2.5">
              <View className="flex-row items-center">
                <CheckCircle2 size={16} color="#15803D" />
                <Text className="text-xs font-space-bold text-status-confirmed ml-2">
                  {driverCopy('TRIP DEPARTURE CONFIRMED')}
                </Text>
              </View>
              <Text className="text-xs font-work text-on-surface-variant leading-relaxed">
                {driverCopy(
                  'Trip start is confirmed by the server. Measurements and any pending variance retain their separate review state.',
                )}
              </Text>
              <Button
                title={driverCopy('VIEW ACTIVE TRIP TRACKING & MAP →')}
                variant="primary"
                size="lg"
                onPress={() => {
                  router.push({
                    pathname: '/(app)/trip/active',
                    params: {
                      tripId: trip.tripId,
                      consignmentId: trip.shipmentId,
                    },
                  });
                }}
              />
            </View>
          ) : (
            <View className="flex-col gap-3">
              {hasConfirmedLoad && !editingPickup && savedLoad?.canCorrect && (
                <Button
                  title={driverCopy('EDIT SAVED PICKUP')}
                  variant="outline"
                  disabled={isSubmitting || !isApproved || !isOwner}
                  onPress={() => {
                    setEditingPickup(true);
                    setCorrectionReason('');
                  }}
                />
              )}
              {editingPickup && (
                <View className="gap-2">
                  <Text>
                    {driverCopy(
                      'Correct the actual values. Your previous measurement, PIN and photos are retained in history.',
                    )}
                  </Text>
                  {savedLoad && (
                    <MeasurementCorrectionReview
                      saved={savedLoad}
                      manifest={itemManifest}
                      counts={itemCounts}
                      weight={measuredWeight}
                      packages={measuredPackages}
                      reason={correctionReason}
                      onReason={setCorrectionReason}
                      reasonLabel={driverCopy('Pickup correction reason')}
                      disabled={isSubmitting}
                    />
                  )}
                  <Button
                    title={driverCopy('CANCEL CORRECTION')}
                    variant="outline"
                    disabled={isSubmitting}
                    onPress={() => void loadData()}
                  />
                </View>
              )}
              {hasConfirmedLoad && !editingPickup && (
                <Text>
                  {driverCopy(
                    savedLoad?.reviewRequired
                      ? 'This pickup measurement is saved. You can correct it before completing pickup when Edit saved pickup is available. Genuine discrepancies still require review.'
                      : 'This pickup measurement is saved. You can correct it before completing pickup when Edit saved pickup is available.',
                  )}
                </Text>
              )}
              {recheckEventId && !editingPickup && (
                <View className="gap-2">
                  <Text>
                    {driverCopy(
                      'This saved pickup may be waiting only because its reference was a packing allowance. Recheck validates the saved measurement without changing quantities or photos.',
                    )}
                  </Text>
                  <Button
                    title={driverCopy('RECHECK SAVED PICKUP')}
                    variant="outline"
                    loading={isSubmitting}
                    disabled={isSubmitting || !isApproved || !isOwner}
                    onPress={() => {
                      void handleRecheckSavedPickup();
                    }}
                  />
                </View>
              )}
              <Button
                title={driverCopy('REFRESH RECORDED LOAD')}
                variant="outline"
                disabled={isSubmitting}
                onPress={loadData}
              />
              <Button
                title={
                  editingPickup
                    ? driverCopy('SAVE PICKUP CORRECTION')
                    : hasConfirmedLoad
                      ? poolMode === '1'
                        ? driverCopy('BACK TO POOLED STOPS →')
                        : driverCopy('REQUEST DEPARTURE →')
                      : driverCopy('RECORD MEASURED LOAD →')
                }
                variant="primary"
                size="lg"
                loading={isSubmitting}
                disabled={isSubmitting || !isApproved || !isOwner}
                onPress={
                  hasConfirmedLoad && !editingPickup
                    ? () => {
                        void handleRequestDeparture();
                      }
                    : handleSubmitQuantity
                }
              />
            </View>
          )}
        </Card>
      </ScrollView>
    </ScreenWrapper>
  );
}
