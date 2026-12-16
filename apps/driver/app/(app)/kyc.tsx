import {
  driverLabel,
  driverError,
  driverCopy,
  useAppLanguage,
} from '@/src/i18n/copy';
import { Text } from '@/src/i18n/NativeText';
import { kycDocumentsComplete } from '@/src/models/reviewFeedback';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, Alert, TouchableOpacity, Image, AppState } from 'react-native';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import {
  ScreenWrapper,
  Header,
  Card,
  Badge,
  Button,
  LoadingIndicator,
  ErrorState,
} from '@/src/components';
import { useAuthStore } from '@/src/stores/useAuthStore';
import { LanguageSelector } from '@/src/components/LanguageSelector';

type KYCDocType = 'front' | 'back' | 'driving_license';
const documentTypes = {
  front: 'AADHAAR_FRONT',
  back: 'AADHAAR_BACK',
  driving_license: 'DRIVING_LICENSE',
} as const;
const assetKeys = {
  front: 'front',
  back: 'back',
  driving_license: 'drivingLicense',
} as const;

export default function KYCStatusScreen() {
  const driverId = useAuthStore((state) => state.driver?.driverId);
  return <DriverDocumentWorkspace key={driverId || 'signed-out'} />;
}
function DriverDocumentWorkspace() {
  useAppLanguage();
  const router = useRouter();
  const { driver, kycCase, uploadKYCDocument, submitKYC, signOut } =
    useAuthStore();
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const refreshingRef = useRef(false),
    screenLive = useRef(true),
    actionBusy = useRef(false);
  const [showReviewDetails, setShowReviewDetails] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [activeDocument, setActiveDocument] = useState<KYCDocType | null>(null);
  const [pendingUpload, setPendingUpload] = useState<{
    docType: KYCDocType;
    uri: string;
  } | null>(null);
  const [uploadError, setUploadError] = useState<{
    docType: KYCDocType;
    message: string;
  } | null>(null);
  const [submissionError, setSubmissionError] = useState('');
  const [submissionUncertain, setSubmissionUncertain] = useState(false);
  const [uploadUncertain, setUploadUncertain] = useState(false);
  const [notice, setNotice] = useState('');
  const refreshStatus = useCallback(async () => {
    if (refreshingRef.current) return null;
    refreshingRef.current = true;
    if (screenLive.current) setRefreshing(true);
    try {
      const result = await useAuthStore
        .getState()
        .resolveSession({ background: true });
      if (screenLive.current) {
        setStatusError(
          result.status === 'error'
            ? result.error?.message || 'Could not check review status.'
            : null,
        );
        setCheckingStatus(false);
        if (result.status !== 'error') {
          setUploadUncertain(false);
          setSubmissionUncertain(false);
        }
      }
      return result;
    } catch {
      if (screenLive.current) {
        setStatusError('Could not check review status. Reconnect and retry.');
        setCheckingStatus(false);
      }
      return null;
    } finally {
      refreshingRef.current = false;
      if (screenLive.current) setRefreshing(false);
    }
  }, []);
  useEffect(() => {
    screenLive.current = true;
    void Promise.resolve().then(() => {
      if (screenLive.current) return refreshStatus();
    });
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refreshStatus();
    });
    return () => {
      screenLive.current = false;
      subscription.remove();
    };
  }, [refreshStatus]);
  useEffect(() => {
    if (driver?.kycStatus === 'approved') router.replace('/(app)/(tabs)');
  }, [driver?.kycStatus, router]);

  const currentStatus = driver?.kycStatus || 'unknown';
  const caseMatches = Boolean(driver && kycCase?.driverId === driver.driverId);
  const documents = caseMatches ? kycCase?.reviewDocuments : undefined;
  const documentsComplete = kycDocumentsComplete(documents);
  const reviewFor = (type: KYCDocType) =>
    documents?.find(
      (doc) =>
        doc.documentType === documentTypes[type] &&
        doc.reviewState?.isLatestSubmission !== false,
    )?.reviewState?.manualReview;
  const isCurrentDriver = () => {
    const state = useAuthStore.getState();
    return (
      screenLive.current &&
      Boolean(driver?.driverId) &&
      state.driver?.driverId === driver?.driverId &&
      state.kycCase?.driverId === driver?.driverId &&
      state.kycCase?.caseId === kycCase?.caseId
    );
  };
  const mayReplace = (type: KYCDocType) => {
    const review = reviewFor(type);
    return (
      caseMatches &&
      !statusError &&
      (currentStatus === 'pending' ||
        currentStatus === 'rejected' ||
        (currentStatus === 'submitted' &&
          (review?.decision === 'REJECTED' || review?.expired === true)))
    );
  };
  const captured = (type: KYCDocType) =>
    caseMatches &&
    Boolean(kycCase?.documentAssetIds?.[assetKeys[type]]) &&
    Boolean(
      type === 'front'
        ? kycCase?.aadhaarFrontCaptured
        : type === 'back'
          ? kycCase?.aadhaarBackCaptured
          : kycCase?.drivingLicenseCaptured,
    );
  const requiredCount =
    Number(captured('front')) + Number(captured('driving_license'));
  const busy = isUpdating || refreshing;
  const needsReplacement = documents?.some(
    (doc) =>
      doc.reviewState?.manualReview?.decision === 'REJECTED' ||
      doc.reviewState?.manualReview?.expired,
  );
  const requiredNeedsReplacement = ['front', 'driving_license'].some((type) => {
    const review = reviewFor(type as KYCDocType);
    return review?.decision === 'REJECTED' || review?.expired === true;
  });
  const overallLabel =
    currentStatus === 'approved'
      ? 'Driver approved'
      : currentStatus === 'rejected'
        ? 'Driver rejected · action required'
        : currentStatus === 'unknown' || !caseMatches
          ? 'Review status is unknown. Refresh before changing documents.'
          : needsReplacement
            ? 'Document changes required'
            : documentsComplete
              ? 'Documents complete · Awaiting Admin approval'
              : currentStatus === 'submitted'
                ? 'Pending Admin Verification'
                : 'Upload required documents';

  async function uploadImage(type: KYCDocType, uri: string) {
    if (!isCurrentDriver()) return;
    setPendingUpload({ docType: type, uri });
    const uploaded = await uploadKYCDocument(type, uri);
    if (!isCurrentDriver()) return;
    if (!uploaded) {
      if (useAuthStore.getState().error?.code === 'KYC_CLOSED') {
        await refreshStatus();
        if (
          isCurrentDriver() &&
          useAuthStore.getState().driver?.kycStatus !== 'approved'
        ) {
          setUploadUncertain(true);
          setUploadError({
            docType: type,
            message:
              'The upload outcome is unconfirmed. Refresh document status before retrying.',
          });
        }
        return;
      }
      setUploadUncertain(true);
      setUploadError({
        docType: type,
        message:
          useAuthStore.getState().error?.message ||
          'Could not upload this document. Please retry.',
      });
      return;
    }
    setPendingUpload(null);
    setNotice('Upload saved. Refresh to check the latest review status.');
  }
  async function chooseImage(
    type: KYCDocType,
    source: 'camera' | 'gallery' | 'retry',
  ) {
    if (
      actionBusy.current ||
      busy ||
      uploadUncertain ||
      !mayReplace(type) ||
      !isCurrentDriver()
    )
      return;
    actionBusy.current = true;
    setIsUpdating(true);
    setActiveDocument(type);
    setUploadError(null);
    setNotice('');
    let uploadStarted = false;
    try {
      if (source === 'retry') {
        if (pendingUpload?.docType === type) {
          uploadStarted = true;
          await uploadImage(type, pendingUpload.uri);
        }
        return;
      }
      const permission =
        source === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!isCurrentDriver()) return;
      if (!permission.granted) {
        const message =
          source === 'camera'
            ? 'Please allow camera access in your device settings to photograph verification documents.'
            : 'Please allow photo library access in your device settings to select document files.';
        setUploadError({ docType: type, message });
        return;
      }
      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync({
              mediaTypes: ['images'],
              allowsEditing: true,
              quality: 0.8,
            })
          : await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ['images'],
              allowsEditing: true,
              quality: 0.8,
            });
      if (!isCurrentDriver()) return;
      if (!result.canceled && result.assets?.[0]?.uri) {
        uploadStarted = true;
        await uploadImage(type, result.assets[0].uri);
      }
    } catch {
      if (uploadStarted && isCurrentDriver()) setUploadUncertain(true);
      if (isCurrentDriver())
        setUploadError({
          docType: type,
          message: 'Could not upload this document. Please retry.',
        });
    } finally {
      actionBusy.current = false;
      if (screenLive.current) {
        setIsUpdating(false);
        setActiveDocument(null);
      }
    }
  }
  async function handleSubmitDocuments() {
    if (
      actionBusy.current ||
      busy ||
      statusError ||
      submissionUncertain ||
      !isCurrentDriver() ||
      !['pending', 'rejected'].includes(currentStatus)
    )
      return;
    if (requiredCount !== 2 || pendingUpload || requiredNeedsReplacement) {
      setSubmissionError(
        'Upload both Aadhaar Front and Commercial Driving License photos before submission.',
      );
      return;
    }
    actionBusy.current = true;
    setIsUpdating(true);
    setSubmissionError('');
    setNotice('');
    try {
      const assetIds = [
        kycCase?.documentAssetIds?.front,
        kycCase?.documentAssetIds?.back,
        kycCase?.documentAssetIds?.drivingLicense,
      ].filter((id): id is string => Boolean(id));
      const success = await submitKYC('v1.0', assetIds);
      if (!isCurrentDriver()) return;
      if (!success) {
        setSubmissionUncertain(true);
        setSubmissionError(
          useAuthStore.getState().error?.message ||
            'Could not submit documents. Please retry.',
        );
      }
    } catch {
      if (isCurrentDriver()) {
        setSubmissionUncertain(true);
        setSubmissionError('Could not submit documents. Please retry.');
      }
    } finally {
      actionBusy.current = false;
      if (screenLive.current) setIsUpdating(false);
    }
  }
  function handleSignOut() {
    if (actionBusy.current) return;
    Alert.alert(
      driverCopy('Sign Out Driver'),
      driverCopy(
        'Sign out and return to the login screen to switch driver accounts?',
      ),
      [
        { text: driverCopy('Cancel'), style: 'cancel' },
        {
          text: driverCopy('Sign Out'),
          style: 'destructive',
          onPress: async () => {
            router.replace('/(auth)/sign-in');
            await signOut();
          },
        },
      ],
    );
  }
  function documentSlot(type: KYCDocType, title: string, optional = false) {
    const uploaded = captured(type),
      review = reviewFor(type),
      pending = pendingUpload?.docType === type ? pendingUpload : null;
    const uri =
      pending?.uri ||
      (caseMatches
        ? type === 'front'
          ? kycCase?.aadhaarFrontUri
          : type === 'back'
            ? kycCase?.aadhaarBackUri
            : kycCase?.drivingLicenseUri
        : null);
    const decision = review?.expired
      ? 'Expired'
      : review?.decision === 'MANUALLY_REVIEWED'
        ? 'Reviewed'
        : review?.decision === 'REJECTED'
          ? 'Rejected · upload replacement'
          : review?.decision === 'SUSPECTED_FORGERY'
            ? 'Independent Admin resolution required'
            : 'Needs review';
    const error = uploadError?.docType === type ? uploadError.message : '';
    return (
      <View
        key={type}
        className="rounded-xl border border-outline-variant bg-surface-lowest p-4 gap-3"
      >
        <Text className="text-base font-work-bold text-on-surface">
          {driverLabel(title)}
        </Text>
        <View className="self-start">
          <Badge
            size="sm"
            label={driverCopy(
              uploaded ? 'UPLOADED' : optional ? 'OPTIONAL' : 'REQUIRED',
            )}
            variant={uploaded ? 'neutral' : optional ? 'neutral' : 'pending'}
          />
        </View>
        <Text className="text-sm font-work text-on-surface-variant">
          {pending
            ? driverCopy('Selected image is not saved yet')
            : uploaded
              ? driverCopy('Image uploaded and ready for Admin review')
              : driverCopy(
                  optional
                    ? 'Optional document image'
                    : 'Required document image',
                )}
        </Text>
        {review && (
          <View className="rounded-lg border border-outline-variant bg-surface-low p-3 gap-1">
            <Text className="font-work-bold text-on-surface">
              {driverLabel(decision)}
            </Text>
            <Text className="text-sm font-work text-on-surface-variant">
              {review.reason ||
                driverCopy(
                  'Document review reason unavailable. Refresh or contact Fleet.',
                )}
            </Text>
          </View>
        )}
        {uri ? (
          <Image
            source={{ uri }}
            accessibilityLabel={driverCopy('Document preview: {value0}', {
              value0: driverLabel(title),
            })}
            resizeMode="contain"
            className="w-full h-40 rounded-lg bg-surface-container"
          />
        ) : uploaded ? (
          <Text className="text-xs font-work text-on-surface-variant">
            {driverCopy(
              'No preview on this device. The uploaded server record is retained.',
            )}
          </Text>
        ) : null}
        {activeDocument === type && (
          <Text
            accessibilityLiveRegion="polite"
            className="text-sm font-work text-primary"
          >
            {driverCopy('Upload in progress…')}
          </Text>
        )}
        {error ? (
          <Text
            accessibilityRole="alert"
            className="text-sm font-work text-error"
          >
            {driverError(error)}
          </Text>
        ) : null}
        {mayReplace(type) && (
          <View className="gap-2">
            {pending && error && (
              <Button
                title={driverCopy('Retry upload')}
                disabled={busy || uploadUncertain}
                onPress={() => void chooseImage(type, 'retry')}
              />
            )}
            <View className="flex-row gap-2">
              <View className="flex-1">
                <Button
                  title={driverCopy('Camera')}
                  accessibilityLabel={`${driverCopy('Camera')} · ${driverLabel(title)}`}
                  disabled={busy || uploadUncertain}
                  variant="outline"
                  onPress={() => void chooseImage(type, 'camera')}
                />
              </View>
              <View className="flex-1">
                <Button
                  title={driverCopy('Gallery')}
                  accessibilityLabel={`${driverCopy('Gallery')} · ${driverLabel(title)}`}
                  disabled={busy || uploadUncertain}
                  variant="outline"
                  onPress={() => void chooseImage(type, 'gallery')}
                />
              </View>
            </View>
          </View>
        )}
      </View>
    );
  }
  if (checkingStatus)
    return (
      <ScreenWrapper>
        <LoadingIndicator
          label={driverCopy('Checking document review status')}
        />
      </ScreenWrapper>
    );
  if (statusError && !driver)
    return (
      <ScreenWrapper>
        <ErrorState
          title={driverCopy('Could not check review status')}
          message={driverError(statusError)}
          onRetry={() => void refreshStatus()}
        />
      </ScreenWrapper>
    );
  if (!driver)
    return (
      <ScreenWrapper>
        <LoadingIndicator label={driverCopy('Restoring Driver profile')} />
      </ScreenWrapper>
    );
  return (
    <ScreenWrapper
      header={
        <Header
          title={driverCopy('Driver Document Review')}
          onBack={handleSignOut}
        />
      }
      scrollable
      contentContainerStyle={{
        width: '100%',
        maxWidth: 640,
        alignSelf: 'center',
      }}
    >
      <View className="gap-4 pb-8">
        <Card variant="primary" title={driver.fullName || driverCopy('Driver')}>
          <Text className="text-sm font-work text-on-surface-variant">
            {driverCopy('Fleet: {value0}', {
              value0: driver.fleetOwnerName || driverCopy('Fleet Operations'),
            })}
          </Text>
          <Text className="font-work-bold text-primary">
            {driverLabel(overallLabel)}
          </Text>
          <Text className="text-sm font-work text-on-surface-variant">
            {currentStatus === 'submitted'
              ? driverCopy(
                  'An Admin must explicitly approve the Driver after document review.',
                )
              : documentsComplete
                ? driverCopy(
                    'Required documents reviewed. An Admin must record final approval.',
                  )
                : driverCopy(
                    'Review or replace any document marked below. Uploading alone does not approve your Driver profile.',
                  )}
          </Text>
        </Card>
        {(statusError || !caseMatches || currentStatus === 'unknown') && (
          <Text
            accessibilityRole="alert"
            className="text-sm font-work text-error"
          >
            {statusError
              ? driverError(statusError)
              : driverCopy(
                  'Review status is unknown. Refresh before changing documents.',
                )}
          </Text>
        )}
        <Button
          title={driverCopy('Refresh document status')}
          variant="outline"
          disabled={busy}
          loading={refreshing}
          onPress={() => void refreshStatus()}
        />
        {currentStatus === 'rejected' && (
          <Card
            variant="error"
            title={driverCopy('Driver rejected · action required')}
          >
            <Text className="text-sm font-work text-on-surface">
              {(caseMatches &&
                (kycCase?.rejectionMessage ||
                  kycCase?.finalDecision?.reason)) ||
                driverCopy(
                  'Document review reason unavailable. Refresh or contact Fleet.',
                )}
            </Text>
          </Card>
        )}
        {uploadUncertain && (
          <Text
            accessibilityRole="alert"
            className="text-sm font-work text-error"
          >
            {driverCopy(
              'The upload outcome is unconfirmed. Refresh document status before retrying.',
            )}
          </Text>
        )}
        {notice ? (
          <Text
            accessibilityLiveRegion="polite"
            className="text-sm font-work text-primary"
          >
            {driverLabel(notice)}
          </Text>
        ) : null}
        <Card title={driverCopy('Review & upload documents')}>
          <Text className="font-work-bold text-on-surface">
            {driverCopy('Required uploads: {value0} of {value1}', {
              value0: requiredCount,
              value1: 2,
            })}
          </Text>
          {['pending', 'rejected'].includes(currentStatus) && (
            <Text className="text-sm font-work text-on-surface-variant">
              {requiredNeedsReplacement
                ? driverCopy('Document changes required')
                : requiredCount === 2 && !pendingUpload
                  ? driverCopy(
                      'Required photos are uploaded. Submit them for review.',
                    )
                  : driverCopy(
                      'Upload the two required photos, then submit for review.',
                    )}
            </Text>
          )}
          {documentSlot('front', 'Aadhaar front')}
          {documentSlot('driving_license', 'Driving licence')}
          {documentSlot('back', 'Aadhaar back (optional)', true)}
          {submissionUncertain && (
            <Text
              accessibilityRole="alert"
              className="text-sm font-work text-error"
            >
              {driverCopy(
                'The submission outcome is unconfirmed. Refresh document status before retrying.',
              )}
            </Text>
          )}
          {submissionError ? (
            <Text
              accessibilityRole="alert"
              className="text-sm font-work text-error"
            >
              {driverError(submissionError)}
            </Text>
          ) : null}
          {['pending', 'rejected'].includes(currentStatus) && (
            <Button
              title={
                currentStatus === 'rejected'
                  ? driverCopy('Resubmit documents')
                  : driverCopy('Submit documents')
              }
              loading={isUpdating && !activeDocument}
              loadingText={driverCopy('Submitting...')}
              disabled={
                busy ||
                !caseMatches ||
                Boolean(statusError) ||
                submissionUncertain ||
                requiredNeedsReplacement ||
                requiredCount !== 2 ||
                Boolean(pendingUpload)
              }
              onPress={() => void handleSubmitDocuments()}
            />
          )}
        </Card>
        <View className="rounded-xl border border-outline-variant bg-surface-lowest p-4 gap-3">
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityState={{ expanded: showReviewDetails }}
            className="min-h-[48px] justify-center"
            onPress={() => setShowReviewDetails((v) => !v)}
          >
            <Text className="font-work-bold text-primary">
              {driverCopy('Review details & references')}
            </Text>
          </TouchableOpacity>
          {showReviewDetails && (
            <View className="gap-2">
              <Text className="text-sm font-work text-on-surface-variant">
                {caseMatches
                  ? kycCase?.caseId
                  : driverCopy(
                      'Current document decisions unavailable. Refresh to check.',
                    )}
              </Text>
              <Text className="text-sm font-work text-on-surface-variant">
                {driverCopy(
                  'Documents are submitted privately for independent Admin review. Manual review does not verify identity or licence validity.',
                )}
              </Text>
            </View>
          )}
        </View>
        <LanguageSelector />
        <Button
          title={driverCopy('SIGN OUT / SWITCH DRIVER ↺')}
          variant="outline"
          disabled={busy}
          onPress={handleSignOut}
        />
      </View>
    </ScreenWrapper>
  );
}
