'use client';

import { ConnectedIssueDetail } from '@/features/issues/components/connected-issue-detail';

interface IssueDetailPageProps {
  params: Promise<{ id: string }>;
}

export default function IssueDetailPage({ params }: IssueDetailPageProps) {
  return <ConnectedIssueDetail params={params} />;
}
