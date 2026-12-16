'use client';
import { useRef, useState } from 'react';
import { useOptionalVtLanguage } from '@vt/i18n/react';
import type { VtLanguage } from '@vt/i18n';
import { Button } from './button';

const copy = {
  en: {
    help: 'App language stays on this device. Save it separately for future account emails and alerts.',
    save: 'Use this language for emails and alerts',
    saving: 'Saving email and alert language…',
    saved: 'Email and alert language saved.',
    failed: 'Could not save email and alert language. Retry explicitly.',
  },
  hi: {
    help: 'ऐप की भाषा इस डिवाइस पर रहती है। भविष्य के खाता ईमेल और सूचनाओं के लिए इसे अलग से सहेजें।',
    save: 'ईमेल और सूचनाओं के लिए इस भाषा का उपयोग करें',
    saving: 'ईमेल और सूचनाओं की भाषा सहेजी जा रही है…',
    saved: 'ईमेल और सूचनाओं की भाषा सहेजी गई।',
    failed: 'ईमेल और सूचनाओं की भाषा सहेजी नहीं जा सकी। फिर से प्रयास करें।',
  },
  kn: {
    help: 'ಅಪ್ಲಿಕೇಶನ್ ಭಾಷೆ ಈ ಸಾಧನದಲ್ಲಿ ಉಳಿಯುತ್ತದೆ. ಮುಂದಿನ ಖಾತೆ ಇಮೇಲ್‌ಗಳು ಮತ್ತು ಎಚ್ಚರಿಕೆಗಳಿಗಾಗಿ ಅದನ್ನು ಪ್ರತ್ಯೇಕವಾಗಿ ಉಳಿಸಿ.',
    save: 'ಇಮೇಲ್‌ಗಳು ಮತ್ತು ಎಚ್ಚರಿಕೆಗಳಿಗೆ ಈ ಭಾಷೆ ಬಳಸಿ',
    saving: 'ಇಮೇಲ್ ಮತ್ತು ಎಚ್ಚರಿಕೆಯ ಭಾಷೆ ಉಳಿಸಲಾಗುತ್ತಿದೆ…',
    saved: 'ಇಮೇಲ್ ಮತ್ತು ಎಚ್ಚರಿಕೆಯ ಭಾಷೆ ಉಳಿಸಲಾಗಿದೆ.',
    failed: 'ಇಮೇಲ್ ಮತ್ತು ಎಚ್ಚರಿಕೆಯ ಭಾಷೆ ಉಳಿಸಲಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
  },
} satisfies Record<
  VtLanguage,
  Record<'help' | 'save' | 'saving' | 'saved' | 'failed', string>
>;

/** Explicit account preference action. A language switch never submits a request. */
export function RecipientLanguagePreference({
  identity,
  save,
}: {
  identity: string;
  save: (language: VtLanguage) => Promise<{ language: VtLanguage }>;
}) {
  const { language } = useOptionalVtLanguage();
  const text = copy[language];
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{
    identity: string;
    language: VtLanguage;
    ok: boolean;
  }>();
  const feedback =
    result?.identity === identity && result.language === language
      ? result
      : undefined;
  async function submit() {
    if (busy.current || !identity) return;
    busy.current = true;
    setPending(true);
    setResult(undefined);
    try {
      const saved = await save(language);
      if (saved?.language !== language)
        throw new Error('RECIPIENT_LANGUAGE_NOT_CONFIRMED');
      setResult({ identity, language, ok: true });
    } catch {
      setResult({ identity, language, ok: false });
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  return (
    <section className="space-y-2 rounded-lg border p-4">
      <p className="text-sm">{text.help}</p>
      <Button
        type="button"
        disabled={!identity || pending}
        onClick={() => void submit()}
      >
        {pending ? text.saving : text.save}
      </Button>
      {feedback && (
        <p role={feedback.ok ? 'status' : 'alert'}>
          {feedback.ok ? text.saved : text.failed}
        </p>
      )}
    </section>
  );
}
