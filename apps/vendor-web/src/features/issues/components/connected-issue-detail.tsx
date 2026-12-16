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
import {
  useWorkflowError,
  useWorkflowLocale,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

export function ConnectedIssueDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const workflowError = useWorkflowError();

  const workflowLocale = useWorkflowLocale();

  const vt = useWorkflowMessages();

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
        {vt('m6ff5b6b2a3d9')}
      </p>
    );
  if (detail.isPending && detail.isFetching)
    return <p className="p-8">{vt('maccca50b9bbf')}</p>;
  const notFound =
    detail.error &&
    typeof detail.error === 'object' &&
    'status' in detail.error &&
    detail.error.status === 404;
  if (notFound)
    return (
      <p className="p-8">
        {vt('md0c0b3744f9d')} <Link href="/issues">{vt('m86e7262935e1')}</Link>
      </p>
    );
  if (detail.isError)
    return (
      <p role="alert" className="p-8">
        {vt('m125d2f759bac')}{' '}
        <Button onClick={() => void detail.refetch()}>
          {vt('m942087cc2d41')}
        </Button>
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
        {vt('m7cf00dd013f7')} <Link href="/issues">{vt('m86e7262935e1')}</Link>
      </p>
    );
  }

  return (
    <main className="container mx-auto max-w-4xl space-y-6 px-4 py-8">
      <nav className="text-sm">
        <Link href="/issues" className="text-[#104426] hover:underline">
          {vt('m1d615ccbe7c0')}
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
          {vt('m40d6ecf00dc3')}{' '}
          <Link
            href={`/orders/${issue.order_id}`}
            className="text-[#104426] hover:underline"
          >
            {issue.order_public_ref || issue.order_id}
          </Link>
        </p>
        <p className="text-xs text-[#475D50]">
          {vt('ma86e469f5f96')} {issue.desired_outcome.replaceAll('_', ' ')}
          {vt('maa1c5aded8c0')}
        </p>
        <p className="text-xs text-[#475D50]">
          {vt('m84be4b5db071')}{' '}
          {new Date(issue.triage_due_at).toLocaleString(workflowLocale)}.
        </p>
      </header>
      <section aria-label={vt('md411c720ab41')} className="space-y-3">
        <h2 className="font-space text-lg font-bold">{vt('m5eb6cf647d2c')}</h2>
        {issue.updates.length === 0 && (
          <p className="text-sm text-[#475D50]">{vt('mfdd235bc4b58')}</p>
        )}
        <ol className="space-y-2">
          {issue.updates.map((update) => (
            <li
              key={update.id}
              className="rounded-lg border border-[#D7E4DC] bg-white p-4"
            >
              <p className="text-xs text-[#526A5B]">
                {update.author_business_id === businessId
                  ? vt('m380895020556')
                  : vt('mc8a7f6870636')}{' '}
                · {new Date(update.created_at).toLocaleString(workflowLocale)}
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
            {vt('mc253f451bdd5')}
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
                ? workflowError(reply.error)
                : vt('mc1f649b78750')}
            </p>
          )}
          <Button
            type="submit"
            disabled={reply.isPending || message.trim().length < 2}
          >
            {reply.isPending ? vt('mb8ed5279e897') : vt('m625aafc3a9bd')}
          </Button>
        </form>
      )}
    </main>
  );
}
