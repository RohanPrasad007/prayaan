'use client';
import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { checkoutMoney } from '@/features/checkout/price-format';
import { bankService } from './service';
import {
  useWorkflowError,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

export function BankPriceConsent({
  viewer,
  businessId,
  orderId,
  cargoIds,
  onReady,
  onSaved,
}: {
  viewer: string;
  businessId: string;
  orderId: string;
  cargoIds: string[];
  onReady: (ready: boolean) => void;
  onSaved: () => Promise<void>;
}) {
  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

  const query = useQuery({
    queryKey: ['vendor', 'bank-price', viewer, businessId, orderId],
    queryFn: () => bankService.price(orderId),
    retry: false,
    gcTime: 0,
  });
  const [approved, setApproved] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [uncertain, setUncertain] = useState(false);
  const life = useRef({ active: true, busy: false });
  useEffect(() => {
    const current = life.current;
    current.active = true;
    return () => {
      current.active = false;
    };
  }, []);
  const p = query.data,
    fingerprint = JSON.stringify(p);
  const complete = Boolean(
    p &&
    p.status === 'PLACED' &&
    p.missingFreightConsignmentIds.length === 0 &&
    p.freightByConsignment.length === cargoIds.length &&
    cargoIds.length > 0 &&
    new Set(p.freightByConsignment.map((f) => f.consignmentId)).size ===
      cargoIds.length &&
    p.freightByConsignment.every(
      (f) =>
        cargoIds.includes(f.consignmentId) &&
        f.estimateId &&
        f.amountMinor &&
        f.state !== 'UNKNOWN',
    ),
  );
  const ready =
    complete && p!.freightByConsignment.every((f) => f.state === 'ACCEPTED');
  useEffect(
    () =>
      onReady(
        Boolean(ready && !query.isFetching && !query.isError && !uncertain),
      ),
    [ready, query.isFetching, query.isError, uncertain, onReady],
  );
  async function refresh() {
    if (life.current.busy) return;
    const r = await query.refetch();
    if (!life.current.active) return;
    setApproved('');
    if (r.error) setError(r.error.message);
    else {
      setError('');
      setUncertain(false);
    }
  }
  async function accept() {
    const current = life.current;
    if (
      current.busy ||
      !p ||
      !complete ||
      ready ||
      query.isFetching ||
      query.isError ||
      uncertain ||
      approved !== fingerprint
    )
      return;
    current.busy = true;
    setBusy(true);
    setError('');
    try {
      await bankService.acceptPrice(businessId, p, () => current.active);
      if (!current.active) return;
      const r = await query.refetch();
      if (!current.active) return;
      if (
        r.error ||
        !r.data ||
        r.data.freightByConsignment.some((f) => f.state !== 'ACCEPTED')
      )
        throw Error(
          'Freight acceptance readback is unconfirmed. Refresh before requesting bank instructions.',
        );
      await onSaved();
    } catch (e) {
      if (current.active) {
        setError((e as Error).message);
        setUncertain(true);
      }
    } finally {
      current.busy = false;
      if (current.active) setBusy(false);
    }
  }
  return (
    <section
      aria-label={vt('m5117d9206aec')}
      className="flex flex-col gap-2 rounded border p-3"
    >
      <h3 className="font-semibold">{vt('mb3f9eca053c9')}</h3>
      <p>{vt('med0d089551e7')}</p>
      <Button
        variant="outline"
        disabled={busy || query.isFetching}
        onClick={() => void refresh()}
      >
        {vt('mfdf759cc7ce8')}
      </Button>
      {query.isPending ? (
        <p role="status">{vt('m4e8b10d6ec88')}</p>
      ) : query.isError ? (
        <p role="alert">{workflowError(query.error.message)}</p>
      ) : (
        p && (
          <p>
            {vt('m36574fcce392')} {checkoutMoney(p.goodsSubtotalMinor)}{' '}
            {vt('m373508a8f0fb')} {checkoutMoney(p.freightTotalMinor)}{' '}
            {vt('ma334687ee1f3')} {checkoutMoney(p.totalMinor)}{' '}
            {vt('m8ca1de10cce1')} {p.orderVersion}
          </p>
        )
      )}
      {ready ? (
        <p role="status">{vt('m6c886a617205')}</p>
      ) : (
        <>
          {!complete && !query.isPending && !query.isError && (
            <p role="alert">{vt('m807e2437888a')}</p>
          )}
          <label className="flex gap-2">
            <input
              type="checkbox"
              checked={approved === fingerprint}
              disabled={
                !complete ||
                busy ||
                uncertain ||
                query.isFetching ||
                query.isError
              }
              onChange={(e) => setApproved(e.target.checked ? fingerprint : '')}
            />
            {vt('m19463212b0ea')}
          </label>
          <Button
            disabled={
              !complete ||
              busy ||
              uncertain ||
              query.isFetching ||
              query.isError ||
              approved !== fingerprint
            }
            onClick={() => void accept()}
          >
            {vt('m4e9ae3cadce4')}
          </Button>
        </>
      )}
      {error && <p role="alert">{workflowError(error)}</p>}
      {uncertain && <p>{vt('mf3bc840bc54d')}</p>}
    </section>
  );
}
