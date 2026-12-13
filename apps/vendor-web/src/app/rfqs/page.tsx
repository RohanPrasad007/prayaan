'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/auth-context';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { vendorQueryKeys } from '@/features/query/keys';
import { CreateRFQDialog } from '@/features/rfq/components/create-rfq-dialog';
import { RFQCard } from '@/features/rfq/components/rfq-card';
import { negotiationService } from '@/services';

export default function RFQsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, status } = useAuth();
  const { activeBusinessId, hasCapability } = useWorkspace();
  const businessId = activeBusinessId || user?.business?.id || '';
  const key = vendorQueryKeys.rfqs(user?.id ?? '', businessId);
  const rfqs = useQuery({
    queryKey: key,
    queryFn: () => negotiationService.getRFQs(businessId),
    enabled: status === 'authenticated' && Boolean(user?.id && businessId),
  });

  return (
    <main className="container mx-auto max-w-6xl space-y-5 px-4 py-6">
      <nav aria-label="Breadcrumb" className="text-xs text-[#526A5B]">
        <Link href="/negotiations" className="hover:underline">
          Trade Chat
        </Link>{' '}
        / RFQs
      </nav>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-space text-2xl font-bold">
            Requests for quotation
          </h1>
          <p className="text-sm text-[#475D50]">
            Open requests and requests from your selected business.
          </p>
        </div>
        {hasCapability('BUYER') && (
          <CreateRFQDialog
            onRFQCreated={() =>
              void queryClient.invalidateQueries({ queryKey: key })
            }
          />
        )}
      </div>
      {rfqs.isPending ? (
        <p role="status" className="text-sm">
          Loading RFQs…
        </p>
      ) : rfqs.isError ? (
        <div
          role="alert"
          className="space-y-2 rounded border border-red-300 p-4 text-sm"
        >
          <p>RFQs could not be loaded: {rfqs.error.message}</p>
          <Button variant="outline" onClick={() => void rfqs.refetch()}>
            Retry
          </Button>
        </div>
      ) : rfqs.data.length === 0 ? (
        <p className="rounded border border-[#D7E4DC] p-6 text-sm">
          No RFQs available for this business.
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rfqs.data.map((rfq) => (
            <RFQCard
              key={rfq.id}
              rfq={rfq}
              onSelect={(id) => router.push(`/rfqs/${id}`)}
            />
          ))}
        </div>
      )}
    </main>
  );
}
