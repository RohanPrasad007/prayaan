'use client';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { reviewReturn } from '@/lib/review-navigation';
import { PageHeading, usePlatformStaff } from '@/components/platform-shell';
import { DocumentReview } from '@/components/document-review-form';
import { isDocumentId, isDocumentKind } from '@/lib/document-reviews';
import { useVtNamespace } from '@vt/i18n/react';
import { indianLocales } from '@vt/i18n';

export default function DocumentReviewPage() {
  const { t, language } = useVtNamespace('vtAdminDocumentReview');
  const { t: verificationText } = useVtNamespace('vtAdminVerification');
  const { kind, id } = useParams<{ kind: string; id: string }>();
  const navigation = useSearchParams();
  const queueReturn = reviewReturn(
    navigation.get('returnTo'),
    '/document-reviews',
  );
  const staff = usePlatformStaff();
  if (!isDocumentKind(kind) || !isDocumentId(id))
    return (
      <div lang={indianLocales[language]}>
        <PageHeading
          eyebrow={verificationText('documentTitle')}
          title={t('invalidTitle')}
          description={t('invalidHelp')}
        />
        <Link
          className="text-forest inline-flex min-h-11 items-center font-semibold underline"
          href={queueReturn}
        >
          {t('invalidReturn')}
        </Link>
      </div>
    );
  return (
    <DocumentReview
      key={`${staff.userId}:${kind}:${id}`}
      kind={kind}
      id={id}
      actor={staff.userId}
    />
  );
}
