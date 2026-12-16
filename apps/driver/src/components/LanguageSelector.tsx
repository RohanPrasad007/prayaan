import { Text } from '@/src/i18n/NativeText';
import React from 'react';
import { View, TouchableOpacity } from 'react-native';
import { useDriverLanguage } from '@/src/i18n/driverLanguage';
import { useDriverMessages } from '@/src/i18n/useDriverMessages';
const languageNames = { en: 'English', hi: 'हिन्दी', kn: 'ಕನ್ನಡ' } as const;
export function LanguageSelector() {
  const { language, messages: m } = useDriverMessages();
  const setLanguage = useDriverLanguage((s) => s.setLanguage);
  const saveError = useDriverLanguage((s) => s.saveError);
  return (
    <View className="p-4 bg-surface-lowest border border-outline-variant rounded-xl gap-2">
      <Text
        className="text-base font-space-bold text-on-surface"
        accessibilityRole="header"
      >
        {m.language}
      </Text>
      <Text className="text-sm text-on-surface-variant">{m.languageHelp}</Text>
      <View className="flex-row flex-wrap gap-2">
        {(['en', 'hi', 'kn'] as const).map((value) => (
          <TouchableOpacity
            key={value}
            accessibilityRole="radio"
            accessibilityState={{ checked: language === value }}
            accessibilityLabel={languageNames[value]}
            onPress={() => {
              void setLanguage(value);
            }}
            className={`min-h-[48px] flex-1 items-center justify-center border rounded-xl ${language === value ? 'bg-primary border-primary' : 'bg-surface border-outline'}`}
          >
            <Text
              className={
                language === value ? 'text-on-primary' : 'text-on-surface'
              }
            >
              {languageNames[value]}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      {saveError && (
        <Text accessibilityRole="alert" className="text-error">
          {m.languageError}
        </Text>
      )}
    </View>
  );
}
