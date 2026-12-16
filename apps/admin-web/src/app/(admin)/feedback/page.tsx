'use client';
import {
  FeedbackPanel,
  type FeedbackRequest,
} from '@vt/ui/components/feedback-panel';
import { platformFetch } from '@/lib/platform';
import { usePlatformStaff } from '@/components/platform-shell';
const request: FeedbackRequest = async <T,>(path: string, body?: object) =>
  (
    await platformFetch<{ data: T }>(
      path.replace(/^\/platform/, ''),
      body ? { method: 'POST', body: JSON.stringify(body) } : {},
    )
  ).data;
export default function FeedbackPage() {
  const staff = usePlatformStaff();
  return <FeedbackPanel key={staff.userId} admin request={request} />;
}
