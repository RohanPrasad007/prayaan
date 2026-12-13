import { TextInput as RNTextInput, Text } from '@/src/i18n/NativeText';
import { driverError, driverCopy, useAppLanguage } from '@/src/i18n/copy';

import React, { useState } from 'react';
import {
  View,
  TouchableOpacity,
  type TextInputProps as RNTextInputProps,
} from 'react-native';

export interface TextInputProps extends RNTextInputProps {
  label?: string;
  helperText?: string;
  error?: string;
  prefix?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  onClear?: () => void;
  showClear?: boolean;
}

export function TextInput({
  label,
  helperText,
  error,
  prefix,
  leftIcon,
  rightIcon,
  onClear,
  showClear = false,
  value,
  className = '',
  style,
  ...props
}: TextInputProps) {
  useAppLanguage();

  const [isFocused, setIsFocused] = useState(false);

  const hasError = !!error;

  return (
    <View className="w-full flex-col gap-1.5">
      {label ? (
        <Text className="text-xs font-mono-bold text-on-surface uppercase tracking-wider">
          {label}
        </Text>
      ) : null}

      <View className="relative flex-row items-center w-full">
        {prefix ? (
          <View className="h-[52px] px-3.5 bg-surface-low border-y-[1.5px] border-l-[1.5px] border-outline-variant flex items-center justify-center rounded-l-xl">
            <Text className="font-mono-bold text-base text-primary">
              {prefix}
            </Text>
          </View>
        ) : null}

        <View
          className={`h-[52px] flex-1 flex-row items-center bg-surface-lowest px-3.5 border-[1.5px] ${
            prefix ? 'rounded-r-xl border-l-0' : 'rounded-xl'
          } ${
            hasError
              ? 'border-error bg-status-blocked-bg'
              : isFocused
                ? 'border-primary bg-surface-lowest'
                : 'border-outline-variant'
          }`}
        >
          {leftIcon ? <View className="mr-2.5">{leftIcon}</View> : null}

          <RNTextInput
            value={value}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            placeholderTextColor="#7A9184"
            className={`flex-1 h-full font-work text-base text-on-surface ${className}`}
            style={style}
            {...props}
          />

          {showClear && value && value.length > 0 && onClear ? (
            <TouchableOpacity
              onPress={onClear}
              accessibilityRole="button"
              accessibilityLabel={driverCopy('Clear input')}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              className="p-2"
            >
              <Text className="text-outline font-mono-bold text-sm">✕</Text>
            </TouchableOpacity>
          ) : null}

          {rightIcon ? <View className="ml-2">{rightIcon}</View> : null}
        </View>
      </View>

      {hasError ? (
        <Text className="text-xs font-mono-bold text-error">
          {driverError(error)}
        </Text>
      ) : helperText ? (
        <Text className="text-xs font-work text-on-surface-variant">
          {helperText}
        </Text>
      ) : null}
    </View>
  );
}
