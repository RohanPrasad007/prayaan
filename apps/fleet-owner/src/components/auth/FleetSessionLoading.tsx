'use client';
import { useVtNamespace } from '@vt/i18n/react';
import { indianLocales } from '@vt/i18n';
import { LanguageSelector } from '@vt/ui/components/language-selector';
import { InitialSessionLoadingScreen } from './InitialSessionLoadingScreen';

export function FleetSessionLoading() {
  const { t, language } = useVtNamespace('vtFleetAccess');
  return (
    <InitialSessionLoadingScreen
      language={indianLocales[language]}
      message={t('loadingTitle')}
      subMessage={t('loadingHelp')}
      copy={{
        aria: t('loadingAria'),
        portal: t('loadingPortal'),
        progress: t('loadingProgress'),
        tag: t('loadingTag'),
      }}
      controls={
        <div
          lang={indianLocales[language]}
          className="mb-4 w-full max-w-xl space-y-2 p-4"
        >
          <LanguageSelector />
          <p className="text-sm">{t('coverage')}</p>
        </div>
      }
    />
  );
}
