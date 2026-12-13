'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { PageHeading, usePlatformStaff } from '@/components/platform-shell';
import { DocumentReview } from '@/components/document-review-form';
import { isDocumentId, isDocumentKind } from '@/lib/document-reviews';

export default function DocumentReviewPage() {
  const { kind, id } = useParams<{ kind: string; id: string }>();
  const staff = usePlatformStaff();
  if (!isDocumentKind(kind) || !isDocumentId(id))
    return (
      <>
        <PageHeading
          eyebrow="Document Review"
          title="Invalid document reference"
          description="Open a current submission from the review queue."
        />
        <Link href="/document-reviews">Return to Document Review</Link>
      </>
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
