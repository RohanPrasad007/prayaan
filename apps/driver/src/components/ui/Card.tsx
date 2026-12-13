import { Text } from '@/src/i18n/NativeText';
import React from 'react';
import { View, type ViewProps } from 'react-native';

export interface CardProps extends ViewProps {
  title?: string;
  subtitle?: string;
  headerRight?: React.ReactNode;
  level?: 1 | 2;
  variant?: 'default' | 'primary' | 'warning' | 'error';
}

export function Card({
  title,
  subtitle,
  headerRight,
  level = 1,
  variant = 'default',
  children,
  className = '',
  style,
  ...props
}: CardProps) {
  const variantStyles: Record<
    string,
    { bg: string; border: string; titleColor: string }
  > = {
    default: {
      bg: level === 1 ? 'bg-surface-lowest' : 'bg-surface-low',
      border: 'border-outline-variant',
      titleColor: 'text-on-surface',
    },
    primary: {
      bg: 'bg-primary-fixed',
      border: 'border-primary/25',
      titleColor: 'text-primary',
    },
    warning: {
      bg: 'bg-[#FEF3C7]',
      border: 'border-[#FDE68A]',
      titleColor: 'text-[#B45309]',
    },
    error: {
      bg: 'bg-[#FEF2F2]',
      border: 'border-[#FECACA]',
      titleColor: 'text-error',
    },
  };

  const selected = variantStyles[variant];

  return (
    <View
      className={`rounded-2xl p-4 border flex-col gap-3 ${selected.bg} ${selected.border} ${className}`}
      style={[
        {
          shadowColor: '#112218',
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: 0.04,
          shadowRadius: 4,
          elevation: 1,
        },
        style,
      ]}
      {...props}
    >
      {title || subtitle || headerRight ? (
        <View className="flex-row items-start justify-between border-b border-outline-variant/60 pb-2.5">
          <View className="flex-1 pr-2">
            {subtitle ? (
              <Text className="text-[10px] font-mono-bold text-on-surface-variant uppercase tracking-wider">
                {subtitle}
              </Text>
            ) : null}
            {title ? (
              <Text
                className={`text-base font-space-bold mt-0.5 ${selected.titleColor}`}
              >
                {title}
              </Text>
            ) : null}
          </View>
          {headerRight}
        </View>
      ) : null}

      {children}
    </View>
  );
}
