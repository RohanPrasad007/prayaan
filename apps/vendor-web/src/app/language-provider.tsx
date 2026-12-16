'use client';
import type { ReactNode } from 'react';
import { Globe2 } from 'lucide-react';
import { languageNames } from '@vt/i18n';
import {
  VtLanguageProvider,
  VtDocumentLanguage,
  VtDocumentMetadata,
  useVtLanguage,
  useOptionalVtLanguage,
} from '@vt/i18n/react';
import { LanguageSelector } from '@vt/ui/components/language-selector';
import { BRAND_CONFIG } from '@/config/brand';
import { workflowResources } from '@/i18n/workflows';

const descriptions = {
  en: 'Wholesale marketplace and freight coordination',
  hi: 'थोक बाज़ार और माल परिवहन समन्वय',
  kn: 'ಸಗಟು ಮಾರುಕಟ್ಟೆ ಮತ್ತು ಸರಕು ಸಾಗಣೆ ಸಮನ್ವಯ',
};
function DocumentPresentation() {
  const { language } = useVtLanguage();
  return (
    <>
      <VtDocumentLanguage />
      <VtDocumentMetadata
        title={`${BRAND_CONFIG.name} — ${descriptions[language]}`}
        description={descriptions[language]}
      />
    </>
  );
}
export function VendorLanguageProvider({ children }: { children: ReactNode }) {
  return (
    <VtLanguageProvider resources={workflowResources}>
      <DocumentPresentation />
      {children}
    </VtLanguageProvider>
  );
}
/** Header placement only: keep the single root preference and hydration guard.
 * Mobile uses a transparent native control over a globe. Hiding only its text
 * colour leaves Chromium's selected option visible; the wrapper owns its focus ring.
 * Standalone previews do not create a preference store.
 */
export function VendorLanguageControls() {
  const { hydrated, language } = useOptionalVtLanguage();
  if (!hydrated) return null;
  return (
    <div
      title={languageNames[language]}
      className="relative shrink-0 text-white [&_[data-slot=native-select-icon]]:hidden [&_[data-slot=native-select-icon]]:text-white [&_[data-slot=native-select-icon]]:opacity-80 sm:[&_[data-slot=native-select-icon]]:block [&_[data-slot=native-select-wrapper]]:mt-0 [&_[data-slot=native-select-wrapper]]:rounded-md [&_[data-slot=native-select-wrapper]]:border [&_[data-slot=native-select-wrapper]]:border-white/30 [&_[data-slot=native-select-wrapper]]:bg-white/10 [&_[data-slot=native-select-wrapper]]:focus-within:ring-2 [&_[data-slot=native-select-wrapper]]:focus-within:ring-white/70 [&_[data-slot=native-select-wrapper]]:hover:bg-white/20 [&_[role=alert]]:fixed [&_[role=alert]]:inset-x-3 [&_[role=alert]]:top-20 [&_[role=alert]]:z-50 [&_[role=alert]]:mt-2 [&_[role=alert]]:w-auto [&_[role=alert]]:rounded-lg [&_[role=alert]]:border [&_[role=alert]]:border-destructive/30 [&_[role=alert]]:bg-card [&_[role=alert]]:p-3 [&_[role=alert]]:text-destructive [&_[role=alert]]:shadow-md sm:[&_[role=alert]]:absolute sm:[&_[role=alert]]:top-full sm:[&_[role=alert]]:right-0 sm:[&_[role=alert]]:left-auto sm:[&_[role=alert]]:w-64 sm:[&_[role=alert]]:max-w-[calc(100vw-2rem)] [&_label]:sr-only [&_select]:h-11 [&_select]:w-11 [&_select]:cursor-pointer [&_select]:border-0 [&_select]:bg-transparent [&_select]:px-0 [&_select]:text-white [&_select]:opacity-0 [&_select]:shadow-none [&_select]:focus-visible:border-white [&_select]:focus-visible:ring-white/70 sm:[&_select]:w-auto sm:[&_select]:min-w-26 sm:[&_select]:pr-9 sm:[&_select]:pl-3 sm:[&_select]:text-white sm:[&_select]:opacity-100"
    >
      <LanguageSelector />
      <Globe2
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 sm:hidden"
      />
    </div>
  );
}
