import { TextInput, Text } from '@/src/i18n/NativeText';
import { driverError, driverCopy, useAppLanguage } from '@/src/i18n/copy';

import React, { useRef } from 'react';
import { View, type NativeSyntheticEvent } from 'react-native';

export interface OTPInputProps {
  length?: number;
  value: string;
  onChange: (otp: string) => void;
  label?: string;
  timerText?: string;
  error?: string;
  disabled?: boolean;
  pasteEnabled?: boolean;
  accessibilityLabel?: string;
}

export function OTPInput({
  length = 6,
  value,
  onChange,
  label,
  timerText,
  error,
  disabled = false,
  pasteEnabled = false,
  accessibilityLabel,
}: OTPInputProps) {
  useAppLanguage();

  const inputRefs = useRef<({ focus: () => void } | null)[]>([]);

  const handleChange = (text: string, index: number) => {
    if (disabled) return;
    // Handle pasting multiple digits
    if (text.length > 1) {
      const sanitized = text.replace(/[^0-9]/g, '').slice(0, length);
      onChange(sanitized);
      const nextIndex = Math.min(sanitized.length, length - 1);
      inputRefs.current[nextIndex]?.focus();
      return;
    }

    const digit = text.replace(/[^0-9]/g, '');
    const currentOtpArray = value.split('');
    currentOtpArray[index] = digit;
    const newOtp = currentOtpArray.join('');
    onChange(newOtp);

    if (digit && index < length - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (
    e: NativeSyntheticEvent<{ key: string }>,
    index: number,
  ) => {
    if (e.nativeEvent.key === 'Backspace' && !value[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  return (
    <View className="w-full flex-col gap-2">
      <View className="flex-row justify-between items-center">
        {label ? (
          <Text className="text-xs font-mono-bold text-on-surface uppercase tracking-wider">
            {label}
          </Text>
        ) : null}
        {timerText ? (
          <Text className="text-xs font-mono-bold text-error uppercase">
            {timerText}
          </Text>
        ) : null}
      </View>

      <View className="flex-row items-center justify-between gap-2 w-full">
        {Array.from({ length }).map((_, index) => {
          const char = value[index] || '';
          const isFilled = !!char;

          return (
            <TextInput
              key={index}
              accessibilityLabel={
                accessibilityLabel && index === 0
                  ? accessibilityLabel
                  : driverCopy('{value0} digit {value1} of {value2}', {
                      value0:
                        accessibilityLabel ||
                        label ||
                        driverCopy('Verification code'),
                      value1: index + 1,
                      value2: length,
                    })
              }
              accessibilityHint={
                accessibilityLabel && index === 0
                  ? driverCopy('Digit 1 of {value0}', { value0: length })
                  : undefined
              }
              accessibilityState={{ disabled }}
              editable={!disabled}
              ref={(ref) => {
                inputRefs.current[index] = ref as any;
              }}
              value={char}
              onChangeText={(text) => handleChange(text, index)}
              onKeyPress={(e) => handleKeyPress(e, index)}
              keyboardType="number-pad"
              maxLength={pasteEnabled ? length : 1}
              selectTextOnFocus
              placeholder="•"
              placeholderTextColor="#7A9184"
              className={`flex-1 h-14 text-center text-xl font-space-bold rounded-xl border-[1.5px] ${
                error
                  ? 'border-error bg-status-blocked-bg text-error'
                  : isFilled
                    ? 'border-primary bg-primary-fixed text-primary'
                    : 'border-outline-variant bg-surface-lowest text-on-surface'
              }`}
            />
          );
        })}
      </View>

      {error ? (
        <Text className="text-xs font-mono-bold text-error mt-0.5">
          {driverError(error)}
        </Text>
      ) : null}
    </View>
  );
}
