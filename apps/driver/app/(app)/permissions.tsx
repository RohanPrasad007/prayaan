import {
  driverLabel,
  driverError,
  driverCopy,
  useAppLanguage,
} from '@/src/i18n/copy';
import { Text } from '@/src/i18n/NativeText';

import React, { useState, useCallback } from 'react';
import { useInitialLoad } from '@/src/hooks/useInitialLoad';
import { View, TouchableOpacity, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { APP_CONFIG } from '@/src/constants/config';
import {
  Navigation,
  Camera,
  Image as ImageIcon,
  Bell,
  AlertTriangle,
  ExternalLink,
} from 'lucide-react-native';
import { ScreenWrapper, Header, Card, Badge, Button } from '@/src/components';
import {
  PermissionService,
  type AppPermissionType,
  type PermissionState,
} from '@/src/services/permissionService';

const PERMISSION_KEYS: AppPermissionType[] = [
  'location',
  'camera',
  'media_library',
  'notifications',
];

export default function PermissionsScreen() {
  useAppLanguage();

  const router = useRouter();

  const [statuses, setStatuses] = useState<
    Record<AppPermissionType, PermissionState>
  >({
    location: 'undetermined',
    camera: 'undetermined',
    media_library: 'undetermined',
    notifications: 'undetermined',
  });
  const [isRequesting, setIsRequesting] = useState<string | null>(null);

  const loadStatuses = useCallback(async () => {
    try {
      const current = await PermissionService.getAllStatuses();
      setStatuses(current);
    } catch {
      // Graceful fallback
    }
  }, []);

  useInitialLoad(loadStatuses);

  const handleRequest = async (type: AppPermissionType) => {
    setIsRequesting(type);
    try {
      const res = await PermissionService.requestPermission(type);
      if (res.success) {
        setStatuses((prev) => ({ ...prev, [type]: res.data }));
        if (res.data === 'granted') {
          Alert.alert(
            driverCopy('Permission Granted'),
            driverCopy('Access for {value0} has been enabled.', {
              value0: type.replace('_', ' '),
            }),
          );
        } else if (res.data === 'denied') {
          Alert.alert(
            driverCopy('Permission Denied'),
            driverCopy(
              'Permission was declined. You can continue using manual operational workflows, or enable access anytime in System Settings.',
            ),
          );
        }
      } else {
        Alert.alert(driverCopy('Notice'), driverError(res.error));
      }
    } catch (err: any) {
      Alert.alert(
        driverCopy('Error'),
        driverError(err?.message || 'Could not request permission.'),
      );
    } finally {
      setIsRequesting(null);
    }
  };

  const handleOpenSettings = async () => {
    const res = await PermissionService.openAppSettings();
    if (!res.success) {
      Alert.alert(
        driverCopy('Settings Unsupported'),
        driverCopy(
          'Please open your device System Settings manually to grant hardware permissions for {value0}.',
          { value0: APP_CONFIG.APP_NAME },
        ),
      );
    }
  };

  const getStatusBadge = (state: PermissionState) => {
    switch (state) {
      case 'granted':
        return { label: driverCopy('GRANTED'), variant: 'confirmed' as const };
      case 'denied':
        return { label: driverCopy('DENIED'), variant: 'blocked' as const };
      case 'unavailable':
        return {
          label: driverCopy('UNAVAILABLE'),
          variant: 'neutral' as const,
        };
      case 'undetermined':
      default:
        return { label: driverCopy('PENDING'), variant: 'pending' as const };
    }
  };

  const renderIcon = (type: AppPermissionType, color: string) => {
    switch (type) {
      case 'location':
        return <Navigation size={18} color={color} />;
      case 'camera':
        return <Camera size={18} color={color} />;
      case 'media_library':
        return <ImageIcon size={18} color={color} />;
      case 'notifications':
        return <Bell size={18} color={color} />;
    }
  };

  return (
    <ScreenWrapper
      header={
        <Header
          title={driverCopy('Hardware & Permissions')}
          subtitle={driverCopy('In-Cab Sensor Access')}
          statusBadge={driverCopy('OS INTERFACES')}
          showBack
          onBack={() => router.back()}
          rightAction={
            <TouchableOpacity
              onPress={loadStatuses}
              activeOpacity={0.7}
              className="px-2.5 py-1 bg-surface border border-outline rounded"
            >
              <Text className="text-[10px] font-mono-bold text-on-surface">
                {driverCopy('REFRESH')}
              </Text>
            </TouchableOpacity>
          }
        />
      }
      scrollable
    >
      <View className="flex-col gap-3.5 pb-8">
        {/* 1. Header Banner */}
        <View className="bg-primary p-4 rounded border-2 border-primary flex-col gap-1.5">
          <Text className="text-xl font-space-bold text-on-primary">
            {driverCopy('Driver Hardware Console')}
          </Text>
          <Text className="text-xs font-work text-surface-variant leading-relaxed">
            {driverCopy(
              'In-cab sensors capture verified GPS telematics, tare weight slips, and inspection evidence. Permission denial never crashes the app—manual fallbacks remain available.',
            )}
          </Text>
        </View>

        {/* 2. Capability Cards */}
        {PERMISSION_KEYS.map((type) => {
          const primer = PermissionService.getPrimer(type);
          const state = statuses[type];
          const badge = getStatusBadge(state);
          const isGrant = state === 'granted';
          const isDenied = state === 'denied';

          return (
            <Card
              key={type}
              subtitle={driverCopy('HARDWARE CAPABILITY')}
              title={driverLabel(primer.title)}
              headerRight={
                <Badge
                  label={driverLabel(badge.label)}
                  variant={badge.variant}
                  size="sm"
                />
              }
              className="mb-1"
            >
              <View className="flex-col gap-2.5">
                {/* Description */}
                <View className="flex-row items-start gap-2.5 pt-1">
                  <View className="w-8 h-8 rounded bg-surface-container items-center justify-center border border-outline/50 shrink-0">
                    {renderIcon(type, '#165B33')}
                  </View>
                  <View className="flex-1">
                    <Text className="text-xs font-work text-on-surface leading-relaxed">
                      {driverLabel(primer.purpose)}
                    </Text>
                    <Text className="text-[11px] font-work text-on-surface-variant mt-1 leading-relaxed">
                      <Text className="font-space-bold text-primary">
                        {driverCopy('Why Needed:')}{' '}
                      </Text>
                      {driverLabel(primer.whyNeeded)}
                    </Text>
                  </View>
                </View>

                {/* Denied Warning & Fallback Advice */}
                {isDenied && (
                  <View className="p-2.5 bg-status-blocked-bg rounded border border-error/40 flex-col gap-1">
                    <View className="flex-row items-center gap-1.5">
                      <AlertTriangle size={13} color="#991B1B" />
                      <Text className="text-xs font-mono-bold text-error uppercase">
                        {driverCopy('Sensor Access Denied')}
                      </Text>
                    </View>
                    <Text className="text-[11px] font-work text-on-surface leading-relaxed">
                      {driverLabel(primer.fallbackAdvice)}
                    </Text>
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={handleOpenSettings}
                      className="mt-1 py-1 px-2.5 bg-error rounded self-start flex-row items-center gap-1"
                    >
                      <ExternalLink size={11} color="#FFFFFF" />
                      <Text className="text-[10px] font-mono-bold text-white uppercase">
                        {driverCopy('OPEN DEVICE SETTINGS ↗')}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}

                {/* Action Controls */}
                <View className="pt-2 border-t border-outline-variant/30 flex-row gap-2">
                  {isGrant ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      title={driverCopy('✓ ACCESS ACTIVE & AUTHORIZED')}
                      disabled
                      className="flex-1"
                    />
                  ) : (
                    <Button
                      variant="primary"
                      size="sm"
                      title={
                        isDenied
                          ? driverCopy('RETRY PERMISSION →')
                          : driverCopy('GRANT SENSOR PERMISSION →')
                      }
                      loading={isRequesting === type}
                      disabled={isRequesting !== null}
                      onPress={() => handleRequest(type)}
                      className="flex-1"
                    />
                  )}
                </View>
              </View>
            </Card>
          );
        })}

        {/* 3. Safe Recovery & Navigation Escape Hatch */}
        <Card
          subtitle={driverCopy('SYSTEM STABILITY')}
          title={driverCopy('Recovery Navigation')}
        >
          <View className="flex-col gap-2">
            <Text className="text-xs font-work text-on-surface-variant leading-relaxed">
              {driverCopy(
                'If any device capability fails or causes instability, you can always return safely to the primary dispatch dashboard.',
              )}
            </Text>
            <View className="flex-row gap-2 pt-1">
              <Button
                variant="primary"
                size="md"
                title={driverCopy('RETURN TO DASHBOARD')}
                onPress={() => router.replace('/(app)/(tabs)')}
                className="flex-1"
              />
            </View>
          </View>
        </Card>
      </View>
    </ScreenWrapper>
  );
}
