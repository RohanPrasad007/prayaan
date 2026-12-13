import {
  driverError,
  driverLabel,
  driverCopy,
  useAppLanguage,
} from '@/src/i18n/copy';

import { Text } from '@/src/i18n/NativeText';

import React from 'react';
import { View } from 'react-native';
import { Button } from '@/src/components/ui/Button';

export interface ErrorStateProps {
  title?: string;
  message: string;
  code?: string;
  onRetry?: () => void;
  retryTitle?: string;
  onSecondary?: () => void;
  secondaryTitle?: string;
}

export function ErrorState({
  title = 'Operational Error',
  message,
  code,
  onRetry,
  retryTitle = 'RETRY OPERATION',
  onSecondary,
  secondaryTitle = 'RETURN TO DASHBOARD',
}: ErrorStateProps) {
  useAppLanguage();

  return (
    <View className="w-full bg-status-blocked-bg border border-[#FECACA] p-4 rounded-2xl flex-col gap-3 my-2">
      <View className="flex-row items-center justify-between border-b border-[#FECACA] pb-2.5">
        <Text className="text-base font-space-bold text-error">
          {driverLabel(title)}
        </Text>
        {code ? (
          <Text className="text-[10px] font-mono-bold text-error bg-error-container px-2 py-0.5 rounded-full">
            {driverCopy('CODE: {value0}', { value0: code })}
          </Text>
        ) : null}
      </View>

      <Text className="text-sm font-work text-on-surface leading-relaxed">
        {driverError(message, code)}
      </Text>

      <View className="flex-col gap-2 pt-1">
        {onRetry ? (
          <Button
            title={driverLabel(retryTitle)}
            onPress={onRetry}
            variant="destructive"
            size="md"
          />
        ) : null}

        {onSecondary ? (
          <Button
            title={driverLabel(secondaryTitle ?? 'RETURN TO DASHBOARD')}
            onPress={onSecondary}
            variant="outline"
            size="md"
          />
        ) : null}
      </View>
    </View>
  );
}
