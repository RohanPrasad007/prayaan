import { Text } from '@/src/i18n/NativeText';
import React from 'react';
import { View, ActivityIndicator, type ViewProps } from 'react-native';

export interface LoadingIndicatorProps extends ViewProps {
  label?: string;
  size?: 'small' | 'large';
  color?: string;
}

export function LoadingIndicator({
  label,
  size = 'small',
  color = '#165B33',
  className = '',
  style,
  ...props
}: LoadingIndicatorProps) {
  return (
    <View
      className={`flex-row items-center justify-center gap-2.5 p-3 ${className}`}
      style={style}
      {...props}
    >
      <ActivityIndicator size={size} color={color} />
      {label ? (
        <Text className="text-xs font-mono-bold text-primary uppercase tracking-wider">
          {label}
        </Text>
      ) : null}
    </View>
  );
}
