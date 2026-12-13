import { Text } from '@/src/i18n/NativeText';
import { useAppLanguage } from '@/src/i18n/copy';
import React from 'react';
import {
  TouchableOpacity,
  ActivityIndicator,
  View,
  type TouchableOpacityProps,
} from 'react-native';

export type ButtonVariant =
  'primary' | 'secondary' | 'outline' | 'destructive' | 'sos';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends TouchableOpacityProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  title: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  loading?: boolean;
  loadingText?: string;
  fullWidth?: boolean;
}

export function Button({
  variant = 'primary',
  size = 'md',
  title,
  leftIcon,
  rightIcon,
  loading = false,
  loadingText,
  disabled = false,
  fullWidth = true,
  className = '',
  style,
  ...props
}: ButtonProps) {
  useAppLanguage();

  // Height & padding rules (Enforcing minimum 48dp across all sizes)
  const sizeStyles: Record<ButtonSize, { container: string; text: string }> = {
    sm: {
      container: 'min-h-[48px] px-3.5',
      text: 'text-xs',
    },
    md: {
      container: 'min-h-[48px] px-4',
      text: 'text-sm',
    },
    lg: {
      container: 'min-h-[56px] px-5',
      text: 'text-base',
    },
  };

  // Prayaan In-Cab Green button variants
  const variantStyles: Record<
    ButtonVariant,
    { container: string; text: string; indicatorColor: string }
  > = {
    primary: {
      container: 'bg-primary border border-primary-container',
      text: 'text-on-primary font-space-bold tracking-wide',
      indicatorColor: '#FFFFFF',
    },
    secondary: {
      container: 'bg-primary-fixed border border-primary/25',
      text: 'text-primary font-space-bold tracking-wide',
      indicatorColor: '#165B33',
    },
    outline: {
      container: 'bg-surface-lowest border border-outline-variant',
      text: 'text-on-surface font-space-bold tracking-wide',
      indicatorColor: '#112218',
    },
    destructive: {
      container: 'bg-status-blocked-bg border border-error',
      text: 'text-error font-space-bold tracking-wide',
      indicatorColor: '#B91C1C',
    },
    sos: {
      container: 'bg-error border border-[#991B1B]',
      text: 'text-on-error font-mono-bold tracking-widest',
      indicatorColor: '#FFFFFF',
    },
  };

  const selectedSize = sizeStyles[size];
  const selectedVariant = variantStyles[variant];

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading }}
      activeOpacity={0.85}
      disabled={disabled || loading}
      className={`rounded-xl flex-row items-center justify-center ${
        fullWidth ? 'w-full' : 'self-start'
      } ${selectedSize.container} ${
        disabled
          ? 'bg-surface-container border border-outline-variant'
          : selectedVariant.container
      } ${className}`}
      style={style}
      {...props}
    >
      {loading ? (
        <View className="flex-row items-center gap-2">
          <ActivityIndicator
            size="small"
            color={disabled ? '#7A9184' : selectedVariant.indicatorColor}
          />
          {loadingText ? (
            <Text
              className={`${selectedSize.text} ${
                disabled
                  ? 'text-on-surface-variant font-mono-bold'
                  : selectedVariant.text
              } uppercase`}
            >
              {loadingText}
            </Text>
          ) : null}
        </View>
      ) : (
        <View className="flex-row items-center justify-center gap-2">
          {leftIcon}
          <Text
            className={`${selectedSize.text} ${
              disabled
                ? 'text-on-surface-variant font-space-bold'
                : selectedVariant.text
            } text-center`}
          >
            {title}
          </Text>
          {rightIcon}
        </View>
      )}
    </TouchableOpacity>
  );
}
