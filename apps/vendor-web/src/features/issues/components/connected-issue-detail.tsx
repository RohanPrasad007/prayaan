'use client';

import { use, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/features/auth/auth-context';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { vendorQueryKeys } from '@/features/query/keys';
import { isValidUuid } from '@/lib/api-client';
import { orderDisputeApiService } from '@/services/api/order-dispute-api.service';

export function ConnectedIssueDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { user, status } = useAuth();
  const { activeBusinessId } = useWorkspace();
  const queryClient = useQueryClient();
  const businessId = isValidUuid(activeBusinessId)
    ? activeBusinessId
    : isValidUuid(user?.business?.id)
      ? (user?.business?.id ?? '')
      : '';
  const key = vendorQueryKeys.dispute(user?.id ?? '', businessId, id);
  const detail = useQuery({
    queryKey: key,
    queryFn: () => orderDisputeApiService.detail(id),
    enabled:
      status === 'authenticated' && Boolean(user?.id && businessId && id),
    refetchOnMount: 'always',
  });
  const [message, setMessage] = useState('');
  const reply = useMutation({
    mutationFn: () =>
      orderDisputeApiService.reply(id, { businessId, message: message.trim() }),
    onSuccess: () => {
      setMessage('');
      void queryClient.invalidateQueries({ queryKey: key });
    },
  });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (message.trim().length < 2 || reply.isPending) return;
    reply.mutate();
  };

  if (!businessId)
    return (
      <p role="alert" className="p-8">
        Select an active business to view this order issue.
      </p>
    );
  if (detail.isPending && detail.isFetching)
    return <p className="p-8">Loading order issue…</p>;
  const notFound =
    detail.error &&
    typeof detail.error === 'object' &&
    'status' in detail.error &&
    detail.error.status === 404;
  if (notFound)
    return (
      <p className="p-8">
        Order issue not found. <Link href="/issues">View all issues</Link>
      </p>
    );
  if (detail.isError)
    return (
      <p role="alert" className="p-8">
        Could not load order issue.{' '}
        <Button onClick={() => void detail.refetch()}>Retry</Button>
      </p>
    );
  if (!detail.data) return null;
  const issue = detail.data;
  if (
    issue.buyer_business_id !== businessId &&
    issue.seller_business_id !== businessId
  ) {
    return (
      <p className="p-8">
        Order issue not found for this business.{' '}
        <Link href="/issues">View all issues</Link>
      </p>
    );
  }

  return (
    <main className="container mx-auto max-w-4xl space-y-6 px-4 py-8">
      <nav className="text-sm">
        <Link href="/issues" className="text-[#104426] hover:underline">
          ← All order issues
        </Link>
      </nav>
      <header className="space-y-2 rounded-lg border border-[#D7E4DC] bg-white p-5">
        <p className="font-mono text-xs text-[#526A5B] uppercase">
          {issue.category.replaceAll('_', ' ')} ·{' '}
          {issue.status.replaceAll('_', ' ')}
        </p>
        <h1 className="font-space text-2xl font-bold text-[#112218]">
          {issue.title}
        </h1>
        <p className="text-sm text-[#475D50]">{issue.description}</p>
        <p className="text-xs text-[#475D50]">
          Order:{' '}
          <Link
            href={`/orders/${issue.order_id}`}
            className="text-[#104426] hover:underline"
          >
            {issue.order_public_ref || issue.order_id}
          </Link>
        </p>
        <p className="text-xs text-[#475D50]">
          Requested outcome: {issue.desired_outcome.replaceAll('_', ' ')}. This
          record does not change payment or settlement.
        </p>
        <p className="text-xs text-[#475D50]">
          Initial triage target:{' '}
          {new Date(issue.triage_due_at).toLocaleString('en-IN')}.
        </p>
      </header>
      <section aria-label="Issue discussion" className="space-y-3">
        <h2 className="font-space text-lg font-bold">Discussion</h2>
        {issue.updates.length === 0 && (
          <p className="text-sm text-[#475D50]">No replies yet.</p>
        )}
        <ol className="space-y-2">
          {issue.updates.map((update) => (
            <li
              key={update.id}
              className="rounded-lg border border-[#D7E4DC] bg-white p-4"
            >
              <p className="text-xs text-[#526A5B]">
                {update.author_business_id === businessId
                  ? 'Your business'
                  : 'Other party'}{' '}
                · {new Date(update.created_at).toLocaleString('en-IN')}
              </p>
              <p className="mt-1 text-sm whitespace-pre-wrap text-[#112218]">
                {update.message}
              </p>
            </li>
          ))}
        </ol>
      </section>
      {['OPEN', 'UNDER_REVIEW'].includes(issue.status) && (
        <form
          onSubmit={submit}
          className="space-y-3 rounded-lg border border-[#D7E4DC] bg-white p-5"
        >
          <label className="block text-sm font-medium">
            Reply
            <Textarea
              className="mt-1"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              minLength={2}
              maxLength={4000}
              required
            />
          </label>
          {reply.isError && (
            <p role="alert" className="text-sm text-red-700">
              {reply.error instanceof Error
                ? reply.error.message
                : 'Could not send reply.'}
            </p>
          )}
          <Button
            type="submit"
            disabled={reply.isPending || message.trim().length < 2}
          >
            {reply.isPending ? 'Sending…' : 'Send reply'}
          </Button>
        </form>
      )}
    </main>
  );
}
