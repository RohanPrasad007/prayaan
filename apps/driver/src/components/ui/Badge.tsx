import { Text } from '@/src/i18n/NativeText';
import React from 'react';
import { View, type ViewProps } from 'react-native';

export type BadgeVariant =
  'confirmed' | 'pending' | 'blocked' | 'assigned' | 'neutral' | 'chassis';

export interface BadgeProps extends ViewProps {
  label: string;
  variant?: BadgeVariant;
  icon?: React.ReactNode;
  size?: 'sm' | 'md';
}

export function Badge({
  label,
  variant = 'neutral',
  icon,
  size = 'md',
  className = '',
  style,
  ...props
}: BadgeProps) {
  const variantStyles: Record<
    BadgeVariant,
    { bg: string; border: string; text: string }
  > = {
    confirmed: {
      bg: 'bg-[#EAF7EE]',
      border: 'border-[#BBF7D0]',
      text: 'text-[#15803D]',
    },
    pending: {
      bg: 'bg-[#FEF3C7]',
      border: 'border-[#FDE68A]',
      text: 'text-[#B45309]',
    },
    blocked: {
      bg: 'bg-[#FEF2F2]',
      border: 'border-[#FECACA]',
      text: 'text-[#B91C1C]',
    },
    assigned: {
      bg: 'bg-[#E7F5EC]',
      border: 'border-[#BBF7D0]',
      text: 'text-[#165B33]',
    },
    neutral: {
      bg: 'bg-surface-container',
      border: 'border-outline-variant',
      text: 'text-on-surface-variant',
    },
    chassis: {
      bg: 'bg-surface-low',
      border: 'border-outline-variant',
      text: 'text-primary',
    },
  };

  const current = variantStyles[variant];
  const containerSizeClasses = size === 'sm' ? 'px-2 py-0.5' : 'px-2.5 py-1';
  const textSizeClasses = size === 'sm' ? 'text-[10px]' : 'text-xs';

  return (
    <View
      className={`rounded-full border flex-row items-center gap-1 self-start ${current.bg} ${current.border} ${containerSizeClasses} ${className}`}
      style={style}
      {...props}
    >
      {icon}
      <Text
        className={`font-mono-bold uppercase tracking-wider ${textSizeClasses} ${current.text}`}
      >
        {label}
      </Text>
    </View>
  );
}
