import {
  driverLabel,
  driverLocale,
  driverError,
  driverCopy,
  useAppLanguage,
} from '@/src/i18n/copy';
import { Text } from '@/src/i18n/NativeText';

import { kycDocumentsComplete } from '@/src/models/reviewFeedback';
import { APP_CONFIG } from '@/src/constants/config';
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
import type { KYCStatus } from '@/src/models';

type KYCDocType = 'front' | 'back' | 'driving_license';

export default function KYCStatusScreen() {
  useAppLanguage();

  const router = useRouter();
  const { driver, kycCase, uploadKYCDocument, submitKYC, signOut } =
    useAuthStore();
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [statusError, setStatusError] = useState<string | null>(null);
  const refreshingRef = useRef(false);
  const screenLive = useRef(true);
  const [showReviewDetails, setShowReviewDetails] = useState(false);
  const refreshStatus = useCallback(async () => {
    if (refreshingRef.current) return null;
    refreshingRef.current = true;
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
  const [isUpdating, setIsUpdating] = useState(false);

  const frontUri = kycCase?.aadhaarFrontUri || null;
  const backUri = kycCase?.aadhaarBackUri || null;
  const dlUri = kycCase?.drivingLicenseUri || null;

  useEffect(() => {
    if (driver?.kycStatus === 'approved') {
      router.replace('/(app)/(tabs)');
    }
  }, [driver?.kycStatus, router]);

  const currentStatus: KYCStatus = driver?.kycStatus || 'pending';
  const isApproved = currentStatus === 'approved';
  const documentsComplete = kycDocumentsComplete(kycCase?.reviewDocuments);
  const needsReplacement = kycCase?.reviewDocuments?.some(
    (doc) =>
      doc.reviewState?.manualReview?.decision === 'REJECTED' ||
      doc.reviewState?.manualReview?.expired,
  );
  const overallLabel = isApproved
    ? 'Driver approved'
    : currentStatus === 'rejected'
      ? 'Driver rejected · action required'
      : needsReplacement
        ? 'Document changes required'
        : documentsComplete
          ? 'Documents complete · Awaiting Admin approval'
          : currentStatus === 'submitted' || kycCase?.isDemo
            ? 'Pending Admin Verification'
            : 'Upload required documents';
  const uploadSelectedImage = async (docType: KYCDocType, uri: string) => {
    setIsUpdating(true);
    try {
      const uploaded = await uploadKYCDocument(docType, uri);
      if (!uploaded) {
        if (useAuthStore.getState().error?.code === 'KYC_CLOSED') {
          const result = await refreshStatus();
          if (result?.status === 'authenticated_approved') {
            Alert.alert(
              driverCopy('Already reviewed'),
              driverCopy(
                'Your Driver documents are already approved. No new upload is needed.',
              ),
            );
          } else if (result && result.status !== 'error') {
            Alert.alert(
              driverCopy('Review status updated'),
              driverCopy(
                'Document submission is closed. Your current server review status is shown.',
              ),
            );
          }
          return;
        }
        Alert.alert(
          driverCopy('Upload Failed'),
          driverError(
            useAuthStore.getState().error?.message ||
              'Could not upload this document. Please retry.',
          ),
        );
        return;
      }
    } finally {
      setIsUpdating(false);
    }
  };

  // 1. Camera capture handler
  const handleCameraCapture = async (docType: KYCDocType) => {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          driverCopy('Camera Permission Required'),
          driverCopy(
            'Please allow camera access in your device settings to photograph verification documents.',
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
        await uploadSelectedImage(docType, result.assets[0].uri);
      }
    } catch {
      Alert.alert(
        driverCopy('Capture Error'),
        driverCopy('Could not access device camera.'),
      );
    }
  };

  // 2. Photo Library picker handler
  const handleGalleryPick = async (docType: KYCDocType) => {
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          driverCopy('Photo Library Permission Required'),
          driverCopy(
            'Please allow photo library access in your device settings to select document files.',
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
        await uploadSelectedImage(docType, result.assets[0].uri);
      }
    } catch {
      Alert.alert(
        driverCopy('Picker Error'),
        driverCopy('Could not open device photo library.'),
      );
    }
  };

  // Trigger upload options dialog
  const promptUploadOptions = (docType: KYCDocType) => {
    const label =
      docType === 'front'
        ? 'Aadhaar Card (Front)'
        : docType === 'back'
          ? 'Aadhaar Card (Back)'
          : 'Commercial Driving License';

    Alert.alert(
      driverCopy('Upload {value0}', { value0: label }),
      driverCopy('Choose how you want to upload this identity document:'),
      [
        {
          text: '📸 Take Photo with Camera',
          onPress: () => handleCameraCapture(docType),
        },
        {
          text: '🖼️ Choose from Gallery',
          onPress: () => handleGalleryPick(docType),
        },
        { text: 'Cancel', style: 'cancel' },
      ],
    );
  };

  // Submit documents transition
  const handleSubmitDocuments = async () => {
    const hasFront =
      !!kycCase?.aadhaarFrontCaptured && !!kycCase?.documentAssetIds?.front;
    const hasDL =
      !!kycCase?.drivingLicenseCaptured &&
      !!kycCase?.documentAssetIds?.drivingLicense;

    if (!hasFront || !hasDL) {
      Alert.alert(
        driverCopy('Required Documents Missing'),
        driverCopy(
          'Upload both Aadhaar Front and Commercial Driving License photos before submission.',
        ),
      );
      return;
    }

    setIsUpdating(true);
    try {
      const assetIds: string[] = [];
      if (kycCase?.documentAssetIds?.front)
        assetIds.push(kycCase.documentAssetIds.front);
      if (kycCase?.documentAssetIds?.back)
        assetIds.push(kycCase.documentAssetIds.back);
      if (kycCase?.documentAssetIds?.drivingLicense)
        assetIds.push(kycCase.documentAssetIds.drivingLicense);

      const success = await submitKYC('v1.0', assetIds);
      if (!success) {
        Alert.alert(
          driverCopy('Submission Failed'),
          driverError(
            useAuthStore.getState().error?.message ||
              'Could not submit documents. Please retry.',
          ),
        );
      }
    } catch {
      Alert.alert(
        driverCopy('Submission Failed'),
        driverCopy('Could not submit documents. Please retry.'),
      );
    } finally {
      setIsUpdating(false);
    }
  };

  const handleSignOut = () => {
    Alert.alert(
      driverCopy('Sign Out Driver'),
      driverCopy(
        'Sign out and return to the login screen to switch driver accounts?',
      ),
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: async () => {
            router.replace('/(auth)/sign-in');
            await signOut();
          },
        },
      ],
    );
  };

  const getBadgeVariant = (status: KYCStatus) => {
    switch (status) {
      case 'approved':
        return 'confirmed';
      case 'submitted':
        return 'assigned';
      case 'rejected':
        return 'blocked';
      case 'pending':
      default:
        return 'pending';
    }
  };

  // Document Upload / Preview Slot Component
  const renderDocumentSlot = (
    title: string,
    docType: KYCDocType,
    isCaptured: boolean,
    uri: string | null,
    isMandatory: boolean = true,
  ) => {
    const isInteractive =
      currentStatus === 'pending' ||
      currentStatus === 'rejected' ||
      (currentStatus === 'submitted' &&
        Boolean(
          kycCase?.reviewDocuments?.find(
            (doc) =>
              doc.documentType ===
                (docType === 'front'
                  ? 'AADHAAR_FRONT'
                  : docType === 'back'
                    ? 'AADHAAR_BACK'
                    : 'DRIVING_LICENSE') &&
              (doc.reviewState?.manualReview?.decision === 'REJECTED' ||
                doc.reviewState?.manualReview?.expired),
          ),
        ));

    return (
      <View className="bg-surface-lowest p-3 rounded border border-outline-variant flex-col gap-2 mb-2">
        <View className="flex-row items-center justify-between">
          <View className="flex-1 pr-2">
            <Text className="text-xs font-space-bold text-on-surface">
              {driverLabel(title)}
            </Text>
            <Text className="text-[10px] font-work text-outline mt-0.5">
              {isCaptured || uri
                ? isCaptured
                  ? driverCopy('Image uploaded and ready for Admin review')
                  : driverCopy('Image selected but not uploaded')
                : isMandatory
                  ? driverCopy('Required document image')
                  : driverCopy('Optional document image')}
            </Text>
          </View>
          <Badge
            label={
              isCaptured
                ? driverCopy('UPLOADED')
                : isMandatory
                  ? driverCopy('REQUIRED')
                  : driverCopy('OPTIONAL')
            }
            variant={
              isCaptured ? 'confirmed' : isMandatory ? 'blocked' : 'neutral'
            }
            size="sm"
          />
        </View>

        {uri ? (
          <View className="relative w-full h-32 bg-surface-container rounded border border-outline-variant overflow-hidden mt-1">
            <Image
              source={{ uri }}
              className="w-full h-full"
              resizeMode="cover"
            />
            {isInteractive ? (
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => promptUploadOptions(docType)}
                className="absolute bottom-2 right-2 bg-black/70 px-2.5 py-1 rounded"
              >
                <Text className="text-[10px] font-mono-bold text-white ">
                  {driverCopy('RETAKE ↺')}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}

        {isInteractive && !uri ? (
          <View className="flex-row gap-2 mt-1">
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => handleCameraCapture(docType)}
              className="flex-1 py-2 px-3 bg-surface-bright border border-outline rounded items-center justify-center flex-row gap-1.5"
            >
              <Text className="text-xs">📸</Text>
              <Text className="text-xs font-mono-bold text-primary">
                {driverCopy('Camera')}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => handleGalleryPick(docType)}
              className="flex-1 py-2 px-3 bg-surface-bright border border-outline rounded items-center justify-center flex-row gap-1.5"
            >
              <Text className="text-xs">🖼️</Text>
              <Text className="text-xs font-mono-bold text-primary">
                {driverCopy('Gallery')}
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </View>
    );
  };

  if (checkingStatus) {
    return (
      <ScreenWrapper>
        <LoadingIndicator
          label={driverCopy('Checking document review status')}
        />
      </ScreenWrapper>
    );
  }
  if (statusError && !driver) {
    return (
      <ScreenWrapper>
        <ErrorState
          title={driverCopy('Could not check review status')}
          message={driverError(statusError)}
          onRetry={() => {
            void refreshStatus();
          }}
        />
      </ScreenWrapper>
    );
  }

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
          onBack={() => {
            if (isApproved) {
              router.replace('/(app)/(tabs)');
            } else {
              handleSignOut();
            }
          }}
        />
      }
      scrollable
    >
      <View className="flex-col gap-3 pb-8">
        {/* 1. Document review notice */}
        <View className="bg-surface-container p-3 rounded border border-outline-variant flex-col gap-1">
          <View className="flex-row items-center gap-1.5">
            <Text className="text-xs font-mono-bold text-primary">
              {driverCopy('📋 DRIVER DOCUMENT REVIEW')}
            </Text>
          </View>
          <Text className="text-[11px] font-work text-on-surface-variant leading-relaxed">
            {driverCopy(
              'Documents are submitted privately for independent Admin review. Manual review does not verify identity or licence validity.',
            )}
          </Text>
        </View>

        {/* 2. Driver Case Overview Card */}
        <View className="bg-primary p-4 rounded-2xl border border-primary-container flex-col gap-2">
          <View className="flex-row items-center justify-between border-b border-white/15 pb-2.5">
            <View className="flex-1 mr-2">
              <Badge
                label={driverCopy('CASE: {value0}', {
                  value0: kycCase?.caseId
                    ? kycCase.caseId.length > 16
                      ? `${kycCase.caseId.slice(0, 16)}...`
                      : kycCase.caseId
                    : 'KYC-INITIAL',
                })}
                variant="neutral"
                size="sm"
              />
            </View>
            <View className="shrink-0">
              <Badge
                label={driverLabel(overallLabel)}
                variant={getBadgeVariant(currentStatus)}
                size="md"
              />
            </View>
          </View>

          <Text className="text-lg font-space-bold text-on-primary">
            {driver?.fullName || driverCopy('Driver')}
          </Text>

          <View className="flex-col gap-0.5">
            <Text className="text-xs font-mono text-secondary-fixed">
              {driverCopy('REGISTERED: {value0}', {
                value0:
                  driver?.registeredPhone || driverCopy('Primary Account'),
              })}
            </Text>
            <Text className="text-xs font-work text-on-primary-container">
              {driverCopy('Fleet: {value0} • Vehicle:  {value1}', {
                value0:
                  driver?.fleetOwnerName || driverCopy('Fleet Operations'),
                value1:
                  driver?.assignedVehicle?.plateNumber ||
                  driverCopy('Pending Assignment'),
              })}
            </Text>
          </View>
        </View>

        {statusError && (
          <View>
            <Text accessibilityRole="alert" className="text-status-blocked">
              {statusError}
            </Text>
            <Button
              title={driverCopy('Retry status')}
              onPress={() => void refreshStatus()}
            />
          </View>
        )}
        <View className="rounded border border-outline-variant p-3 gap-2">
          <Text className="font-space-bold text-on-surface">
            {documentsComplete
              ? driverCopy(
                  'Required documents reviewed. An Admin must record final approval.',
                )
              : driverCopy(
                  'Review or replace any document marked below. Uploading alone does not approve your Driver profile.',
                )}
          </Text>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={driverCopy('Document review details')}
            accessibilityState={{ expanded: showReviewDetails }}
            onPress={() => setShowReviewDetails((value) => !value)}
          >
            <Text className="text-primary">
              {showReviewDetails
                ? driverCopy('Hide document details')
                : driverCopy('Show document details')}
            </Text>
          </TouchableOpacity>
          {showReviewDetails &&
            (kycCase?.reviewDocuments?.length ? (
              kycCase.reviewDocuments.map((doc) => (
                <View key={doc.id} className="gap-1">
                  <Text className="font-mono-bold text-on-surface">
                    {doc.documentType === 'AADHAAR_FRONT'
                      ? driverCopy('Aadhaar front')
                      : doc.documentType === 'AADHAAR_BACK'
                        ? driverCopy('Aadhaar back (optional)')
                        : driverCopy('Driving licence')}{' '}
                    ·{' '}
                    {doc.reviewState?.manualReview?.expired
                      ? driverCopy('Expired')
                      : doc.reviewState?.manualReview?.decision ===
                          'MANUALLY_REVIEWED'
                        ? driverCopy('Reviewed')
                        : doc.reviewState?.manualReview?.decision === 'REJECTED'
                          ? driverCopy('Rejected · upload replacement')
                          : doc.reviewState?.manualReview?.decision ===
                              'SUSPECTED_FORGERY'
                            ? driverCopy(
                                'Independent Admin resolution required',
                              )
                            : driverCopy('Needs review')}
                  </Text>
                  {doc.reviewState?.manualReview && (
                    <Text className="text-on-surface-variant">
                      {doc.reviewState.manualReview.reason}
                    </Text>
                  )}
                </View>
              ))
            ) : (
              <Text className="text-on-surface-variant">
                {driverCopy(
                  'Current document decisions unavailable. Refresh to check.',
                )}
              </Text>
            ))}
        </View>
        {/* 3. Conditional State Content */}
        {currentStatus === 'pending' && (
          <Card
            level={2}
            subtitle={driverCopy('ACTION REQUIRED')}
            title={driverCopy('Upload Verification Documents')}
          >
            <Text className="text-xs font-work text-on-surface-variant mb-2">
              {driverCopy(
                'Upload readable Aadhaar and driving licence images that you are authorized to submit.',
              )}
            </Text>

            {renderDocumentSlot(
              '1. Aadhaar Card (Front Photo)',
              'front',
              !!kycCase?.aadhaarFrontCaptured,
              frontUri,
              true,
            )}
            {renderDocumentSlot(
              '2. Aadhaar Card (Back Photo)',
              'back',
              !!kycCase?.aadhaarBackCaptured,
              backUri,
              false,
            )}
            {renderDocumentSlot(
              '3. Commercial Driving License',
              'driving_license',
              !!kycCase?.drivingLicenseCaptured,
              dlUri,
              true,
            )}

            <Button
              variant="primary"
              size="lg"
              title={driverCopy('SUBMIT VERIFICATION DOCUMENTS →')}
              loading={isUpdating}
              loadingText={driverCopy('Submitting...')}
              onPress={() => handleSubmitDocuments()}
              className="mt-2"
            />
          </Card>
        )}

        {currentStatus === 'submitted' && (
          <Card
            level={2}
            subtitle={driverCopy('IN REVIEW')}
            title={driverCopy('Under Operations Review')}
          >
            <Text className="text-xs font-work text-on-surface mb-3 leading-relaxed">
              {driverCopy(
                'All required identification records were submitted on',
              )}{' '}
              <Text className="font-mono-bold">
                {kycCase?.submittedAt
                  ? new Date(kycCase.submittedAt).toLocaleTimeString(
                      driverLocale(),
                      {
                        hour: '2-digit',
                        minute: '2-digit',
                      },
                    )
                  : driverCopy('an earlier date')}
              </Text>
              {driverCopy(
                'An Admin must explicitly approve the Driver after document review.',
              )}
            </Text>

            <Button
              title={driverCopy('REFRESH REVIEW STATUS')}
              variant="outline"
              disabled={isUpdating}
              onPress={async () => {
                setIsUpdating(true);
                try {
                  const result = await refreshStatus();
                  if (result?.status === 'error')
                    Alert.alert(
                      driverCopy('Review status unavailable'),
                      driverError(
                        result.error?.message || 'Reconnect and retry.',
                      ),
                    );
                } catch (error) {
                  Alert.alert(
                    driverCopy('Review status unavailable'),
                    error instanceof Error
                      ? error.message
                      : 'Reconnect and retry.',
                  );
                } finally {
                  setIsUpdating(false);
                }
              }}
            />
            {/* Submitted Proof Previews */}
            {renderDocumentSlot(
              'Aadhaar (Front)',
              'front',
              !!kycCase?.aadhaarFrontCaptured,
              frontUri,
              true,
            )}
            {renderDocumentSlot(
              'Aadhaar (Back)',
              'back',
              !!kycCase?.aadhaarBackCaptured,
              backUri,
              false,
            )}
            {renderDocumentSlot(
              'Driving licence',
              'driving_license',
              !!kycCase?.drivingLicenseCaptured,
              dlUri,
              true,
            )}

            <View className="bg-surface-container p-2.5 rounded border border-outline-variant mt-2 mb-1">
              <Text className="text-xs font-space-bold text-on-surface">
                {driverCopy('Next step')}
              </Text>
              <Text className="text-xs font-work text-on-surface-variant mt-0.5">
                {driverCopy(
                  'An independent {value0} Admin must approve your Driver profile after document review. Manual review does not establish issuer authenticity.',
                  { value0: APP_CONFIG.BRAND_NAME },
                )}
              </Text>
            </View>
          </Card>
        )}

        {currentStatus === 'approved' && (
          <Card
            level={2}
            subtitle={driverCopy('INDEPENDENT ADMIN REVIEW')}
            title={driverCopy('Driver Profile Approved')}
          >
            <View className="bg-status-confirmed-bg p-3 rounded border border-status-confirmed mb-3 flex-col gap-1">
              <View className="flex-row items-center gap-1.5">
                <Text className="text-sm font-space-bold text-status-confirmed">
                  {driverCopy('INDEPENDENT ADMIN REVIEW COMPLETE')}
                </Text>
              </View>
              <Text className="text-xs font-work text-on-surface leading-relaxed">
                {driverCopy(
                  'Your Driver profile was approved after independent Admin document review. This does not establish government or issuer authenticity. The server rechecks document readiness before pickup and departure.',
                )}
              </Text>
            </View>

            {/* Approved Document Records */}
            {renderDocumentSlot(
              'Aadhaar (Front)',
              'front',
              !!kycCase?.aadhaarFrontCaptured,
              frontUri,
              true,
            )}
            {renderDocumentSlot(
              'Aadhaar (Back)',
              'back',
              !!kycCase?.aadhaarBackCaptured,
              backUri,
              false,
            )}
            {renderDocumentSlot(
              'Driving licence',
              'driving_license',
              !!kycCase?.drivingLicenseCaptured,
              dlUri,
              true,
            )}

            <Button
              variant="primary"
              size="lg"
              title={driverCopy('PROCEED TO DISPATCH DASHBOARD →')}
              onPress={() => router.replace('/(app)/(tabs)')}
              className="mt-2"
            />
          </Card>
        )}

        {currentStatus === 'rejected' && (
          <Card
            level={2}
            subtitle={driverCopy('VERIFICATION FAILED')}
            title={driverCopy('Operations Desk Rejection')}
          >
            <View className="bg-status-blocked-bg p-3 rounded border border-status-blocked mb-3 flex-col gap-1">
              <Text className="text-xs font-space-bold text-status-blocked">
                {driverCopy('REASON: {value0}', {
                  value0: kycCase?.reasonCode || 'DOC_IMAGE_BLURRY',
                })}
              </Text>
              <Text className="text-xs font-work text-on-surface leading-relaxed">
                {kycCase?.rejectionMessage ||
                  driverCopy(
                    'The document image was blurred or unreadable during operations review.',
                  )}
              </Text>
            </View>

            <Text className="text-xs font-work text-on-surface-variant mb-2">
              {driverCopy(
                'Please re-capture high-contrast document images under clear lighting and submit again.',
              )}
            </Text>

            {renderDocumentSlot(
              '1. Aadhaar Card (Front Photo)',
              'front',
              !!kycCase?.aadhaarFrontCaptured,
              frontUri,
              true,
            )}
            {renderDocumentSlot(
              '2. Aadhaar Card (Back Photo)',
              'back',
              !!kycCase?.aadhaarBackCaptured,
              backUri,
              false,
            )}
            {renderDocumentSlot(
              '3. Commercial Driving License',
              'driving_license',
              !!kycCase?.drivingLicenseCaptured,
              dlUri,
              true,
            )}

            <Button
              variant="primary"
              size="lg"
              title={driverCopy('RE-SUBMIT VERIFICATION DOCUMENTS ↺')}
              loading={isUpdating}
              loadingText={driverCopy('Submitting...')}
              onPress={() => handleSubmitDocuments()}
              className="mt-2"
            />
          </Card>
        )}

        {/* Navigation & Sign Out */}
        <View className="flex-col gap-2.5 mt-2">
          {isApproved && (
            <Button
              variant="outline"
              size="md"
              title={driverCopy('RETURN TO IN-CAB DASHBOARD')}
              onPress={() => router.replace('/(app)/(tabs)')}
            />
          )}
          <Button
            variant="destructive"
            size="md"
            title={driverCopy('SIGN OUT / SWITCH DRIVER ↺')}
            onPress={handleSignOut}
          />
        </View>
      </View>
    </ScreenWrapper>
  );
}
