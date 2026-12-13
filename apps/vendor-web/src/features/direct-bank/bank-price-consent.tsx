'use client';
import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { checkoutMoney } from '@/features/checkout/price-format';
import { bankService } from './service';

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
      aria-label="Direct-bank freight approval"
      className="flex flex-col gap-2 rounded border p-3"
    >
      <h3 className="font-semibold">
        Approve freight before bank instructions
      </h3>
      <p>
        Accept the current goods and freight price before creating bank
        instructions. This records price consent only; no money is moved, no
        demo advance is created and Fleet release still requires confirmed goods
        credit. Platform pilot pricing is not a surveyed carrier quote.
      </p>
      <Button
        variant="outline"
        disabled={busy || query.isFetching}
        onClick={() => void refresh()}
      >
        Refresh bank-order pricing
      </Button>
      {query.isPending ? (
        <p role="status">Loading current bank-order price…</p>
      ) : query.isError ? (
        <p role="alert">{query.error.message}</p>
      ) : (
        p && (
          <p>
            Goods {checkoutMoney(p.goodsSubtotalMinor)} + Freight{' '}
            {checkoutMoney(p.freightTotalMinor)} = Total{' '}
            {checkoutMoney(p.totalMinor)} · Order version {p.orderVersion}
          </p>
        )
      )}
      {ready ? (
        <p role="status">
          Current freight accepted. Request current instructions and review
          their exact beneficiaries before transferring.
        </p>
      ) : (
        <>
          {!complete && !query.isPending && !query.isError && (
            <p role="alert">
              Current prices are incomplete. Refresh the order and calculate
              freight before bank instructions.
            </p>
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
            I approve this exact order version, total and freight prices for
            direct-bank records.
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
            Accept freight for direct-bank records
          </Button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {uncertain && (
        <p>
          Outcome unconfirmed. Refresh and inspect current prices before another
          acceptance. Do not create a second transfer.
        </p>
      )}
    </section>
  );
}
