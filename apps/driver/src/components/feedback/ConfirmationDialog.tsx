import { driverLabel } from '@/src/i18n/copy';
import { Text } from '@/src/i18n/NativeText';
import React from 'react';
import { Modal, View, TouchableOpacity } from 'react-native';
import { AlertTriangle } from 'lucide-react-native';
import { Button } from '@/src/components/ui/Button';

export interface ConfirmationDialogProps {
  visible: boolean;
  title: string;
  subtitle?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'primary' | 'destructive';
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmationDialog({
  visible,
  title,
  subtitle = 'Vibration & Safety Interlock',
  message,
  confirmText = 'CONFIRM ACTION',
  cancelText = 'DISMISS',
  variant = 'primary',
  onConfirm,
  onCancel,
}: ConfirmationDialogProps) {
  return (
    <Modal
      transparent
      animationType="fade"
      visible={visible}
      onRequestClose={onCancel}
    >
      <View className="flex-1 bg-black/50 items-center justify-center p-4">
        <View className="w-full max-w-sm bg-surface-lowest border border-outline-variant rounded-2xl p-5 flex-col gap-3">
          <View className="flex-row items-center gap-3 border-b border-outline-variant/60 pb-3">
            <View className="w-10 h-10 rounded-xl bg-[#FEF3C7] items-center justify-center border border-[#FDE68A]">
              <AlertTriangle size={20} color="#B45309" />
            </View>
            <View className="flex-1">
              <Text
                className={`text-base font-space-bold leading-tight ${variant === 'destructive' ? 'text-error' : 'text-on-surface'}`}
              >
                {driverLabel(title)}
              </Text>
              {subtitle ? (
                <Text className="text-[10px] font-mono text-on-surface-variant uppercase tracking-wider mt-0.5">
                  {driverLabel(subtitle)}
                </Text>
              ) : null}
            </View>
          </View>

          <Text className="text-sm font-work text-on-surface leading-relaxed">
            {driverLabel(message)}
          </Text>

          <View className="flex-row items-center gap-2.5 pt-2">
            <View className="flex-1">
              <Button
                title={driverLabel(confirmText)}
                onPress={onConfirm}
                variant={variant === 'destructive' ? 'destructive' : 'primary'}
                size="md"
              />
            </View>
            <TouchableOpacity
              onPress={onCancel}
              accessibilityRole="button"
              accessibilityLabel={cancelText}
              activeOpacity={0.8}
              className="min-h-[48px] px-4 bg-surface-low border border-outline-variant rounded-xl items-center justify-center"
            >
              <Text className="text-xs font-mono-bold text-on-surface uppercase">
                {cancelText}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}
