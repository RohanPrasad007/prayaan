'use client';
import {
  FeedbackPanel,
  type FeedbackRequest,
} from '@vt/ui/components/feedback-panel';
import { useSearchParams } from 'next/navigation';
import { vtFetch } from '@/lib/api-client';
import { useWorkspace } from '@/features/workspace/workspace-context';
const request: FeedbackRequest = async <T,>(path: string, body?: object) =>
  (
    await vtFetch<T>(`/api/v1${path}`, {
      ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}),
    })
  ).data;
export default function FeedbackPage() {
  const { activeBusinessId, currentUser } = useWorkspace(),
    params = useSearchParams();
  const from = params.get('from') ?? '/profile';
  if (!activeBusinessId || !currentUser.userId) return null;
  return (
    <div className="px-4 py-8">
      <FeedbackPanel
        key={`${currentUser.userId}:${activeBusinessId}`}
        businessId={activeBusinessId}
        request={request}
        contextPath={/^\/[a-zA-Z0-9_\-/()[\]]*$/.test(from) ? from : '/profile'}
      />
    </div>
  );
}
