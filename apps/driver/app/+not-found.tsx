import { Text } from '@/src/i18n/NativeText';
import { driverCopy, useAppLanguage } from '@/src/i18n/copy';
import React from 'react';
import { View } from 'react-native';
import { useRouter, Stack } from 'expo-router';
import { ScreenWrapper } from '@/src/components/layout/ScreenWrapper';
import { Header } from '@/src/components/layout/Header';
import { Card } from '@/src/components/ui/Card';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { APP_CONFIG } from '@/src/constants/config';

export default function NotFoundScreen() {
  useAppLanguage();

  const router = useRouter();

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenWrapper
        header={
          <Header
            title={driverCopy('Route Not Found (404)')}
            subtitle={driverCopy('Highway Navigation Fallback')}
            showBack
            onBack={() => router.replace('/(app)/(tabs)')}
            statusBadge={driverCopy('UNMATCHED')}
          />
        }
        scrollable
      >
        <View className="flex-col gap-4 py-6">
          <View className="bg-error-container/30 border-2 border-error p-4 rounded items-center text-center">
            <View className="w-12 h-12 rounded bg-error items-center justify-center mb-2">
              <Text className="text-2xl text-on-error">⚠</Text>
            </View>
            <Badge
              label={driverCopy('INVALID ROUTE CORRIDOR')}
              variant="blocked"
              size="sm"
            />
            <Text className="text-xl font-space-bold text-error mt-2 text-center">
              {driverCopy('This Screen Does Not Exist')}
            </Text>
            <Text className="text-xs font-work text-on-surface-variant text-center mt-1 leading-relaxed">
              {driverCopy(
                'The requested corridor navigation link could not be resolved in the {value0} application shell.',
                { value0: APP_CONFIG.APP_NAME },
              )}
            </Text>
          </View>

          <Card
            subtitle={driverCopy('RECOVERY ACTION')}
            title={driverCopy('Return to Active Cabin')}
          >
            <Text className="text-xs font-work text-on-surface-variant mb-3">
              {driverCopy(
                'Safely navigate back to the authenticated driver home dashboard or review registered corridor routes.',
              )}
            </Text>
            <Button
              variant="primary"
              size="lg"
              title={driverCopy('RETURN TO HOME DASHBOARD →')}
              onPress={() => router.replace('/(app)/(tabs)')}
            />
          </Card>
        </View>
      </ScreenWrapper>
    </>
  );
}
