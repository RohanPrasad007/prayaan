import { Text } from '@/src/i18n/NativeText';
import React from 'react';
import { View } from 'react-native';
import { Button } from '@/src/components/ui/Button';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  actionTitle?: string;
  onAction?: () => void;
}

export function EmptyState({
  icon,
  title,
  description,
  actionTitle,
  onAction,
}: EmptyStateProps) {
  return (
    <View className="w-full bg-surface-lowest border border-outline-variant p-6 rounded-2xl items-center justify-center text-center my-4">
      {icon ? <View className="mb-3">{icon}</View> : null}
      <Text className="text-lg font-space-bold text-on-surface text-center mb-1">
        {title}
      </Text>
      <Text className="text-sm font-work text-on-surface-variant text-center leading-relaxed mb-4 max-w-[280px]">
        {description}
      </Text>
      {actionTitle && onAction ? (
        <Button
          title={actionTitle}
          onPress={onAction}
          variant="secondary"
          size="md"
          fullWidth={false}
          className="min-w-[160px]"
        />
      ) : null}
    </View>
  );
}
