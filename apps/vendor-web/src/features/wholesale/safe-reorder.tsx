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
export function SafeReorder({
  orderId,
  buyerBusinessId,
  label = 'Review reorder',
}: {
  orderId: string;
  buyerBusinessId: string;
  label?: string;
}) {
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
      label={label}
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
        {label}
      </Button>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Review a new catalogue reorder</DialogTitle>
        </DialogHeader>
        <p>
          This is new cart intent, not a stock or price reservation. Historical
          negotiated offers, expiry, freight and destination are not reused.
          Confirm a current saved delivery gate and current freight/price again
          at checkout. Matching lots already in the cart are replaced with these
          quantities, not added twice.
        </p>
        <Button
          type="button"
          variant="outline"
          disabled={busy || query.isFetching}
          onClick={() => {
            setApproved('');
            void query.refetch();
          }}
        >
          Refresh reorder preview
        </Button>
        {query.isPending ? (
          <p role="status">Checking all current listings…</p>
        ) : query.isError ? (
          <p role="alert">{query.error.message}</p>
        ) : (
          query.data?.lines.map((line) => (
            <article
              key={line.lotId}
              className="flex flex-col gap-2 rounded border p-3"
            >
              <h3 className="font-semibold">{line.title}</h3>
              <p>
                Seller: {line.sellerId} · Requested {line.quantity} {line.unit}
              </p>
              <p>
                Historical unit price:{' '}
                {line.previousPrice === null
                  ? 'Mixed historical terms'
                  : checkoutMoney(line.previousPrice)}{' '}
                · Current catalogue price:{' '}
                {line.currentPrice === null
                  ? 'Unavailable'
                  : checkoutMoney(line.currentPrice)}
              </p>
              <SaleUnitDetails
                unit={line.unit}
                unitsPerPack={line.previousPack}
                quantity={line.quantity}
                historical
              />
              <p>
                Current pack declaration: {line.currentPack ?? 'Unknown'} ·
                Listing version {line.version ?? 'Unavailable'}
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
                <p>
                  Current listing matches the historical unit/price/pack and
                  requested quantity checks.
                </p>
              )}
              <Link href={`/catalogue/${line.lotId}`} className="underline">
                Review current listing and choose new terms
              </Link>
            </article>
          ))
        )}
        {blocked && !query.isPending && (
          <p>
            Changed or unavailable lines cannot be silently copied. The atomic
            reorder applies every line or none; review current listings to
            choose new terms.
          </p>
        )}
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
          I approve these current catalogue quantities and terms for the
          selected Buyer business; no historical offer, freight or destination
          is being accepted.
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
          {busy ? 'Checking cart readback…' : 'Create reviewed cart intent'}
        </Button>
        {error && <p role="alert">{error}</p>}
        {reviewCart && (
          <Link href="/cart" className="underline">
            Open and review the cart before another attempt
          </Link>
        )}
      </DialogContent>
    </Dialog>
  );
}
