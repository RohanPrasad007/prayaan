import React, { useRef, useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/src/i18n/NativeText';
import { driverCopy, useAppLanguage } from '@/src/i18n/copy';
import {
  useDriverLanguage,
  type DriverLanguage,
} from '@/src/i18n/driverLanguage';
import { mobileApi } from '@/src/services/api/apiClient';
import { Button } from './ui/Button';

/** Separate explicit action: switching local language never submits an API request. */
export function RecipientLanguagePreference({
  identity,
}: {
  identity: string;
}) {
  useAppLanguage();
  const language = useDriverLanguage((state) => state.language);
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{
    identity: string;
    language: DriverLanguage;
    ok: boolean;
  }>();
  async function save() {
    if (busy.current || !identity) return;
    busy.current = true;
    setPending(true);
    setResult(undefined);
    try {
      const response = await mobileApi.patch<{ language: DriverLanguage }>(
        '/api/v1/me/language',
        { language },
      );
      if (response.language !== language)
        throw Error('LANGUAGE_SAVE_UNCONFIRMED');
      setResult({ identity, language, ok: true });
    } catch {
      setResult({ identity, language, ok: false });
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  const feedback =
    result?.identity === identity && result.language === language
      ? result
      : undefined;
  return (
    <View className="gap-2 rounded-xl border border-outline-variant p-4">
      <Text>
        {driverCopy(
          'App language stays on this device. Save it separately for future account emails and alerts.',
        )}
      </Text>
      <Button
        title={driverCopy('Use this language for emails and alerts')}
        disabled={!identity || pending}
        loading={pending}
        loadingText={driverCopy('Saving email and alert language…')}
        onPress={() => void save()}
      />
      {feedback && (
        <Text accessibilityLiveRegion="polite">
          {feedback.ok
            ? driverCopy('Email and alert language saved.')
            : driverCopy(
                'Could not save email and alert language. Retry explicitly.',
              )}
        </Text>
      )}
    </View>
  );
}
