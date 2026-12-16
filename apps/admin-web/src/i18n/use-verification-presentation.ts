'use client';
import { useVtNamespace } from '@vt/i18n/react';
import { isDocumentType } from './verification';
import { useRecordPresentation } from './use-record-presentation';
export function useVerificationPresentation() {
  const { t, language } = useVtNamespace('vtAdminVerification');
  const presentation = useRecordPresentation();
  return {
    t,
    language,
    date: presentation.date,
    number: presentation.number,
    status: presentation.status,
    documentLabel: (code: string) =>
      isDocumentType(code)
        ? t(`documents.${code}`)
        : t('unknownDocument', { code }),
    documentStatus: (doc: {
      uploaded: boolean;
      current: boolean;
      reviewDecision: string | null;
    }) =>
      t(
        `docState.${!doc.uploaded ? 'missing' : doc.current ? 'reviewed' : doc.reviewDecision === 'REJECTED' ? 'rejected' : doc.reviewDecision === 'SUSPECTED_FORGERY' ? 'independent' : doc.reviewDecision === 'MANUALLY_REVIEWED' ? 'expired' : 'needs'}`,
      ),
  };
}
