import React from 'react';
import { useVtNamespace } from '@vt/i18n/react';
import { indianLocales } from '@vt/i18n';
import { BRAND_CONFIG } from '@/config/brand';

export const Footer: React.FC = () => {
  const { t, language } = useVtNamespace('vtFleetNavigation');
  return (
    <footer
      lang={indianLocales[language]}
      className="flex flex-col items-center justify-between gap-2 border-t border-line/80 bg-white px-4 py-3.5 font-archivo text-xs text-ink-muted sm:flex-row lg:px-8 lg:pr-16"
    >
      <div>{t('copyright', { brand: BRAND_CONFIG.name })}</div>
      <div className="flex items-center gap-3">
        <span>{t('help')}</span>
        <span aria-hidden="true">·</span>
        <span>{t('terms')}</span>
        <span aria-hidden="true">·</span>
        <span>{t('privacy')}</span>
      </div>
    </footer>
  );
};
