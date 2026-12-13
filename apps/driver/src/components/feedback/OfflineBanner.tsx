import { Text } from '@/src/i18n/NativeText';
import { driverCopy, useAppLanguage } from '@/src/i18n/copy';
import React from 'react';
import { View, TouchableOpacity } from 'react-native';

export interface OfflineBannerProps {
  pendingCount?: number;
  onRetry?: () => void;
  isRetrying?: boolean;
}

export function OfflineBanner({
  pendingCount = 2,
  onRetry,
  isRetrying = false,
}: OfflineBannerProps) {
  useAppLanguage();

  return (
    <View
      style={{ borderLeftWidth: 6, borderLeftColor: '#B45309' }}
      className="p-3.5 bg-[#FEF3C7] border border-[#FDE68A] rounded-xl flex-row items-center justify-between my-2"
    >
      <View className="flex-1 pr-2">
        <Text className="text-sm font-space-bold text-[#92400E] leading-tight">
          {driverCopy('Offline Mode Active')}
        </Text>
        <Text className="text-[11px] font-mono text-[#B45309] mt-0.5">
          {driverCopy(
            pendingCount === 1
              ? '{value0} consignment action pending sync'
              : '{value0} consignment actions pending sync',
            { value0: pendingCount },
          )}
        </Text>
      </View>

      {onRetry ? (
        <TouchableOpacity
          onPress={onRetry}
          disabled={isRetrying}
          accessibilityRole="button"
          accessibilityLabel={
            isRetrying
              ? driverCopy('Syncing pending actions')
              : driverCopy('Retry syncing pending actions')
          }
          activeOpacity={0.8}
          className="min-h-[48px] px-3.5 bg-surface-lowest border border-[#FDE68A] rounded-xl items-center justify-center flex-row gap-1"
        >
          <Text className="text-xs font-mono-bold text-[#92400E] uppercase">
            {isRetrying ? driverCopy('SYNCING...') : driverCopy('RETRY ↻')}
          </Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}
