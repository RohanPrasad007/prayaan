import { Text } from '@/src/i18n/NativeText';
import { driverError, driverCopy, useAppLanguage } from '@/src/i18n/copy';

import { Redirect, Stack } from 'expo-router';
import { useEffect } from 'react';
import { AppState, Pressable } from 'react-native';
import { syncRepository } from '@/src/repositories';
import { useAuthStore } from '@/src/stores/useAuthStore';
import { ScreenWrapper, LoadingIndicator, ErrorState } from '@/src/components';

export default function AppLayout() {
  useAppLanguage();

  const { driver, resolutionStatus, error, resolveSession } = useAuthStore();
  useEffect(() => {
    if (resolutionStatus === 'idle') void resolveSession();
  }, [resolutionStatus, resolveSession]);
  useEffect(() => {
    if (!driver || !resolutionStatus.startsWith('authenticated_')) return;
    const replay = () => {
      void syncRepository.batchReplayRetryable();
    };
    replay();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') replay();
    });
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') replay();
    }, 30_000);
    return () => {
      subscription.remove();
      clearInterval(timer);
    };
  }, [driver, resolutionStatus]);
  if (resolutionStatus === 'signed_out')
    return <Redirect href="/(auth)/sign-in" />;
  if (resolutionStatus === 'error' || resolutionStatus === 'suspended') {
    return (
      <ScreenWrapper>
        <ErrorState
          title={
            resolutionStatus === 'suspended'
              ? driverCopy('Account unavailable')
              : driverCopy('Could not restore your Driver profile')
          }
          message={driverError(
            error?.message ||
              (resolutionStatus === 'suspended'
                ? driverCopy('Contact your fleet operator about this account.')
                : driverCopy('Check your connection and retry.')),
          )}
          onRetry={() => {
            void resolveSession();
          }}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={driverCopy('Return to Driver sign-in')}
          onPress={() => {
            void useAuthStore.getState().clearCorruptSession();
          }}
          className="min-h-12 items-center justify-center p-3"
        >
          <Text>{driverCopy('Return to Driver sign-in')}</Text>
        </Pressable>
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
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: '#F5F8F6' },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="shipments/[id]" options={{ headerShown: false }} />
      <Stack.Screen name="trip/documents" options={{ headerShown: false }} />
      <Stack.Screen name="trip/active" options={{ headerShown: false }} />
      <Stack.Screen
        name="trip/navigation"
        options={{ headerShown: false, presentation: 'modal' }}
      />
      <Stack.Screen name="trip/pickup" options={{ headerShown: false }} />
      <Stack.Screen name="trip/quantity" options={{ headerShown: false }} />
      <Stack.Screen name="trip/evidence" options={{ headerShown: false }} />
      <Stack.Screen name="trip/delivery-otp" options={{ headerShown: false }} />
      <Stack.Screen name="trip/summary" options={{ headerShown: false }} />
      <Stack.Screen name="trip/eway-bill" options={{ headerShown: false }} />
      <Stack.Screen name="incident/report" options={{ headerShown: false }} />
      <Stack.Screen name="incident/[id]" options={{ headerShown: false }} />
      <Stack.Screen name="history/index" options={{ headerShown: false }} />
      <Stack.Screen name="history/[id]" options={{ headerShown: false }} />
      <Stack.Screen name="kyc" options={{ headerShown: false }} />
      <Stack.Screen name="permissions" options={{ headerShown: false }} />
      <Stack.Screen name="help" options={{ headerShown: false }} />
      <Stack.Screen name="sos" options={{ headerShown: false }} />
      <Stack.Screen name="sync" options={{ headerShown: false }} />
    </Stack>
  );
}
