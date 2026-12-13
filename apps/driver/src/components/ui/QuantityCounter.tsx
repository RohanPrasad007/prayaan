import { Text } from '@/src/i18n/NativeText';
import { driverLocale, driverCopy, useAppLanguage } from '@/src/i18n/copy';

import React from 'react';
import { View, TouchableOpacity } from 'react-native';

export interface QuantityCounterProps {
  label?: string;
  value: number;
  unit?: string;
  step?: number;
  min?: number;
  max?: number;
  onChange: (newValue: number) => void;
  helperText?: string;
}

export function QuantityCounter({
  label,
  value,
  unit = 'KG (METRIC)',
  step = 100,
  min = 0,
  max = 100000,
  onChange,
  helperText,
}: QuantityCounterProps) {
  useAppLanguage();

  const handleDecrement = () => {
    const next = Math.max(min, value - step);
    onChange(next);
  };

  const handleIncrement = () => {
    const next = Math.min(max, value + step);
    onChange(next);
  };

  return (
    <View className="w-full flex-col gap-1.5">
      {label ? (
        <Text className="text-xs font-mono-bold text-on-surface uppercase tracking-wider">
          {label}
        </Text>
      ) : null}

      <View className="flex-row items-center w-full">
        {/* Decrement Button */}
        <TouchableOpacity
          onPress={handleDecrement}
          disabled={value <= min}
          accessibilityRole="button"
          accessibilityLabel={driverCopy('Decrease {value0}', {
            value0: label || driverCopy('quantity'),
          })}
          activeOpacity={0.8}
          className={`h-14 w-14 bg-surface-low border-[1.5px] border-outline-variant items-center justify-center rounded-l-xl ${
            value <= min ? 'opacity-40' : ''
          }`}
        >
          <Text className="text-2xl font-mono-bold text-primary">−</Text>
        </TouchableOpacity>

        {/* Value Display */}
        <View className="h-14 flex-1 bg-surface-lowest border-y-[1.5px] border-outline-variant flex-row items-center justify-between px-3">
          <Text className="text-xl font-space-bold text-on-surface">
            {value.toLocaleString(driverLocale())}
          </Text>
          <View className="bg-primary-fixed border border-primary/20 px-2.5 py-1 rounded-full">
            <Text className="text-[10px] font-mono-bold text-primary uppercase">
              {unit}
            </Text>
          </View>
        </View>

        {/* Increment Button */}
        <TouchableOpacity
          onPress={handleIncrement}
          disabled={value >= max}
          accessibilityRole="button"
          accessibilityLabel={driverCopy('Increase {value0}', {
            value0: label || driverCopy('quantity'),
          })}
          activeOpacity={0.8}
          className={`h-14 w-14 bg-surface-low border-[1.5px] border-outline-variant items-center justify-center rounded-r-xl ${
            value >= max ? 'opacity-40' : ''
          }`}
        >
          <Text className="text-2xl font-mono-bold text-primary">+</Text>
        </TouchableOpacity>
      </View>

      {helperText ? (
        <Text className="text-xs font-work text-on-surface-variant">
          {helperText}
        </Text>
      ) : null}
    </View>
  );
}
