import { Text } from '@/src/i18n/NativeText';
import { driverCopy, useAppLanguage } from '@/src/i18n/copy';
import { Badge } from '@/src/components/ui/Badge';
import { VT_THEME } from '@/src/constants/theme';
import { useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import React from 'react';
import { TouchableOpacity, View } from 'react-native';

export interface HeaderProps {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  onBack?: () => void;
  statusBadge?: string;
  rightAction?: React.ReactNode;
}

function HeaderBackButton({ onBack }: { onBack?: () => void }) {
  useAppLanguage();

  const router = useRouter();

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else {
      try {
        if (router.canGoBack()) {
          router.back();
        }
      } catch {
        // Fallback if router context is temporarily unavailable
      }
    }
  };

  return (
    <TouchableOpacity
      onPress={handleBack}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={driverCopy('Go back')}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      className="w-12 h-12 rounded-xl items-center justify-center bg-surface-low border border-outline-variant"
    >
      <ArrowLeft size={20} color={VT_THEME.colors.primary} />
    </TouchableOpacity>
  );
}

export function Header({
  title,
  subtitle,
  showBack = false,
  onBack,
  statusBadge,
  rightAction,
}: HeaderProps) {
  useAppLanguage();

  return (
    <View className="w-full min-h-[60px] py-2 bg-surface-lowest border-b border-outline-variant flex-row items-center justify-between px-4">
      <View className="flex-row items-center gap-3 flex-1">
        {showBack ? <HeaderBackButton onBack={onBack} /> : null}

        <View className="flex-1">
          <Text
            numberOfLines={1}
            className="text-base font-space-bold text-on-surface leading-tight"
          >
            {title}
          </Text>
          {subtitle ? (
            <Text
              numberOfLines={1}
              className="text-[11px] font-mono text-on-surface-variant tracking-wide mt-0.5"
            >
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>

      <View className="flex-row items-center gap-2 ml-2">
        {statusBadge ? (
          <Badge label={statusBadge} variant="chassis" size="sm" />
        ) : null}
        {rightAction}
      </View>
    </View>
  );
}
