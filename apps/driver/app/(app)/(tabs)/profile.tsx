import { driverStatus, driverCopy, useAppLanguage } from '@/src/i18n/copy';
import { feedbackCopy } from '@vt/i18n';
import { Text } from '@/src/i18n/NativeText';

import { LanguageSelector } from '@/src/components/LanguageSelector';
import { RecipientLanguagePreference } from '@/src/components/RecipientLanguagePreference';
import React, { useEffect, useState } from 'react';
import { View, Alert, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { ScreenWrapper, Header, Card, Badge, Button } from '@/src/components';
import { useAuthStore } from '@/src/stores/useAuthStore';
import type { DriverDutyStatus, KYCStatus } from '@/src/models';

export default function ProfileTabScreen() {
  const feedbackText = feedbackCopy(useAppLanguage());

  const router = useRouter();
  const { driver, resolveSession, signOut, updateDutyStatus } = useAuthStore();
  const [dutyLoading, setDutyLoading] = useState(false);

  useEffect(() => {
    void resolveSession();
  }, [resolveSession]);

  const currentKYC: KYCStatus = driver?.kycStatus || 'pending';
  const isApproved = currentKYC === 'approved';
  const dutyStatus: DriverDutyStatus = driver?.dutyStatus || 'active';
  const isDutyActive = dutyStatus === 'active' || dutyStatus === 'on_trip';
  const vehicle = driver?.assignedVehicle;

  const handleToggleDuty = async () => {
    setDutyLoading(true);
    const nextStatus: DriverDutyStatus = isDutyActive ? 'off_duty' : 'active';
    try {
      await updateDutyStatus(nextStatus);
    } catch {
      Alert.alert(
        driverCopy('Status Error'),
        driverCopy('Failed to update shift duty status.'),
      );
    } finally {
      setDutyLoading(false);
    }
  };

  const handleSignOut = () => {
    Alert.alert(
      driverCopy('Sign Out Driver'),
      driverCopy('Are you sure you want to exit your active driver session?'),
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
  };

  const getKYCBadgeVariant = (status: KYCStatus) => {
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

  return (
    <ScreenWrapper
      hasTabBar
      header={
        <Header
          title={driverCopy('Driver Profile')}
          statusBadge={
            driver?.manualReviewReady
              ? driverCopy('MANUALLY REVIEWED')
              : driver?.kycDemo
                ? driverCopy('DEMO ACCESS')
                : isApproved
                  ? driverCopy('KYC APPROVED')
                  : driverCopy('KYC PENDING')
          }
        />
      }
      scrollable
    >
      <View className="flex-col gap-3.5">
        <LanguageSelector />
        <RecipientLanguagePreference identity={driver?.driverId ?? ''} />
        {/* 1. Driver Identity & Fleet Operator Card */}
        <View className="bg-primary p-5 rounded-2xl border border-primary-container flex-col gap-3">
          <View className="flex-row items-center justify-between border-b border-white/15 pb-3">
            <Badge
              label={driverCopy('COMMERCIAL OPERATOR')}
              variant="chassis"
              size="sm"
            />
            <TouchableOpacity
              onPress={handleToggleDuty}
              disabled={dutyLoading}
              className={`min-h-[36px] px-3 py-1 rounded-full border items-center justify-center ${
                isDutyActive
                  ? 'bg-status-confirmed-bg border-[#BBF7D0]'
                  : 'bg-surface-container border-outline-variant'
              }`}
            >
              <Text
                className={`text-[10px] font-mono-bold uppercase ${
                  isDutyActive
                    ? 'text-status-confirmed'
                    : 'text-on-surface-variant'
                }`}
              >
                {dutyLoading
                  ? driverCopy('UPDATING...')
                  : isDutyActive
                    ? driverCopy('● ON DUTY')
                    : driverCopy('○ OFF DUTY')}
              </Text>
            </TouchableOpacity>
          </View>

          <View>
            <Text className="text-2xl font-space-bold text-on-primary">
              {driverCopy('Driver · {value0}', {
                value0: driver?.fullName || driverCopy('Identity unavailable'),
              })}
            </Text>
            <Text className="text-xs font-mono text-secondary-fixed mt-0.5">
              {driverCopy('REGISTERED MOBILE: +91 {value0}', {
                value0: driver?.registeredPhone || 'N/A',
              })}
            </Text>
            {driver?.email ? (
              <Text className="text-xs font-work text-surface-variant">
                {driverCopy('EMAIL: {value0}', { value0: driver.email })}
              </Text>
            ) : null}
          </View>

          <View className="pt-2 border-t border-primary-container/60 flex-row items-center justify-between">
            <Text className="text-xs font-work text-surface-variant">
              {driverCopy('Fleet Operator:')}
            </Text>
            <Text className="text-xs font-space-bold text-on-primary">
              {driver?.fleetOwnerName || driverCopy('Unassigned')}
            </Text>
          </View>
        </View>

        {/* 2. Regulatory & KYC Compliance Card */}
        <Card
          subtitle={driverCopy('STATUTORY COMPLIANCE')}
          title={driverCopy('Verification & KYC Status')}
          headerRight={
            <Badge
              label={
                driver?.manualReviewReady
                  ? driverCopy('MANUALLY REVIEWED')
                  : driver?.kycDemo
                    ? driverCopy('DEMO')
                    : driverStatus(currentKYC.toUpperCase())
              }
              variant={getKYCBadgeVariant(currentKYC)}
              size="sm"
            />
          }
        >
          <Text className="text-xs font-work text-on-surface leading-relaxed mb-3">
            {driver?.manualReviewReady
              ? driverCopy(
                  'Your submitted documents passed independent manual review. This is not government or issuer verification. The server rechecks current driver and vehicle readiness before pickup and departure.',
                )
              : driver?.kycDemo
                ? driverCopy(
                    'Simulated dispatch access for testing. Identity and licence authenticity were not verified.',
                  )
                : isApproved
                  ? driverCopy(
                      'Your commercial driver license and identity credentials have been validated by fleet operations. All corridor freight trips are unlocked.',
                    )
                  : currentKYC === 'submitted'
                    ? driverCopy(
                        'Your identity documents are under review by the operations desk. Commercial corridor trips unlock upon approval.',
                      )
                    : currentKYC === 'rejected'
                      ? driverCopy(
                          'Your previous verification was rejected. Please review feedback and re-submit.',
                        )
                      : driverCopy(
                          'Driver identification is incomplete. Active commercial corridor trips remain locked until documents are verified.',
                        )}
          </Text>

          <Button
            variant={isApproved ? 'outline' : 'primary'}
            size="md"
            title={
              isApproved
                ? driverCopy('MANAGE KYC VERIFICATION →')
                : driverCopy('COMPLETE KYC VERIFICATION →')
            }
            onPress={() => router.push('/(app)/kyc')}
          />
        </Card>

        {/* 3. Assigned Commercial Vehicle Card */}
        {vehicle ? (
          <Card
            subtitle={driverCopy('TELEMATICS & ASSETS')}
            title={driverCopy('Assigned Commercial Truck')}
            headerRight={
              <Badge
                label={
                  vehicle.payloadCapacityKg
                    ? driverCopy('{value0} MT', {
                        value0: (vehicle.payloadCapacityKg / 1000).toFixed(1),
                      })
                    : driverCopy('COMMERCIAL')
                }
                variant="neutral"
                size="sm"
              />
            }
          >
            <View className="flex-col gap-2">
              <View className="flex-row items-center justify-between py-1 border-b border-outline-variant/30">
                <Text className="text-xs font-work text-outline">
                  {driverCopy('Vehicle Plate:')}
                </Text>
                <Text className="text-xs font-mono-bold text-primary">
                  {vehicle.plateNumber}
                </Text>
              </View>

              <View className="flex-row items-center justify-between py-1 border-b border-outline-variant/30">
                <Text className="text-xs font-work text-outline">
                  {driverCopy('Truck Model:')}
                </Text>
                <Text className="text-xs font-space-bold text-on-surface">
                  {vehicle.model}
                </Text>
              </View>

              <View className="flex-row items-center justify-between py-1 border-b border-outline-variant/30">
                <Text className="text-xs font-work text-outline">
                  {driverCopy('Payload Capacity:')}
                </Text>
                <Text className="text-xs font-mono text-on-surface">
                  {driverCopy('{value0} MT ( {value1} KG)', {
                    value0: (vehicle.payloadCapacityKg / 1000).toFixed(1),
                    value1: vehicle.payloadCapacityKg.toLocaleString(),
                  })}
                </Text>
              </View>

              <View className="flex-row items-center justify-between py-1 border-b border-outline-variant/30">
                <Text className="text-xs font-work text-outline">
                  {driverCopy('Body Type:')}
                </Text>
                <Text className="text-xs font-work text-on-surface">
                  {vehicle.bodyType}
                </Text>
              </View>

              <View className="flex-row items-center justify-between py-1">
                <Text className="text-xs font-work text-outline">
                  {driverCopy('Fleet Base Hub:')}
                </Text>
                <Text className="text-xs font-work text-on-surface">
                  {vehicle.fleetHub}
                </Text>
              </View>
            </View>
          </Card>
        ) : null}

        {/* 4. In-Cab Services & Settings */}
        <Card
          subtitle={driverCopy('ACCOUNT & SERVICES')}
          title={driverCopy('Driver Controls')}
        >
          <View className="flex-col gap-2">
            <Button
              variant="outline"
              title={feedbackText.title}
              onPress={() => router.push('/(app)/feedback')}
            />
            <Button
              variant="outline"
              size="md"
              title={driverCopy('FLEET SUPPORT & HELP HOTLINE →')}
              onPress={() => router.push('/(app)/help')}
            />

            <Button
              variant="outline"
              size="md"
              title={driverCopy('OFFLINE QUEUE & SYNC STATUS →')}
              onPress={() => router.push('/(app)/sync')}
            />

            <Button
              variant="destructive"
              size="md"
              title={driverCopy('SIGN OUT DRIVER SESSION')}
              onPress={handleSignOut}
              className="mt-2"
            />
          </View>
        </Card>
      </View>
    </ScreenWrapper>
  );
}
