import { tripContact } from '@/src/services/shipmentContact';
import { MeasurementCorrectionReview } from '@/src/components/trip/MeasurementCorrectionReview';
import {
  scopeDeliveryTrip,
  deliveryHandoverVerified,
  deliveryReceiptComplete,
} from '@/src/services/deliveryScope';
import {
  driverLabel,
  driverLocale,
  driverError,
  driverCopy,
  useAppLanguage,
} from '@/src/i18n/copy';
import { Text, TextInput } from '@/src/i18n/NativeText';

import { APP_CONFIG } from '@/src/constants/config';
import {
  measurementReview,
  measurementReviewMessage,
} from '@/src/services/measurementReview';
import {
  getPoolExecution,
  completePoolStop,
} from '@/src/services/api/poolExecution';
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
import { loadDeliveryMeasurement } from '@/src/services/deliveryMeasurement';
import { WeightMeasurementFields } from '@/src/components/trip/WeightMeasurementFields';
import {
  measuredKg,
  weightKg,
  weightAssessmentLabel,
} from '@/src/services/weightMeasurement';
import { TripContactCard } from '@/src/components/trip/ShipmentContactCard';
import React, { useState, useCallback, useRef } from 'react';
import { View, ScrollView, TouchableOpacity, Image, Alert } from 'react-native';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import {
  CheckCircle2,
  Circle,
  AlertTriangle,
  Camera,
  Image as ImageIcon,
  Trash2,
  ShieldCheck,
  FileCheck,
  PackageCheck,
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
} from '@/src/models';

