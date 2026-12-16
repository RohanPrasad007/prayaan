'use client';
import {
  VtLanguageProvider,
  VtDocumentLanguage,
  VtDocumentMetadata,
  useVtNamespace,
} from '@vt/i18n/react';
import { usePathname } from 'next/navigation';
import { adminResources } from '@/i18n/resources';
import { BRAND_NAME } from '@/config/brand';

function AdminDocumentPresentation() {
  const path = usePathname();
  const { t } = useVtNamespace('vtAdminShell');
  return (
    <>
      <VtDocumentMetadata
        title={t('documentTitle', { brand: BRAND_NAME })}
        description={t('documentDescription', { brand: BRAND_NAME })}
        resetKey={path ?? undefined}
      />
      <VtDocumentLanguage />
    </>
  );
}
export function AdminLanguageProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <VtLanguageProvider resources={adminResources}>
      <AdminDocumentPresentation />
      {children}
    </VtLanguageProvider>
  );
}
