'use client';
import { useVtNamespace } from '@vt/i18n/react';
import { indianLocales } from '@vt/i18n';
import { LanguageSelector } from '@vt/ui/components/language-selector';

/** Public presentation only: no account/business/cache keys depend on this. */
export function FleetAuthLanguage({ children }: { children: React.ReactNode }) {
  const { t, language } = useVtNamespace('vtFleetAuth');
  return (
    <div lang={indianLocales[language]} className="flex min-h-screen flex-col">
      <div className="mx-auto max-w-xl space-y-2 p-4">
        <LanguageSelector />
        <p className="text-sm text-ink-muted">{t('coverage')}</p>
      </div>
      <div className="flex flex-1 flex-col">{children}</div>
    </div>
  );
}
