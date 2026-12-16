'use client';
import {
  FeedbackPanel,
  type FeedbackRequest,
} from '@vt/ui/components/feedback-panel';
import { useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { httpClient } from '@/api/client/httpClient';
const request: FeedbackRequest = <T,>(path: string, body?: object) =>
  httpClient.request<T>(
    `/api/v1${path}`,
    body ? { method: 'POST', body: JSON.stringify(body) } : {},
  );
export default function FeedbackPage() {
  const { session } = useAuth(),
    businessId = apiOwnerRepository.getActiveBusinessId(),
    params = useSearchParams();
  const userId = session?.user?.userId ?? session?.userId ?? '',
    from = params.get('from') ?? '/profile';
  if (!userId || !businessId) return null;
  return (
    <FeedbackPanel
      key={`${userId}:${businessId}`}
      businessId={businessId}
      request={request}
      contextPath={/^\/[a-zA-Z0-9_\-/()[\]]*$/.test(from) ? from : '/profile'}
    />
  );
}
