import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  View,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export interface ScreenWrapperProps {
  children: React.ReactNode;
  scrollable?: boolean;
  hasTabBar?: boolean;
  bottomBar?: React.ReactNode;
  header?: React.ReactNode;
  className?: string;
  contentContainerStyle?: ViewStyle;
}

export function ScreenWrapper({
  children,
  scrollable = true,
  hasTabBar = false,
  bottomBar,
  header,
  className = '',
  contentContainerStyle,
}: ScreenWrapperProps) {
  const insets = useSafeAreaInsets();
  const scrollBottomPadding = hasTabBar ? 20 : insets.bottom + 24;
  const fixedBottomPadding = hasTabBar ? 16 : insets.bottom + 16;

  return (
    <View
      style={{
        paddingTop: insets.top,
      }}
      className="flex-1 bg-surface"
    >
      {header}

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        {scrollable ? (
          <ScrollView
            className={`flex-1 ${className}`}
            contentContainerStyle={[
              {
                paddingBottom: scrollBottomPadding,
                paddingHorizontal: 16,
                paddingTop: 16,
              },
              contentContainerStyle,
            ]}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        ) : (
          <View
            className={`flex-1 px-4 pt-4 ${className}`}
            style={{ paddingBottom: fixedBottomPadding }}
          >
            {children}
          </View>
        )}
      </KeyboardAvoidingView>

      {bottomBar ? (
        <View
          style={{ paddingBottom: Math.max(insets.bottom, 12) }}
          className="px-4 pt-3 bg-surface-lowest border-t border-outline-variant"
        >
          {bottomBar}
        </View>
      ) : null}
    </View>
  );
}
