import {
  driverError,
  driverLabel,
  driverCopy,
  useAppLanguage,
} from '@/src/i18n/copy';

import { Text } from '@/src/i18n/NativeText';

import React from 'react';
import { Modal, View, TouchableOpacity } from 'react-native';
import { AlertCircle, X } from 'lucide-react-native';
import { Button } from '@/src/components/ui/Button';

export interface RecoveryDialogProps {
  visible: boolean;
  title: string;
  errorCode?: string;
  message: string;
  recoveryAdvice?: string;
  retryTitle?: string;
  cancelTitle?: string;
  onRetry?: () => void;
  onCancel: () => void;
}

export function RecoveryDialog({
  visible,
  title,
  errorCode,
  message,
  recoveryAdvice,
  retryTitle = 'RETRY ACTION',
  cancelTitle = 'CANCEL & RETURN',
  onRetry,
  onCancel,
}: RecoveryDialogProps) {
  useAppLanguage();

  return (
    <Modal
      transparent
      animationType="fade"
      visible={visible}
      onRequestClose={onCancel}
    >
      <View className="flex-1 bg-black/50 items-center justify-center p-4">
        <View className="w-full max-w-sm bg-surface-lowest border border-error/40 rounded-2xl p-5 flex-col gap-3">
          {/* Header */}
          <View className="flex-row items-center justify-between border-b border-outline-variant/60 pb-3">
            <View className="flex-row items-center gap-2.5 flex-1 pr-2">
              <View className="w-10 h-10 rounded-xl bg-status-blocked-bg items-center justify-center border border-[#FECACA]">
                <AlertCircle size={20} color="#B91C1C" />
              </View>
              <View className="flex-1">
                <Text
                  className="text-base font-space-bold text-error leading-tight"
                  numberOfLines={1}
                >
                  {driverLabel(title)}
                </Text>
                {errorCode ? (
                  <Text className="text-[10px] font-mono-bold text-error mt-0.5">
                    {driverCopy('ERR_CODE: {value0}', { value0: errorCode })}
                  </Text>
                ) : null}
              </View>
            </View>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={onCancel}
              accessibilityRole="button"
              accessibilityLabel={driverCopy('Close dialog')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              className="w-12 h-12 rounded-xl items-center justify-center"
            >
              <X size={20} color="#4B6355" />
            </TouchableOpacity>
          </View>

          {/* Description */}
          <Text className="text-sm font-work text-on-surface leading-relaxed">
            {driverError(message, errorCode)}
          </Text>

          {/* Recovery Advice Callout */}
          {recoveryAdvice && (
            <View className="p-3 bg-surface-subtle rounded-xl border border-outline-variant flex-col gap-1">
              <Text className="text-[10px] font-mono-bold text-primary uppercase">
                {driverCopy('Recommended Recovery Action:')}
              </Text>
              <Text className="text-xs font-work text-on-surface-variant leading-relaxed">
                {driverLabel(recoveryAdvice)}
              </Text>
            </View>
          )}

          {/* Action Buttons */}
          <View className="flex-col gap-2 pt-1">
            {onRetry && (
              <Button
                variant="destructive"
                size="md"
                title={driverLabel(retryTitle)}
                onPress={onRetry}
              />
            )}
            <Button
              variant="outline"
              size="md"
              title={driverLabel(cancelTitle)}
              onPress={onCancel}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}
