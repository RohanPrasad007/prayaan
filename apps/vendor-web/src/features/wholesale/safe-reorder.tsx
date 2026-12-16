'use client';
import { requiresMutationReconciliation } from '@vt/api-contract/mutation-outcome';
import { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@/lib/api-client';
import { useAuth } from '@/features/auth/auth-context';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { vendorQueryKeys } from '@/features/query/keys';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { checkoutMoney } from '@/features/checkout/price-format';
import { reorderService } from './reorder-service';
import { SaleUnitDetails } from './sale-unit-details';
import {
  useWorkflowError,
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

export function SafeReorder({
  orderId,
  buyerBusinessId,
  label = 'Review reorder',
}: {
  orderId: string;
  buyerBusinessId: string;
  label?: string;
}) {
  const workflowText = useWorkflowPresentation();

  const { user, status } = useAuth(),
    { activeBusinessId, activeWorkspace } = useWorkspace();
  if (
    status !== 'authenticated' ||
    !user?.id ||
    activeBusinessId !== buyerBusinessId ||
    activeWorkspace !== 'BUYER'
  )
    return null;
  return (
    <ReorderDialog
      key={`${user.id}:${buyerBusinessId}:${orderId}`}
      orderId={orderId}
      businessId={buyerBusinessId}
      viewer={user.id}
      label={workflowText(label)}
    />
  );
}
function ReorderDialog({
  orderId,
  businessId,
  viewer,
  label,
}: {
  orderId: string;
  businessId: string;
  viewer: string;
  label: string;
}) {
  const workflowText = useWorkflowPresentation();

  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

  const id = useId(),
    router = useRouter(),
    client = useQueryClient();
  const [open, setOpen] = useState(false),
    [approved, setApproved] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [reviewCart, setReviewCart] = useState(false);
  const running = useRef(false),
    lifetime = useRef({ active: true });
  useEffect(() => {
    const current = lifetime.current;
    current.active = true;
    return () => {
      current.active = false;
    };
  }, []);
  const query = useQuery({
    queryKey: ['reorder-preview', viewer, businessId, orderId],
    queryFn: () => reorderService.preview(orderId, businessId),
    enabled: open,
    retry: false,
    staleTime: 0,
  });
  const blocked =
    !query.data ||
    query.isError ||
    query.isFetching ||
    query.data.lines.some((l) => l.issues.length > 0);
  const apply = async () => {
    if (
      running.current ||
      blocked ||
      !query.data ||
      approved !== query.data.fingerprint ||
      reviewCart
    )
      return;
    running.current = true;
    setBusy(true);
    setError('');
    try {
      const cart = await reorderService.apply(query.data);
      if (!lifetime.current.active) return;
      client.setQueryData(vendorQueryKeys.cart(viewer, businessId), cart);
      router.push('/cart');
      setOpen(false);
    } catch (e) {
      if (lifetime.current.active) {
        setError(
          e instanceof Error ? e.message : 'Reorder could not be confirmed.',
        );
        setApproved('');
        setReviewCart(
          requiresMutationReconciliation(e) ||
            !(e instanceof ApiError && e.status < 500 && e.status !== 408),
        );
        await query.refetch();
      }
    } finally {
      running.current = false;
      if (lifetime.current.active) setBusy(false);
    }
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (running.current) return;
        setOpen(value);
        setApproved('');
        setError('');
        setReviewCart(false);
      }}
    >
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => {
          setApproved('');
          setError('');
          setReviewCart(false);
          setOpen(true);
        }}
      >
        {workflowText(label)}
      </Button>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{vt('m85e6105a8d37')}</DialogTitle>
        </DialogHeader>
        <p>{vt('ma6eac4a0025f')}</p>
        <Button
          type="button"
          variant="outline"
          disabled={busy || query.isFetching}
          onClick={() => {
            setApproved('');
            void query.refetch();
          }}
        >
          {vt('m992dbb15476c')}
        </Button>
        {query.isPending ? (
          <p role="status">{vt('m9a638528ad53')}</p>
        ) : query.isError ? (
          <p role="alert">{workflowError(query.error.message)}</p>
        ) : (
          query.data?.lines.map((line) => (
            <article
              key={line.lotId}
              className="flex flex-col gap-2 rounded border p-3"
            >
              <h3 className="font-semibold">{line.title}</h3>
              <p>
                {vt('m1666298837b9')} {line.sellerId} {vt('m30fe25d6f664')}{' '}
                {line.quantity} {line.unit}
              </p>
              <p>
                {vt('m9d4b8e283d40')}{' '}
                {line.previousPrice === null
                  ? vt('m8322facdaeb5')
                  : checkoutMoney(line.previousPrice)}{' '}
                {vt('m0857c4e7c8d6')}{' '}
                {line.currentPrice === null
                  ? vt('mca1844969742')
                  : checkoutMoney(line.currentPrice)}
              </p>
              <SaleUnitDetails
                unit={line.unit}
                unitsPerPack={line.previousPack}
                quantity={line.quantity}
                historical
              />
              <p>
                {vt('m6b1af003f754')} {line.currentPack ?? vt('mb764cdc0eab7')}{' '}
                {vt('m09eb03f168dc')} {line.version ?? vt('mca1844969742')}
              </p>
              {line.issues.length ? (
                <ul>
                  {line.issues.map((issue) => (
                    <li key={issue} className="text-destructive">
                      {issue}
                    </li>
                  ))}
                </ul>
              ) : (
                <p>{vt('m1406002c16aa')}</p>
              )}
              <Link href={`/catalogue/${line.lotId}`} className="underline">
                {vt('m19741c405c7a')}
              </Link>
            </article>
          ))
        )}
        {blocked && !query.isPending && <p>{vt('m95cf6c3a04fc')}</p>}
        <label htmlFor={id}>
          <input
            id={id}
            type="checkbox"
            disabled={blocked || busy || reviewCart}
            checked={Boolean(query.data && approved === query.data.fingerprint)}
            onChange={(e) =>
              setApproved(
                e.target.checked && query.data ? query.data.fingerprint : '',
              )
            }
          />{' '}
          {vt('m381bb4d990cb')}
        </label>
        <Button
          type="button"
          disabled={
            busy ||
            blocked ||
            reviewCart ||
            !query.data ||
            approved !== query.data.fingerprint
          }
          onClick={() => {
            void apply();
          }}
        >
          {busy ? vt('ma640ad47a1f7') : vt('ma695cfa167d8')}
        </Button>
        {error && <p role="alert">{workflowError(error)}</p>}
        {reviewCart && (
          <Link href="/cart" className="underline">
            {vt('m8b9f5c4b098f')}
          </Link>
        )}
      </DialogContent>
    </Dialog>
  );
}
