'use client';
import {
  VtLanguageProvider,
  VtDocumentLanguage,
  VtDocumentMetadata,
  useVtNamespace,
} from '@vt/i18n/react';
import { BRAND_CONFIG } from '@/config/brand';
import { fleetResources } from '@/i18n/resources';

function FleetDocumentPresentation() {
  const { t } = useVtNamespace('vtFleetNavigation');
  return (
    <>
      <VtDocumentLanguage />
      <VtDocumentMetadata
        title={t('documentTitle', { brand: BRAND_CONFIG.name })}
        description={t('documentDescription', { brand: BRAND_CONFIG.name })}
      />
    </>
  );
}

export function FleetLanguageProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <VtLanguageProvider resources={fleetResources}>
      <FleetDocumentPresentation />
      {children}
    </VtLanguageProvider>
  );
}
