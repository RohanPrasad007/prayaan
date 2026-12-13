import {
  driverStatus,
  driverError,
  driverCopy,
  useAppLanguage,
} from '@/src/i18n/copy';
import { Text } from '@/src/i18n/NativeText';

import React, { useEffect, useRef, useState } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { ScreenWrapper } from '@/src/components/layout/ScreenWrapper';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { ErrorState } from '@/src/components/feedback/ErrorState';
import { useAuthStore } from '@/src/stores/useAuthStore';
import { APP_CONFIG } from '@/src/constants/config';

export default function SplashScreen() {
  useAppLanguage();

  const router = useRouter();
  const {
    resolutionStatus,
    resolvedTargetRoute,
    driver,
    error,
    resolveSession,
    signOut,
  } = useAuthStore();

  const [minDwellElapsed, setMinDwellElapsed] = useState(false);
  const hasRouted = useRef(false);

  useEffect(() => {
    resolveSession();

    const timer = setTimeout(() => {
      setMinDwellElapsed(true);
    }, 600);

    return () => clearTimeout(timer);
  }, [resolveSession]);

  useEffect(() => {
    if (minDwellElapsed && !hasRouted.current) {
      if (
        resolvedTargetRoute &&
        (resolutionStatus === 'authenticated_approved' ||
          resolutionStatus === 'authenticated_kyc_pending' ||
          resolutionStatus === 'signed_out')
      ) {
        hasRouted.current = true;
        router.replace(resolvedTargetRoute as any);
      }
    }
  }, [minDwellElapsed, resolutionStatus, resolvedTargetRoute, router]);

  const handleRetry = () => {
    setMinDwellElapsed(false);
    hasRouted.current = false;
    resolveSession();
    setTimeout(() => {
      setMinDwellElapsed(true);
    }, 600);
  };

  const handleFallbackSignIn = async () => {
    await signOut();
    router.replace('/(auth)/sign-in');
  };

  return (
    <ScreenWrapper scrollable={false}>
      <View className="flex-1 items-center justify-center min-h-[500px] flex-col gap-4 py-8">
        {/* Brand Container */}
        <View className="w-20 h-20 bg-primary rounded-2xl border border-primary-container items-center justify-center">
          <Text className="text-3xl font-space-bold text-on-primary">
            {APP_CONFIG.BRAND_NAME.slice(0, 2).toUpperCase()}
          </Text>
        </View>

        <View className="items-center">
          <Text className="text-3xl font-space-bold text-primary">
            {APP_CONFIG.BRAND_NAME}
          </Text>
          <Text className="text-xs font-mono text-on-surface-variant mt-1 uppercase tracking-widest">
            {driverCopy('Freight In-Cab Terminal')}
          </Text>
        </View>

        {/* Minimal In-Cab Connecting State */}
        {(!minDwellElapsed ||
          resolutionStatus === 'resolving' ||
          resolutionStatus === 'idle' ||
          resolvedTargetRoute) &&
          resolutionStatus !== 'suspended' &&
          resolutionStatus !== 'error' && (
            <View className="flex-row items-center gap-2.5 mt-4">
              <ActivityIndicator size="small" color="#165B33" />
              <Text className="text-xs font-mono text-on-surface-variant uppercase tracking-wider">
                {driverCopy('Connecting to in-cab console...')}
              </Text>
            </View>
          )}

        {/* Account Suspended State */}
        {resolutionStatus === 'suspended' && (
          <Card
            level={2}
            variant="warning"
            subtitle={driverCopy('SAFETY NOTICE')}
            title={driverCopy('Account Suspended by Fleet Operations')}
            className="w-full mt-4"
          >
            <Text className="text-xs font-work text-on-surface leading-relaxed mb-3">
              {error
                ? driverError(error)
                : driverCopy(
                    'Driver account for {value0} is flagged {value1} by {value2}. Active corridor trips are restricted.',
                    {
                      value0: driver?.fullName ?? driverCopy('Driver'),
                      value1: driverStatus(driver?.dutyStatus ?? 'suspended'),
                      value2:
                        driver?.fleetOwnerName ??
                        driverCopy('fleet operations'),
                    },
                  )}
            </Text>

            <View className="flex-col gap-2 pt-2 border-t border-outline-variant/40">
              <Text className="text-xs font-work text-on-surface">
                {driverCopy(
                  'Contact your Fleet operator to review enrollment and account access.',
                )}
              </Text>
              <Button
                variant="outline"
                size="md"
                title={driverCopy('SIGN OUT SESSION')}
                onPress={handleFallbackSignIn}
              />
            </View>
          </Card>
        )}

        {/* Recoverable Error State */}
        {resolutionStatus === 'error' && (
          <View className="w-full flex-col gap-3 mt-4">
            <ErrorState
              title={driverCopy('Initialization Failed')}
              code={error?.code || 'ERR_SESSION_RESOLUTION_FAILED'}
              message={driverError(
                error?.message ||
                  driverCopy(
                    'Unable to access local driver credentials. Please retry or continue to sign in.',
                  ),
              )}
              onRetry={handleRetry}
              retryTitle={driverCopy('RETRY INITIALIZATION')}
            />

            <Button
              variant="outline"
              size="md"
              title={driverCopy('CONTINUE TO DRIVER SIGN-IN →')}
              onPress={handleFallbackSignIn}
            />
          </View>
        )}
      </View>
    </ScreenWrapper>
  );
}