export default function DeliveryPreparationScreen() {
  useAppLanguage();

  const { tripId, consignmentId } = useLocalSearchParams<{
    tripId?: string;
    consignmentId?: string;
  }>();
  const driverId = useAuthStore((s) => s.driver?.driverId);
  return (
    <DeliveryForm
      key={driverCopy('{value0}:{value1}:{value2}', {
        value0: driverId,
        value1: tripId,
        value2: consignmentId,
      })}
    />
  );
}
function DeliveryForm() {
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
  const isPooledDelivery = poolMode === '1' || trip?.hasPooledRoute === true;
  const [shipment, setShipment] = useState<Shipment | null>(null);
  const [checklist, setChecklist] = useState<TripChecklist | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isValidating, setIsValidating] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Delivered Quantity State
  const [loadedWeight, setLoadedWeight] = useState<number>(0);
  const [grossWeight, setGrossWeight] = useState('');
  const [tareWeight, setTareWeight] = useState('');
  const [assessment, setAssessment] = useState<string>(
    'Server tolerance assessment pending.',
  );
  const [deliveredWeight, setDeliveredWeight] = useState<string>('');
  const [deliveredPackages, setDeliveredPackages] = useState<string>('');
  const [varianceRemark, setVarianceRemark] = useState('');
  const [hasConfirmedUnload, setHasConfirmedUnload] = useState(false);
  const [savedUnload, setSavedUnload] = useState<QuantityRecord | null>(null);
  const [isCorrecting, setIsCorrecting] = useState(false);
  const [correctionReason, setCorrectionReason] = useState('');
  const measurementLocked = hasConfirmedUnload && !isCorrecting;
  const [loadedPackages, setLoadedPackages] = useState<number | undefined>();
  const [savedReview, setSavedReview] = useState('');
  const [uploadedPhotoUris, setUploadedPhotoUris] = useState<string[]>([]);
  const saveDeliveryPhoto = async (photo: Parameters<typeof savePhoto>[0]) => {
    const result = await savePhoto(photo);
    if (result.success && result.data.syncStatus === 'confirmed')
      setUploadedPhotoUris((prior) => [...new Set([...prior, photo.localUri])]);
    return result;
  };

  // Delivery Photo Evidence State
  const [unloadedCargoUri, setUnloadedCargoUri] = useState<string | null>(null);
  const [signedChallanUri, setSignedChallanUri] = useState<string | null>(null);
  const [damageProofUri, setDamageProofUri] = useState<string | null>(null);

  const [expandedNotes, setExpandedNotes] = useState<Record<string, boolean>>(
    {},
  );

  const loadGeneration = useRef(0);
  const loadData = useCallback(async () => {
    const generation = ++loadGeneration.current;
    const assertLoad = () => {
      assertCurrent();
      if (generation !== loadGeneration.current)
        throw new Error('Delivery read superseded');
    };
    setIsLoading(true);
    setError(null);
    setItemManifest(null);
    setItemCounts({});
    setVarianceRemark('');
    setSavedReview('');
    setUploadedPhotoUris([]);
    setDeliveredWeight('');
    setDeliveredPackages('');
    setHasConfirmedUnload(false);
    setGrossWeight('');
    setTareWeight('');
    try {
      assertLoad();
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
              (t) =>
                t.status === 'at_delivery' ||
                t.status === 'unloading' ||
                t.status === 'in_transit',
            ) || historyRes.data[0];
        }
      }

      if (!targetTrip) {
        setError('No active trip found for delivery preparation.');
        return;
      }

      targetTrip = scopeDeliveryTrip(targetTrip, consignmentId);
      const pooled = poolMode === '1' || targetTrip.hasPooledRoute === true;
      if (pooled) {
        const execution = await getPoolExecution(targetTrip.tripId);
        assertLoad();
        const savedCargo = execution?.consignments?.find(
          (c) => c.id === targetTrip!.shipmentId,
        );
        if (
          savedCargo?.receiptVerifiedAt ||
          savedCargo?.status === 'DELIVERY_PENDING_CONFIRMATION' ||
          savedCargo?.status === 'DELIVERED'
        ) {
          targetTrip = {
            ...targetTrip,
            awaitingBuyerConfirmation: true,
            consignments: targetTrip.consignments?.map((c) =>
              c.id === targetTrip!.shipmentId
                ? {
                    ...c,
                    delivery_receipt_verified_at: savedCargo.receiptVerifiedAt,
                  }
                : c,
            ),
          };
          setTrip(targetTrip);
          return;
        }
        if (
          execution?.nextStop?.kind !== 'DROP' ||
          !execution.nextStop.dropConsignmentIds.includes(targetTrip.shipmentId)
        )
          throw new Error(
            'This order is not the current delivery stop. Open Current Pooled Stops to continue in route order.',
          );
      }
      assertLoad();
      if (
        targetTrip.awaitingBuyerConfirmation ||
        deliveryHandoverVerified(targetTrip) ||
        targetTrip.status === 'delivered'
      ) {
        setTrip(targetTrip);
        return;
      }
      const manifest = await loadItemManifest(
        targetTrip.tripId,
        targetTrip.shipmentId,
        'delivery',
      );
      assertLoad();
      setItemManifest(manifest);
      setTrip(targetTrip);

      // Load Shipment Manifest
      const shpRes = await shipmentRepository.getShipmentById(
        targetTrip.shipmentId,
      );
      if (!shpRes.success) throw new Error(shpRes.error.message);
      if (shpRes.success && shpRes.data) {
        setShipment(shpRes.data);
        const primaryItem = shpRes.data.cargoItems[0];
        if (primaryItem) {
          setLoadedWeight(
            shpRes.data.weightKg ??
              weightKg(primaryItem.expectedQuantity, primaryItem.unit),
          );
        }
      }

      const { loaded, unloaded } = await loadDeliveryMeasurement(
        evidenceRepository,
        targetTrip.tripId,
        targetTrip.shipmentId,
      );
      assertLoad();
      setItemCounts(restoreItemCounts(manifest, unloaded));
      setVarianceRemark(unloaded?.varianceNote || '');
      setHasConfirmedUnload(!!unloaded);
      setSavedUnload(unloaded || null);
      setIsCorrecting(false);
      setCorrectionReason('');
      setSavedReview('');
      setLoadedWeight(loaded.measuredQuantity);
      setLoadedPackages(loaded.packageCount);
      setDeliveredWeight(unloaded ? String(unloaded.measuredQuantity) : '');
      setDeliveredPackages(unloaded ? String(unloaded.packageCount ?? '') : '');
      if (unloaded?.reviewRequired)
        setSavedReview(
          measurementReviewMessage(
            measurementReview({
              manifest,
              stage: 'delivery',
              items: unloaded.items || [],
              weightKg: unloaded.measuredQuantity,
              baselineWeightKg: loaded.measuredQuantity,
              packages: unloaded.packageCount ?? 0,
              baselinePackages: loaded.packageCount,
            }).differences,
          ),
        );
      setGrossWeight(
        unloaded?.grossWeightKg === undefined
          ? ''
          : String(unloaded.grossWeightKg),
      );
      setTareWeight(
        unloaded?.tareWeightKg === undefined
          ? ''
          : String(unloaded.tareWeightKg),
      );
      setAssessment(weightAssessmentLabel(unloaded?.weightAssessment));

      // Load or Initialize Delivery Checklist
      const chkRes = await tripRepository.getTripChecklist(
        targetTrip.tripId,
        'delivery',
        pooled ? targetTrip.shipmentId : undefined,
      );
      if (chkRes.success && chkRes.data) {
        setChecklist(chkRes.data);
      }

      // Load existing delivery photo evidence
      const evdRes = await evidenceRepository.getEvidenceByTrip(
        targetTrip.tripId,
        'delivery',
      );
      if (evdRes.success && evdRes.data.length > 0) {
        evdRes.data = evdRes.data.filter(
          (e) =>
            (targetTrip!.consignments?.length || 0) <= 1 ||
            e.consignmentId === targetTrip!.shipmentId,
        );
        setUploadedPhotoUris(
          evdRes.data
            .filter((e) => e.syncStatus === 'confirmed')
            .map((e) => e.localUri),
        );
        const cargoPhoto = evdRes.data.find(
          (e) => e.type === 'cargo_delivered',
        );
        const challanPhoto = evdRes.data.find(
          (e) => e.type === 'document_sign',
        );
        const damagePhoto = evdRes.data.find((e) => e.type === 'cargo_damage');
        if (cargoPhoto) setUnloadedCargoUri(cargoPhoto.localUri);
        if (challanPhoto) setSignedChallanUri(challanPhoto.localUri);
        if (damagePhoto) setDamageProofUri(damagePhoto.localUri);
      }
    } catch (err: any) {
      if (!isCurrent() || generation !== loadGeneration.current) return;
      setError(err?.message || 'Failed to load delivery preparation context.');
    } finally {
      if (isCurrent() && generation === loadGeneration.current)
        setIsLoading(false);
    }
  }, [
    tripId,
    consignmentId,
    poolMode,
    resolutionStatus,
    assertCurrent,
    isCurrent,
  ]);

  useFocusEffect(
    useCallback(() => {
      void loadData();
      return () => {
        loadGeneration.current++;
      };
    }, [loadData]),
  );

  const toggleChecklistItem = (itemId: string) => {
    if (!checklist || checklist.status === 'ready_for_verification') return;

    const now = new Date().toISOString();
    const updatedItems = checklist.items.map((item) => {
      if (item.id === itemId) {
        const next = !item.isCompleted;
        return {
          ...item,
          isCompleted: next,
          completedAt: next ? now : undefined,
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
    if (!checklist || checklist.status === 'ready_for_verification') return;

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

  // Image Capture Handler
  const handleCapturePhoto = async (
    type: 'cargo_delivered' | 'document_sign' | 'cargo_damage',
    source: 'camera' | 'gallery',
  ) => {
    try {
      if (source === 'camera') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          Alert.alert(
            driverCopy('Camera Access Required'),
            driverCopy(
              'Please enable camera permissions to photograph unloaded freight and signed challan documents.',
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
          if (type === 'cargo_delivered') setUnloadedCargoUri(uri);
          else if (type === 'document_sign') setSignedChallanUri(uri);
          else setDamageProofUri(uri);
        }
      } else {
        const permission =
          await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          Alert.alert(
            driverCopy('Gallery Access Required'),
            driverCopy(
              'Please enable photo library permissions to select document files.',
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
          if (type === 'cargo_delivered') setUnloadedCargoUri(uri);
          else if (type === 'document_sign') setSignedChallanUri(uri);
          else setDamageProofUri(uri);
        }
      }
    } catch {
      Alert.alert(
        driverCopy('Photo Unavailable'),
        driverCopy('Could not open the camera or gallery. Please try again.'),
      );
    }
  };

  const handleSaveCorrection = () => {
    if (!trip || !savedUnload || !isCorrecting || isValidating) return;
    try {
      assertCurrent();
      const reason = correctionReason.trim();
      if (reason.length < 5 || reason.length > 1000)
        throw new Error('Enter a correction reason of 5–1,000 characters.');
      const measurement = measuredKg(deliveredWeight, grossWeight, tareWeight);
      const items = measurementItems(itemManifest, itemCounts);
      const note = measurementNote(varianceRemark);
      if (
        !/^\d+$/.test(deliveredPackages.trim()) ||
        !Number.isSafeInteger(Number(deliveredPackages))
      )
        throw new Error('Enter a nonnegative whole package count.');
      const reviewed = measurementReview({
        manifest: itemManifest!,
        stage: 'delivery',
        items,
        weightKg: measurement.actualWeightKg,
        baselineWeightKg: loadedWeight,
        packages: Number(deliveredPackages),
        baselinePackages: loadedPackages,
      });
      const previousItems =
        savedUnload.items
          ?.map((item) => {
            const label = itemManifest?.items.find(
              (line) => line.orderItemId === item.orderItemId,
            );
            return driverCopy('{value0}: {value1} {value2}', {
              value0: label?.label || item.orderItemId,
              value1: item.actualQuantity,
              value2: label?.unitCode || '',
            });
          })
          .join('\n') || 'See saved measurement';
      const snapshot = {
        tripId: trip.tripId,
        stage: 'delivery' as const,
        itemId: trip.shipmentId,
        consignmentId: trip.shipmentId,
        evidenceId: savedUnload.evidenceId,
        measuredQuantity: measurement.actualWeightKg,
        grossWeightKg: measurement.grossWeightKg,
        tareWeightKg: measurement.tareWeightKg,
        scalePrecisionG: savedUnload.scalePrecisionG,
        packageCount: Number(deliveredPackages),
        unit: 'KG',
        items,
        varianceNote: note,
        capturedAt: new Date().toISOString(),
        correction: {
          eventId: savedUnload.quantityRecordId,
          expectedRevision: savedUnload.correctionRevision || 0,
          reason,
        },
      };
      Alert.alert(
        driverCopy('Confirm delivery correction'),
        driverCopy(
          'Previously saved:\n{value0}\nCargo weight: {value1} kg; packages: {value2}\n\nCorrected measurement:\n{value3}\n\nReason: {value4}\n\nThe original record stays in the audit history. Remaining discrepancies still require review.',
          {
            value0: previousItems,
            value1: savedUnload.measuredQuantity,
            value2: savedUnload.packageCount,
            value3: reviewed.summary,
            value4: reason,
          },
        ),
        [
          { text: driverCopy('Keep editing'), style: 'cancel' },
          {
            text: driverCopy('Save correction'),
            onPress: async () => {
              if (submitLock.current || !isCurrent()) return;
              submitLock.current = true;
              setIsValidating(true);
              try {
                assertCurrent();
                const result =
                  await evidenceRepository.recordQuantity(snapshot);
                assertCurrent();
                if (!result.success) throw new Error(result.error.message);
                if (result.data.syncStatus !== 'confirmed')
                  throw new Error(
                    'Correction is not confirmed. Refresh before retrying.',
                  );
                await loadData();
                Alert.alert(
                  driverCopy('Correction saved'),
                  result.data.reviewRequired
                    ? 'The correction is audited. Remaining discrepancies still require Fleet review.'
                    : 'The correction is audited. Continue the delivery checks and receiver handover.',
                );
              } catch (error) {
                if (isCurrent())
                  Alert.alert(
                    driverCopy('Correction not saved'),
                    error instanceof Error
                      ? error.message
                      : 'Reconnect and retry.',
                  );
              } finally {
                submitLock.current = false;
                if (isCurrent()) setIsValidating(false);
              }
            },
          },
        ],
      );
    } catch (error) {
      Alert.alert(
        driverCopy('Check correction'),
        error instanceof Error ? error.message : 'Check the entered values.',
      );
    }
  };

  const handleValidateAndProceed = async () => {
    if (!trip || !shipment || !checklist || isValidating) return;

    // 1. Validate Checklist
    const missingChecks = checklist.items.filter(
      (i) => i.isRequired && !i.isCompleted,
    );
    if (missingChecks.length > 0) {
      const missingList = missingChecks
        .map((m) => `• ${driverLabel(m.title)}`)
        .join('\n');
      Alert.alert(
        driverCopy('Incomplete Delivery Checks'),
        driverCopy(
          'The following mandatory delivery inspection checks must be verified before proceeding to receiver OTP verification:\n\n{value0}',
          { value0: missingList },
        ),
        [{ text: driverCopy('Review Checklist'), style: 'cancel' }],
      );
      return;
    }

    // 2. Validate Delivered Weight
    let items: QuantityRecord['items'];
    let note: string | undefined;
    let measurement: ReturnType<typeof measuredKg>;
    try {
      assertCurrent();
      items = measurementItems(itemManifest, itemCounts);
      note = measurementNote(varianceRemark);
      measurement = measuredKg(deliveredWeight, grossWeight, tareWeight);
    } catch (error) {
      Alert.alert(
        driverCopy('Invalid measurement'),
        error instanceof Error ? error.message : 'Check kilograms.',
      );
      return;
    }
    const parsedWeight = measurement.actualWeightKg;
    if (
      !/^\d+$/.test(deliveredPackages.trim()) ||
      !Number.isSafeInteger(Number(deliveredPackages))
    ) {
      Alert.alert(
        driverCopy('Invalid packages'),
        driverCopy('Enter the actual nonnegative whole package count.'),
      );
      return;
    }

    if (isNaN(parsedWeight) || parsedWeight < 0) {
      Alert.alert(
        driverCopy('Invalid Delivered Weight'),
        driverCopy('Please enter a valid delivered weight greater than 0.'),
      );
      return;
    }

    // 3. Validate Required Photo Proofs
    if (!unloadedCargoUri || !signedChallanUri) {
      const missingPhotos: string[] = [];
      if (!unloadedCargoUri)
        missingPhotos.push('• Unloaded Cargo at Consignee Dock photo');
      if (!signedChallanUri)
        missingPhotos.push('• Signed Delivery Challan / LR photo');

      Alert.alert(
        driverCopy('Missing Mandatory Evidence'),
        driverCopy(
          'Consignee delivery protocol requires the following verified photo attachments:\n\n{value0}\n\nPlease photograph all required evidence before continuing.',
          { value0: missingPhotos.join('\n') },
        ),
        [{ text: driverCopy('Attach Photos'), style: 'cancel' }],
      );
      return;
    }

    const comparison = measurementReview({
      manifest: itemManifest!,
      stage: 'delivery',
      items: items!,
      weightKg: parsedWeight,
      baselineWeightKg: loadedWeight,
      packages: Number(deliveredPackages),
      baselinePackages: loadedPackages,
    });
    const submitConfirmed = async () => {
      if (submitLock.current || !isCurrent()) return;
      if (submitLock.current) return;
      submitLock.current = true;
      setIsValidating(true);
      try {
        const now = new Date().toISOString();
        // Mark checklist as ready_for_verification
        const completedChecklist: TripChecklist = {
          ...checklist,
          status: 'ready_for_verification',
          completedAt: now,
        };
        // 1. Save mandatory delivery photos first to obtain verified evidence ID
        let deliveryEvidenceId: string | undefined;
        const photoRes = await saveDeliveryPhoto({
          tripId: trip.tripId,
          consignmentId: trip.shipmentId,
          stage: 'delivery',
          type: 'cargo_delivered',
          localUri: unloadedCargoUri,
          capturedAt: now,
        });
        if (!photoRes.success) throw new Error(photoRes.error.message);
        deliveryEvidenceId = photoRes.data.evidenceId;

        const challanRes = await saveDeliveryPhoto({
          tripId: trip.tripId,
          consignmentId: trip.shipmentId,
          stage: 'delivery',
          type: 'document_sign',
          localUri: signedChallanUri,
          capturedAt: now,
        });
        if (!challanRes.success) throw new Error(challanRes.error.message);

        if (damageProofUri) {
          const damagePhoto = await saveDeliveryPhoto({
            tripId: trip.tripId,
            consignmentId: trip.shipmentId,
            stage: 'delivery',
            type: 'cargo_damage',
            localUri: damageProofUri,
            capturedAt: now,
          });
          if (!damagePhoto.success) throw new Error(damagePhoto.error.message);
        }

        // 2. Record final delivery quantity with consignment and package count
        assertCurrent();
        const quantityRes =
          hasConfirmedUnload && savedUnload
            ? { success: true as const, data: savedUnload }
            : await evidenceRepository.recordQuantity({
                tripId: trip.tripId,
                stage: 'delivery',
                itemId: trip.shipmentId,
                consignmentId: trip.shipmentId,
                packageCount: Number(deliveredPackages),
                evidenceId: deliveryEvidenceId,
                measuredQuantity: parsedWeight,
                grossWeightKg: grossWeight ? Number(grossWeight) : undefined,
                tareWeightKg: tareWeight ? Number(tareWeight) : undefined,
                unit: 'KG',
                items,
                varianceNote: note,
                capturedAt: now,
              });
        assertCurrent();
        if (!quantityRes.success) throw new Error(quantityRes.error.message);
        setAssessment(weightAssessmentLabel(quantityRes.data.weightAssessment));
        if (quantityRes.data.syncStatus !== 'confirmed') {
          throw new Error(
            'The unload event is saved on this device. Wait for server confirmation before delivery verification.',
          );
        }
        setSavedUnload(quantityRes.data);
        setHasConfirmedUnload(true);
        if (quantityRes.data.reviewRequired) {
          const message = measurementReviewMessage(comparison.differences);
          setSavedReview(message);
          if (quantityRes.data.syncStatus === 'confirmed') {
            setItemCounts(
              Object.fromEntries(
                items!.map((i) => [i.orderItemId, String(i.actualQuantity)]),
              ),
            );
            setDeliveredWeight(String(parsedWeight));
            setDeliveredPackages(String(Number(deliveredPackages)));
            setHasConfirmedUnload(true);
          }
          Alert.alert(driverCopy('Measurement requires review'), message);
          return;
        }

        const checklistRes =
          await tripRepository.saveTripChecklist(completedChecklist);
        if (!checklistRes.success) throw new Error(checklistRes.error.message);
        setChecklist(checklistRes.data);

        if (isPooledDelivery) {
          const current = await getPoolExecution(trip.tripId);
          assertCurrent();
          if (!current?.nextStop?.dropConsignmentIds.includes(trip.shipmentId))
            throw new Error('Route changed. Refresh the current pooled stops.');
          await completePoolStop(
            trip.tripId,
            current.nextStop.id,
            current.tripVersion,
            challanRes.data.evidenceId,
          );
          assertCurrent();
          router.replace({
            pathname: '/(app)/trip/pooled',
            params: { tripId: trip.tripId },
          });
          return;
        }

        const prepared = await evidenceRepository.prepareDelivery(
          trip.tripId,
          challanRes.data.evidenceId,
        );
        if (!prepared.success) throw new Error(prepared.error.message);

        // Record milestone and transition trip state to unloading if currently in_transit or at_delivery
        if (trip.status === 'in_transit') {
          await tripRepository.updateTripStatus(trip.tripId, 'at_delivery');
        }
        if (trip.status === 'at_delivery' || trip.status === 'in_transit') {
          await tripRepository.updateTripStatus(trip.tripId, 'unloading', {
            note: `Delivery prepared. Unloading and evidence verified. Ready for receiver OTP verification.`,
            details: { evidenceId: deliveryEvidenceId },
          });
        }

        Alert.alert(
          driverCopy('Ready for Verification'),
          driverCopy(
            'Delivery evidence is uploaded and the server is awaiting the receiver code. Ask the buyer to issue a delivery code before continuing.',
          ),
          [
            {
              text: driverCopy('Proceed to Receiver OTP →'),
              onPress: () => {
                router.push({
                  pathname: '/(app)/trip/delivery-otp',
                  params: {
                    tripId: trip.tripId,
                    consignmentId: trip.shipmentId,
                  },
                });
              },
            },
          ],
        );
      } catch (err: any) {
        if (!isCurrent()) return;
        Alert.alert(
          driverCopy('Validation Error'),
          driverError(err?.message || 'Failed to prepare delivery.'),
        );
      } finally {
        submitLock.current = false;
        setIsValidating(false);
      }
    };
    Alert.alert(
      driverCopy('Confirm delivery measurement'),
      driverCopy(
        '{value0}\n\nCheck the cargo actually unloaded for this order. Differences may require Fleet review.',
        { value0: comparison.summary },
      ),
      [
        { text: driverCopy('Back to edit'), style: 'cancel' },
        {
          text: driverCopy('Confirm & record delivery'),
          onPress: () => void submitConfirmed(),
        },
      ],
    );
  };

  if (isLoading) {
    return (
      <ScreenWrapper>
        <Header
          title={driverCopy('Delivery Evidence')}
          showBack
          onBack={() => router.back()}
        />
        <View className="flex-1 justify-center items-center p-6">
          <LoadingIndicator
            label={driverCopy('Loading delivery dock context...')}
          />
        </View>
      </ScreenWrapper>
    );
  }

  if (
    !error &&
    trip &&
    (trip.awaitingBuyerConfirmation ||
      deliveryHandoverVerified(trip) ||
      trip.status === 'delivered')
  )
    return (
      <ScreenWrapper>
        <Header
          title={driverCopy(
            deliveryReceiptComplete(trip)
              ? 'Delivery complete'
              : deliveryHandoverVerified(trip)
                ? 'Handover verified'
                : 'Delivery measurement recorded',
          )}
        />
        <Text>
          {trip.shipmentId} ·{' '}
          {trip.destination?.addressLine || trip.destination?.city}
        </Text>
        <Text>
          {deliveryHandoverVerified(trip)
            ? driverCopy(
                deliveryReceiptComplete(trip)
                  ? 'Goods received. This delivery is complete; no additional Buyer confirmation is required.'
                  : 'This Buyer’s PIN was verified earlier, but final receipt needs reviewed reconciliation. Do not request another PIN or upload the saved proof again.',
              )
            : trip.status === 'delivered'
              ? driverCopy(
                  'Delivery is confirmed. Open the summary to view the result.',
                )
              : driverCopy(
                  'Delivery evidence is submitted. Continue with receiver verification; do not create a replacement measurement.',
                )}
        </Text>
        <Button
          title={
            isPooledDelivery
              ? driverCopy('CONTINUE TO POOLED STOPS')
              : deliveryHandoverVerified(trip) || trip.status === 'delivered'
                ? driverCopy('VIEW DELIVERY SUMMARY')
                : driverCopy('CONTINUE TO RECEIVER OTP')
          }
          onPress={() =>
            router.push({
              pathname: isPooledDelivery
                ? '/(app)/trip/pooled'
                : deliveryHandoverVerified(trip) || trip.status === 'delivered'
                  ? '/(app)/trip/summary'
                  : '/(app)/trip/delivery-otp',
              params: { tripId: trip.tripId, consignmentId: trip.shipmentId },
            })
          }
        />
      </ScreenWrapper>
    );
  if (error || !trip || !shipment || !checklist) {
    return (
      <ScreenWrapper>
        <Header
          title={driverCopy('Delivery Evidence')}
          showBack
          onBack={() => router.back()}
        />
        <View className="flex-1 p-4 justify-center">
          <ErrorState
            message={driverError(
              error || driverCopy('Delivery context unavailable.'),
            )}
            onRetry={loadData}
          />
        </View>
      </ScreenWrapper>
    );
  }

  const unit = 'KG';
  const deliveredNum = parseFloat(deliveredWeight) || 0;
  const variance = deliveredNum - loadedWeight;
  const isOwner = trip.driverId === driver?.driverId;
  const isDelivered = trip.status === 'delivered';
  const isReady = checklist.status === 'ready_for_verification';
  const deliveryGate =
    tripContact(trip, 'destination', trip.shipmentId) ||
    ((trip.consignments?.length || 0) <= 1 ? trip.destination : undefined);

  return (
    <ScreenWrapper>
      <Header
        title={driverCopy(
          isCorrecting ? 'Edit saved measurement' : 'Delivery Preparation',
        )}
        subtitle={
          itemManifest?.consignmentRef ||
          shipment.publicRef ||
          shipment.orderReference
        }
        showBack
        onBack={() => router.back()}
        rightAction={
          isDelivered ? (
            <Badge
              label={driverCopy('DELIVERED')}
              variant="confirmed"
              size="sm"
            />
          ) : isReady ? (
            <Badge
              label={driverCopy('READY FOR OTP')}
              variant="assigned"
              size="sm"
            />
          ) : null
        }
      />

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
        <Card
          level={2}
          title={driverCopy('Prepare this Buyer delivery')}
          className="mb-3"
        >
          <Text className="text-sm font-work text-on-surface-variant">
            {driverCopy(
              'Quantities → Photos and signed proof → This Buyer’s PIN',
            )}
          </Text>
          <Text
            accessibilityLiveRegion="polite"
            className="text-sm font-work mt-2"
          >
            {driverCopy('Required checks: {value0}/{value1}', {
              value0: checklist.items.filter(
                (i) => i.isRequired && i.isCompleted,
              ).length,
              value1: checklist.items.filter((i) => i.isRequired).length,
            })}
          </Text>
          <Text className="text-sm font-work mt-2">
            {driverCopy(
              'Required photos attached: {value0}/2 · Server confirmed: {value1}/2',
              {
                value0: Number(!!unloadedCargoUri) + Number(!!signedChallanUri),
                value1:
                  Number(
                    !!unloadedCargoUri &&
                      uploadedPhotoUris.includes(unloadedCargoUri),
                  ) +
                  Number(
                    !!signedChallanUri &&
                      uploadedPhotoUris.includes(signedChallanUri),
                  ),
              },
            )}
          </Text>
          {hasConfirmedUnload && (
            <Text className="text-sm font-work mt-2">
              {driverCopy(
                'Quantities saved. Continue with the remaining delivery checks; do not record them again.',
              )}
            </Text>
          )}
        </Card>

        {/* 2. Destination Dock & Contact Card */}
        <Card level={2} className="mb-3">
          <View className="pb-3 border-b border-outline">
            <Text className="text-[10px] font-mono text-on-surface-variant uppercase tracking-wider">
              {driverCopy('CONSIGNEE RECEIVING DOCK')}
            </Text>
            <Text className="text-sm font-space-bold text-on-surface mt-0.5">
              {deliveryGate?.name ||
                deliveryGate?.city ||
                driverCopy('Address unavailable')}
            </Text>
            <Text className="text-xs font-work text-on-surface-variant mt-0.5">
              {deliveryGate?.addressLine || driverCopy('Address unavailable')}
            </Text>
          </View>

          <Text className="text-sm font-space-bold mt-3">
            {shipment.publicRef ||
              itemManifest?.consignmentRef ||
              trip.shipmentId}{' '}
            · {deliveryGate?.contactPerson}
          </Text>
          <TripContactCard
            trip={trip}
            kind="delivery"
            consignmentId={trip.shipmentId}
          />
        </Card>

        {/* 3. Quantity Comparison Review Card */}
        <Card
          level={1}
          title={driverCopy('1. Delivery quantities')}
          className="mb-3"
        >
          <View className="flex-row items-center justify-between p-2.5 bg-surface-lowest rounded border border-outline mb-3">
            <View>
              <Text className="text-[10px] font-mono text-on-surface-variant uppercase">
                {driverCopy('ORIGIN LOADED WEIGHT')}
              </Text>
              <Text className="text-sm font-mono-bold text-on-surface mt-0.5">
                {loadedWeight.toLocaleString(driverLocale())} {unit}
              </Text>
            </View>
            <View className="items-end">
              <Text className="text-[10px] font-mono text-on-surface-variant uppercase">
                {driverCopy('MANIFEST REFERENCE')}
              </Text>
              <Text className="text-xs font-mono text-on-surface-variant mt-0.5">
                {shipment.orderReference}
              </Text>
            </View>
          </View>

          {/* Delivered Weight Input */}
          <Text className="text-xs text-on-surface-variant mb-3">
            {driverCopy(
              'Enter the cargo weight unloaded for this order, not the pickup or whole truck reading. Loaded values are references only.',
            )}
          </Text>
          {savedUnload && !isDelivered && !trip.awaitingBuyerConfirmation ? (
            <View className="gap-3 mb-4">
              <Text>
                {driverCopy(
                  'Saved delivery measurement · revision  {value0}. The original values are retained when you submit a correction.',
                  { value0: savedUnload.correctionRevision || 0 },
                )}
              </Text>
              {savedUnload.correctionReason ? (
                <Text>
                  {driverCopy('Last correction: {value0}', {
                    value0: savedUnload.correctionReason,
                  })}
                </Text>
              ) : null}
              {!isCorrecting ? (
                <Button
                  title={driverCopy('CORRECT SAVED DELIVERY MEASUREMENTS')}
                  variant="outline"
                  disabled={isValidating || !isApproved || !isOwner}
                  onPress={() => setIsCorrecting(true)}
                />
              ) : (
                <View className="gap-3">
                  <Text>
                    {driverCopy(
                      'Correct typing mistakes using the actual cargo delivered. A genuine shortage must remain recorded.',
                    )}
                  </Text>
                  <MeasurementCorrectionReview
                    saved={savedUnload}
                    manifest={itemManifest}
                    counts={itemCounts}
                    weight={deliveredWeight}
                    packages={deliveredPackages}
                    reason={correctionReason}
                    onReason={setCorrectionReason}
                    reasonLabel={driverCopy('Delivery correction reason')}
                    disabled={isValidating}
                  />
                </View>
              )}
            </View>
          ) : null}
          <WeightMeasurementFields
            gross={grossWeight}
            tare={tareWeight}
            onGross={setGrossWeight}
            onTare={setTareWeight}
            disabled={isDelivered || measurementLocked || isValidating}
          />
          <Text>{assessment}</Text>
          {savedReview ? (
            <Text accessibilityRole="alert" className="text-red-700">
              {savedReview.replace(
                'Do not submit a replacement or treat this as approval to continue.',
                'Use Correct saved delivery measurements below for a typing mistake. Genuine discrepancies still need Fleet review.',
              )}
            </Text>
          ) : null}
          <View className="mb-3">
            <Text className="text-[10px] font-mono-bold text-on-surface-variant uppercase mb-1">
              {driverCopy('ACTUAL DELIVERED WEIGHT ({value0}) *', {
                value0: unit,
              })}
            </Text>
            <TextInput
              accessibilityLabel={driverCopy(
                'Actual unloaded cargo weight in kilograms',
              )}
              value={deliveredWeight}
              onChangeText={setDeliveredWeight}
              keyboardType="numeric"
              editable={!isDelivered && !measurementLocked && !isValidating}
              placeholder={driverCopy('e.g. {value0}', {
                value0: loadedWeight,
              })}
              placeholderTextColor="#A8A29E"
              className="bg-surface-lowest border border-outline rounded p-3 text-base font-mono-bold text-on-surface"
            />
          </View>

          {/* Scale Variance Indicator */}
          {deliveredNum > 0 && deliveredNum !== loadedWeight && (
            <View className="bg-surface-subtle p-2.5 rounded border border-outline mb-3">
              <View className="flex-row items-center justify-between">
                <Text className="text-[10px] font-mono text-on-surface-variant uppercase">
                  {driverCopy('UNLOAD VARIANCE:')}
                </Text>
                <Text
                  className={`text-xs font-mono-bold ${variance < 0 ? 'text-primary' : 'text-on-surface'}`}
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

          <LoadItemFields
            manifest={itemManifest}
            counts={itemCounts}
            onChange={setItemCounts}
            note={varianceRemark}
            onNote={setVarianceRemark}
            stage="delivery"
            correctionAvailable={
              !!savedUnload && !isDelivered && !trip.awaitingBuyerConfirmation
            }
            disabled={isDelivered || measurementLocked || isValidating}
          />
          {/* Delivered Package Count */}
          <View>
            <Text className="text-[10px] font-mono-bold text-on-surface-variant uppercase mb-1">
              {driverCopy('DELIVERED PACKAGE COUNT (BAGS / UNITS)')}
            </Text>
            <TextInput
              accessibilityLabel={driverCopy('Delivered package count')}
              value={deliveredPackages}
              onChangeText={setDeliveredPackages}
              keyboardType="numeric"
              editable={!isDelivered && !measurementLocked && !isValidating}
              placeholder={driverCopy('e.g. 848')}
              placeholderTextColor="#A8A29E"
              className="bg-surface-lowest border border-outline rounded p-2.5 text-sm font-mono text-on-surface"
            />
          </View>
        </Card>

        {/* 4. Delivery Inspection Checklist */}
        <Text className="text-xs font-mono-bold text-on-surface-variant uppercase tracking-wider mb-2 px-1">
          {driverCopy('DELIVERY INSPECTION CHECKS ({value0})', {
            value0: checklist.items.length,
          })}
        </Text>

        <View className="flex-col gap-2.5 mb-4">
          {checklist.items.map((item, index) => {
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
                <View className="flex-row items-start justify-between pb-2 border-b border-outline/50">
                  <View className="flex-row items-center flex-1 pr-2">
                    <TouchableOpacity
                      activeOpacity={0.7}
                      disabled={
                        isDelivered || hasConfirmedUnload || isValidating
                      }
                      onPress={() => toggleChecklistItem(item.id)}
                      className="mr-2.5"
                    >
                      {item.isCompleted ? (
                        <CheckCircle2 size={22} color="#15803D" />
                      ) : (
                        <Circle size={22} color="#4B6355" />
                      )}
                    </TouchableOpacity>

                    <Text className="text-[10px] font-mono text-on-surface-variant">
                      #{index + 1} {item.code}
                    </Text>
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

                <TouchableOpacity
                  activeOpacity={0.7}
                  disabled={isDelivered || hasConfirmedUnload || isValidating}
                  onPress={() => toggleChecklistItem(item.id)}
                  className="pt-2"
                >
                  <Text className="text-sm font-space-bold text-on-surface">
                    {item.title}
                  </Text>
                  <Text className="text-xs font-work text-on-surface-variant mt-1 leading-relaxed">
                    {item.description}
                  </Text>
                </TouchableOpacity>

                {/* Optional Note Row */}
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
                          ? driverCopy('Observation added')
                          : driverCopy('Add delivery observation')}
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
                        {driverCopy('Verified  {value0}', {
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
                          'Add delivery note (e.g. dock bay 4, signed by receiver)',
                        )}
                        placeholderTextColor="#A8A29E"
                        editable={
                          !isDelivered && !measurementLocked && !isValidating
                        }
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

        {/* 5. Delivery Photo Evidence Section */}
        <Text className="text-xs font-mono-bold text-on-surface-variant uppercase tracking-wider mb-2 px-1">
          {driverCopy('2. Photos and signed proof')}
        </Text>

        {/* Photo 1: Unloaded Cargo at Dock (Mandatory) */}
        <Card level={unloadedCargoUri ? 2 : 1} className="mb-3">
          <View className="flex-row items-center justify-between pb-2 border-b border-outline/50 mb-2">
            <View className="flex-row items-center">
              <PackageCheck size={16} color="#165B33" />
              <Text className="text-xs font-space-bold text-on-surface ml-1.5">
                {driverCopy('Unloaded Cargo at Dock Photo')}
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
              'Photograph the cargo safely placed on the consignee receiving bay before driver departure.',
            )}
          </Text>

          {unloadedCargoUri ? (
            <View className="relative rounded overflow-hidden border border-outline bg-surface-lowest mb-2">
              <Image
                source={{ uri: unloadedCargoUri }}
                className="w-full h-44 rounded"
                resizeMode="cover"
              />
              <View className="absolute top-2 left-2">
                <Badge
                  label={
                    uploadedPhotoUris.includes(unloadedCargoUri)
                      ? driverCopy('UPLOADED · SERVER CONFIRMED')
                      : driverCopy('PHOTO DRAFT · NOT UPLOADED')
                  }
                  variant={
                    uploadedPhotoUris.includes(unloadedCargoUri)
                      ? 'confirmed'
                      : 'pending'
                  }
                  size="sm"
                />
              </View>
              {!isDelivered && !hasConfirmedUnload && (
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setUnloadedCargoUri(null)}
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
                disabled={isDelivered || hasConfirmedUnload || isValidating}
                onPress={() => handleCapturePhoto('cargo_delivered', 'camera')}
                className="flex-1 bg-primary/10 border border-primary/30 p-3 rounded items-center justify-center flex-row"
              >
                <Camera size={16} color="#165B33" />
                <Text className="text-xs font-mono-bold text-primary ml-1.5">
                  {driverCopy('CAMERA')}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                disabled={isDelivered || hasConfirmedUnload || isValidating}
                onPress={() => handleCapturePhoto('cargo_delivered', 'gallery')}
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

        {/* Photo 2: Signed Delivery Challan / LR (Mandatory) */}
        <Card level={signedChallanUri ? 2 : 1} className="mb-3">
          <View className="flex-row items-center justify-between pb-2 border-b border-outline/50 mb-2">
            <View className="flex-row items-center">
              <FileCheck size={16} color="#165B33" />
              <Text className="text-xs font-space-bold text-on-surface ml-1.5">
                {driverCopy('Signed Delivery Challan / LR Photo')}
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
              'Photograph the physical LR delivery slip with consignee stamp, signature, and date.',
            )}
          </Text>

          {signedChallanUri ? (
            <View className="relative rounded overflow-hidden border border-outline bg-surface-lowest mb-2">
              <Image
                source={{ uri: signedChallanUri }}
                className="w-full h-44 rounded"
                resizeMode="cover"
              />
              <View className="absolute top-2 left-2">
                <Badge
                  label={
                    uploadedPhotoUris.includes(signedChallanUri)
                      ? driverCopy('UPLOADED · SERVER CONFIRMED')
                      : driverCopy('PHOTO DRAFT · NOT UPLOADED')
                  }
                  variant={
                    uploadedPhotoUris.includes(signedChallanUri)
                      ? 'confirmed'
                      : 'pending'
                  }
                  size="sm"
                />
              </View>
              {!isDelivered && !hasConfirmedUnload && (
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setSignedChallanUri(null)}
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
                disabled={isDelivered || hasConfirmedUnload || isValidating}
                onPress={() => handleCapturePhoto('document_sign', 'camera')}
                className="flex-1 bg-primary/10 border border-primary/30 p-3 rounded items-center justify-center flex-row"
              >
                <Camera size={16} color="#165B33" />
                <Text className="text-xs font-mono-bold text-primary ml-1.5">
                  {driverCopy('CAMERA')}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                disabled={isDelivered || hasConfirmedUnload || isValidating}
                onPress={() => handleCapturePhoto('document_sign', 'gallery')}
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

        {/* Photo 3: Optional Damage / Discrepancy Photo */}
        <Card level={damageProofUri ? 2 : 1} className="mb-4">
          <View className="flex-row items-center justify-between pb-2 border-b border-outline/50 mb-2">
            <View className="flex-row items-center">
              <AlertTriangle size={16} color="#4B6355" />
              <Text className="text-xs font-space-bold text-on-surface ml-1.5">
                {driverCopy('Cargo Discrepancy / Damage Photo')}
              </Text>
            </View>
            <Badge label={driverCopy('OPTIONAL')} variant="neutral" size="sm" />
          </View>

          <Text className="text-xs font-work text-on-surface-variant mb-3 leading-relaxed">
            {driverCopy(
              'Attach photo proof if any packaging tears, wet sacks, or coil abrasions were flagged by the receiver.',
            )}
          </Text>

          {damageProofUri ? (
            <View className="relative rounded overflow-hidden border border-outline bg-surface-lowest mb-2">
              <Image
                source={{ uri: damageProofUri }}
                className="w-full h-44 rounded"
                resizeMode="cover"
              />
              <View className="absolute top-2 left-2">
                <Badge
                  label={
                    uploadedPhotoUris.includes(damageProofUri)
                      ? driverCopy('UPLOADED · SERVER CONFIRMED')
                      : driverCopy('PHOTO DRAFT · NOT UPLOADED')
                  }
                  variant={
                    uploadedPhotoUris.includes(damageProofUri)
                      ? 'confirmed'
                      : 'pending'
                  }
                  size="sm"
                />
              </View>
              {!isDelivered && !hasConfirmedUnload && (
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setDamageProofUri(null)}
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
                disabled={isDelivered || hasConfirmedUnload || isValidating}
                onPress={() => handleCapturePhoto('cargo_damage', 'camera')}
                className="flex-1 bg-surface border border-outline p-3 rounded items-center justify-center flex-row"
              >
                <Camera size={16} color="#4B6355" />
                <Text className="text-xs font-mono-bold text-on-surface ml-1.5">
                  {driverCopy('CAMERA')}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                disabled={isDelivered || hasConfirmedUnload || isValidating}
                onPress={() => handleCapturePhoto('cargo_damage', 'gallery')}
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

        {/* 6. Action & Gating Card */}
        <Card level={2} className="mb-4">
          {isDelivered ? (
            <View className="flex-col gap-2.5">
              <View className="flex-row items-center">
                <CheckCircle2 size={16} color="#15803D" />
                <Text className="text-xs font-space-bold text-status-confirmed ml-2">
                  {driverCopy('DELIVERY OFFICIALLY CONFIRMED & CLOSED')}
                </Text>
              </View>
              <Text className="text-xs font-work text-on-surface-variant leading-relaxed">
                {driverCopy(
                  'Consignee OTP verification completed. Trip completion is recorded by {value0}; no official e-way bill is stored here.',
                  { value0: APP_CONFIG.BRAND_NAME },
                )}
              </Text>
              <Button
                title={driverCopy('VIEW TRIP SUMMARY →')}
                variant="primary"
                size="lg"
                onPress={() => {
                  router.push({
                    pathname: '/(app)/trip/summary',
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
              <View className="flex-row items-start">
                <ShieldCheck size={16} color="#165B33" className="mt-0.5" />
                <View className="ml-2 flex-1">
                  <Text className="text-xs font-space-bold text-on-surface">
                    {driverCopy('Consignee Verification Protocol')}
                  </Text>
                  <Text className="text-[11px] font-work text-on-surface-variant mt-0.5 leading-relaxed">
                    {driverCopy(
                      'Validating this delivery review marks evidence as',
                    )}{' '}
                    <Text className="font-mono-bold text-primary">
                      {driverCopy('READY FOR VERIFICATION')}
                    </Text>
                    {driverCopy(
                      '. The consignment cannot be closed until the receiver verifies OTP.',
                    )}
                  </Text>
                </View>
              </View>

              {!isCorrecting && savedReview ? (
                <View className="gap-2">
                  <Text>
                    {driverCopy(
                      'Ask Fleet to review the recorded discrepancy. This saved measurement is preserved. Use Correct saved delivery measurements above for a typing mistake, or refresh after Fleet reviews a genuine discrepancy.',
                    )}
                  </Text>
                  <Button
                    title={driverCopy('REFRESH MEASUREMENT REVIEW')}
                    variant="outline"
                    disabled={isValidating}
                    onPress={loadData}
                  />
                </View>
              ) : null}
              {isCorrecting && (
                <Button
                  title={driverCopy('CANCEL CORRECTION')}
                  variant="outline"
                  onPress={loadData}
                  disabled={isValidating}
                />
              )}
              <Button
                title={
                  isCorrecting
                    ? driverCopy('SAVE DELIVERY CORRECTION')
                    : savedReview
                      ? driverCopy('AWAITING FLEET MEASUREMENT REVIEW')
                      : trip.awaitingBuyerConfirmation
                        ? trip.milestones.some(
                            (item) =>
                              item.type === 'delivery_verified' &&
                              item.syncStatus === 'confirmed',
                          )
                          ? driverCopy('VIEW BUYER CONFIRMATION STATUS →')
                          : driverCopy('CONTINUE TO RECEIVER OTP →')
                        : driverCopy('VALIDATE & PROCEED TO RECEIVER OTP →')
                }
                variant="primary"
                size="lg"
                loading={isValidating}
                disabled={
                  (!isCorrecting && !!savedReview) ||
                  isValidating ||
                  !isApproved ||
                  !isOwner
                }
                onPress={
                  isCorrecting ? handleSaveCorrection : handleValidateAndProceed
                }
              />
            </View>
          )}
        </Card>
      </ScrollView>
    </ScreenWrapper>
  );
}
