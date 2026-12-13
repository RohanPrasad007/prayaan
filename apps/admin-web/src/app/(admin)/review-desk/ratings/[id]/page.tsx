'use client';
import { useParams } from 'next/navigation';
import { WorkspaceReview } from '@/components/workspace-review';
export default function Page() {
  const { id } = useParams<{ id: string }>();
  return <WorkspaceReview key={id} kind="ratings" />;
}
