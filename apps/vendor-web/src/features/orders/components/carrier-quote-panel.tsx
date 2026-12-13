'use client';
import { requiresMutationReconciliation } from '@vt/api-contract/mutation-outcome';
import { BRAND_CONFIG } from '@/config/brand';
import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/auth-context';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { vendorQueryKeys } from '@/features/query/keys';
import { vtFetch, generateIdempotencyKey } from '@/lib/api-client';
import { paymentApiService } from '@/services/api/payment-api.service';
import { Button } from '@vt/ui/components/button';
import type { VendorPaymentReadiness } from '@vt/api-contract';
import { currentCheckoutConsent } from '@/features/checkout/payment-consent';
import { checkoutMoney } from '@/features/checkout/price-format';
import { AdvanceReviewDialog } from '@/features/payments/components/advance-review-dialog';
import {
  advanceReviewIssue,
  advanceReviewFingerprint,
} from '@/features/payments/advance-review';
import { orderApiService } from '@/services/api/order-api.service';
import type { OrderPaymentRecord, PaymentMethodType } from '@/types/payment';
import type { SimulatePaymentParams } from '@/types/service-contracts';
import { Alert, AlertDescription } from '@vt/ui/components/alert';

type Price = {
  id: string;
  consignment_id: string;
  amount_minor: string;
  accepted_at: string | null;
  expires_at?: string | null;
  superseded_at: string | null;
  source: string;
  distance_m?: number;
  route_duration_seconds?: number;
  pricing_snapshot?: {
    estimatedSeconds: number;
    shareBp: number;
    tier: { id: string; rateMinorPerKm: number; minimumMinor: number };
    tariffVersion: string;
    serviceMinutesPerStop: number;
    travelBufferBp: number;
  };
};
type Readiness = VendorPaymentReadiness;
const money = (minor: string | number) =>
  `₹${(Number(minor) / 100).toLocaleString('en-IN')}`;
interface CarrierQuotePanelProps {
  orderId: string;
  buyerBusinessId: string;
  consignmentIds: string[];
  onPaid: () => Promise<void>;
}
export function CarrierQuotePanel(props: CarrierQuotePanelProps) {
  const { user, status } = useAuth();
  const { activeBusinessId } = useWorkspace();
  const userId = status === 'authenticated' ? (user?.id ?? '') : '';
  const businessId = activeBusinessId || user?.business?.id || '';
  if (!userId || !businessId || businessId !== props.buyerBusinessId)
    return null;
  return (
    <ScopedCarrierQuotePanel
      key={`${userId}:${businessId}:${props.orderId}`}
      {...props}
      userId={userId}
      businessId={businessId}
    />
  );
}
function ScopedCarrierQuotePanel({
  orderId,
  consignmentIds,
  onPaid,
  userId,
  businessId,
}: CarrierQuotePanelProps & { userId: string; businessId: string }) {
  const client = useQueryClient();
  const lifetime = useRef({ active: true, busy: false });
  useEffect(() => {
    const life = lifetime.current;
    life.active = true;
    return () => {
      life.active = false;
    };
  }, []);
  const key = vendorQueryKeys.orderFreight(userId, businessId, orderId);
  const query = useQuery({
    queryKey: key,
    enabled: Boolean(userId && businessId && orderId),
    retry: false,
    queryFn: async () => {
      const [prices, readiness] = await Promise.all([
        vtFetch<Price[]>(`/api/v1/orders/${orderId}/freight-estimates`),
        vtFetch<Readiness>(`/api/v1/orders/${orderId}/payment-readiness`),
      ]);
      return {
        prices: prices.data.filter(
          (p) =>
            !p.superseded_at &&
            (p.source === 'PLATFORM_TARIFF' || p.accepted_at),
        ),
        readiness: readiness.data,
      };
    },
  });
  const prices = query.data?.prices ?? [];
  const readiness = query.data?.readiness ?? null;
  const [actionError, setError] = useState(''),
    [notice, setNotice] = useState('');
  const error = actionError || query.error?.message || '';
  const assertActive = () => {
    if (!lifetime.current.active)
      throw new Error(
        'Vendor account or order changed. Check the original action outcome before retrying.',
      );
  };
  const [advanceOpen, setAdvanceOpen] = useState(false),
    [attempt, setAttempt] = useState<{
      params: SimulatePaymentParams;
      summary: Readiness;
    } | null>(null),
    [receipt, setReceipt] = useState<OrderPaymentRecord | null>(null);
  let approvalError = '';
  if (readiness?.canPayAdvance) {
    try {
      approvalError = advanceReviewIssue(readiness);
      currentCheckoutConsent(readiness);
    } catch (e) {
      approvalError =
        e instanceof Error
          ? e.message
          : 'Reload the current order price before paying.';
    }
  }
  const mutation = useMutation({
    mutationKey: [...key, 'write'],
    retry: false,
    networkMode: 'always',
    mutationFn: async (action: () => Promise<void>) => {
      assertActive();
      await action();
      assertActive();
      await Promise.all([
        client.invalidateQueries({
          queryKey: vendorQueryKeys.order(userId, businessId, orderId),
          exact: true,
        }),
        client.invalidateQueries({
          queryKey: vendorQueryKeys.orders(userId, businessId),
          exact: true,
        }),
      ]);
      const refreshed = await query.refetch();
      assertActive();
      if (refreshed.error)
        throw new Error(
          `Action submitted, but current freight could not be refreshed: ${refreshed.error.message}. Refresh before repeating it.`,
        );
    },
  });
  const busy = mutation.isPending || query.isFetching;
  const run = async (action: () => Promise<void>) => {
    if (lifetime.current.busy || !userId || !businessId) return;
    lifetime.current.busy = true;
    setError('');
    setNotice('');
    try {
      await mutation.mutateAsync(action);
      return true;
    } catch (e) {
      if (lifetime.current.active)
        setError(e instanceof Error ? e.message : String(e));
      return false;
    } finally {
      lifetime.current.busy = false;
    }
  };
  const confirmAdvance = async (method: PaymentMethodType | undefined) => {
    const done = await run(async () => {
      if (!method)
        throw Error('Choose a demo payment method before confirming.');
      const fresh = await orderApiService.paymentReadiness(orderId);
      assertActive();
      if (fresh.orderId !== orderId)
        throw Error(
          'Readiness belongs to another order. Refresh before paying.',
        );
      if (!attempt && !receipt) {
        const issue = advanceReviewIssue(fresh);
        currentCheckoutConsent(fresh);
        if (
          issue ||
          advanceReviewFingerprint(fresh) !==
            advanceReviewFingerprint(readiness)
        ) {
          client.setQueryData(
            key,
            (old: { prices: Price[]; readiness: Readiness } | undefined) =>
              old ? { ...old, readiness: fresh } : old,
          );
          throw Error(
            issue ||
              'The current order price changed. Review the refreshed amounts and approve again before paying.',
          );
        }
      }
      let record = receipt;
      if (!record) {
        const params = attempt?.params ?? {
          orderId,
          method,
          checkoutConsent: currentCheckoutConsent(fresh),
        };
        if (!attempt) setAttempt({ params, summary: fresh });
        try {
          record = await paymentApiService.simulateOrderAdvancePayment(params);
        } catch (reason) {
          if (
            lifetime.current.active &&
            typeof (reason as { status?: number }).status === 'number' &&
            (reason as { status: number }).status >= 400 &&
            (reason as { status: number }).status < 500 &&
            !requiresMutationReconciliation(reason)
          ) {
            setAttempt(null);
            client.setQueryData(
              key,
              (old: { prices: Price[]; readiness: Readiness } | undefined) =>
                old ? { ...old, readiness: fresh } : old,
            );
          }
          throw reason;
        }
        assertActive();
        if (record.status !== 'simulated_success')
          throw Error(
            'The API did not confirm the simulated advance. Refresh before retrying.',
          );
        setReceipt(record);
      }
      await onPaid();
      assertActive();
    });
    if (done && lifetime.current.active) {
      setAdvanceOpen(false);
      setNotice('Simulated advance confirmed by the API. No real money moved.');
    }
  };
  const current = consignmentIds.map(
    (id) =>
      prices.find((p) => p.consignment_id === id && p.accepted_at) ||
      prices.find((p) => p.consignment_id === id),
  );
  const canAccept =
    !(readiness?.requiresCheckoutConsent && readiness.status === 'PLACED') &&
    current.length > 0 &&
    current.every(Boolean) &&
    current.some((p) => !p?.accepted_at);
  return (
    <section
      className="space-y-4 rounded-lg border border-[#D7E4DC] bg-white p-5"
      aria-label="Platform freight price"
    >
      <h2 className="font-space text-lg font-bold">
        {BRAND_CONFIG.name} calculated freight
      </h2>
      <p className="text-sm">
        {BRAND_CONFIG.name} calculates freight from road distance and the larger
        of your cargo’s weight or space share. Fleet Owners accept the displayed
        job price; they do not submit a bid.
      </p>
      <p className="text-sm">
        Listing packing supplies planning totals before the advance. Final
        measured weight, volume and staging remain separate. Changed packing
        requires a refreshed price and explicit reapproval; accepted prices do
        not silently change when another order joins. Delivery times are
        estimates.
      </p>
      <div className="flex flex-wrap gap-2">
        {current.some((p) => !p?.accepted_at) && (
          <Button
            disabled={busy || query.isError || !userId || !businessId}
            onClick={() =>
              void run(async () => {
                await vtFetch(`/api/v1/orders/${orderId}/platform-freight`, {
                  method: 'POST',
                  idempotencyKey: generateIdempotencyKey('platform_price'),
                  body: '{}',
                });
              })
            }
          >
            Calculate freight and time
          </Button>
        )}
        <Button
          variant="outline"
          disabled={busy || !userId || !businessId}
          onClick={() => {
            setError('');
            void query.refetch();
          }}
        >
          Refresh freight
        </Button>
      </div>
      {current.map((p, i) => (
        <div key={consignmentIds[i]} className="space-y-1 border-t pt-3">
          <p className="text-xs">Consignment {i + 1}</p>
          {!p ? (
            <p>Awaiting confirmed packing and a calculated platform price.</p>
          ) : (
            <>
              <p>
                <strong>{money(p.amount_minor)}</strong> ·{' '}
                {p.accepted_at
                  ? 'Accepted — fixed price'
                  : 'Awaiting your acceptance'}
              </p>
              {!p.accepted_at && p.expires_at && (
                <p className="text-xs">
                  Price valid until {new Date(p.expires_at).toLocaleString()}.
                  Recalculate if it expires before acceptance.
                </p>
              )}
              {p.pricing_snapshot ? (
                <>
                  <p>
                    {((p.distance_m ?? 0) / 1000).toFixed(1)} km road distance ·{' '}
                    {Math.ceil(p.pricing_snapshot.estimatedSeconds / 60)}{' '}
                    minutes estimated pickup-to-delivery time
                  </p>
                  <p>
                    {p.pricing_snapshot.tier.id} tariff ·{' '}
                    {(p.pricing_snapshot.shareBp / 100).toFixed(2)}% cargo share
                    · {money(p.pricing_snapshot.tier.rateMinorPerKm)}/km at full
                    capacity · minimum{' '}
                    {money(p.pricing_snapshot.tier.minimumMinor)}
                  </p>
                  <p className="text-xs">
                    Demo tariff. Includes{' '}
                    {p.pricing_snapshot.serviceMinutesPerStop} minutes per stop
                    and {p.pricing_snapshot.travelBufferBp / 100}% travel
                    buffer. Tolls and special services excluded. Road estimate
                    is not truck-certified; Fleet must check access and physical
                    fit.
                  </p>
                </>
              ) : (
                <p>
                  Previously accepted freight retained for this existing
                  booking.
                </p>
              )}
            </>
          )}
        </div>
      ))}
      {canAccept && (
        <Button
          disabled={busy || query.isError}
          onClick={() =>
            void run(async () => {
              await vtFetch(`/api/v1/orders/${orderId}/accept-freight`, {
                method: 'POST',
                idempotencyKey: generateIdempotencyKey('accept_platform_price'),
                body: JSON.stringify({
                  estimateIds: current.map((p) => p!.id),
                }),
              });
              assertActive();
              setNotice(
                'Platform freight accepted. Fleet can accept this job at the displayed fixed price.',
              );
              await onPaid();
            })
          }
        >
          Accept calculated freight
        </Button>
      )}
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {notice && <p role="status">{notice}</p>}
      {readiness?.canPayAdvance && (
        <div>
          <p>
            Demo advance due: {checkoutMoney(readiness.advanceDueMinor)}.{' '}
            {readiness.requiresCheckoutConsent
              ? '20% of the full goods-plus-freight total.'
              : 'This historical order retains its original advance schedule.'}
          </p>
          {approvalError && (
            <Alert variant="destructive">
              <AlertDescription>{approvalError}</AlertDescription>
            </Alert>
          )}
          <Button
            disabled={busy || query.isError || !!approvalError}
            onClick={() => {
              setError('');
              setAdvanceOpen(true);
              void query.refetch();
            }}
          >
            {readiness.requiresCheckoutConsent
              ? 'Pay 20% Advance (Demo)'
              : 'Simulate advance (no real money)'}
          </Button>
        </div>
      )}
      {(attempt || receipt) && !advanceOpen && (
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => {
            setError('');
            setAdvanceOpen(true);
          }}
        >
          Check original advance request
        </Button>
      )}
      <AdvanceReviewDialog
        open={advanceOpen}
        onOpenChange={setAdvanceOpen}
        scope={`${userId}:${businessId}:${orderId}`}
        contextLabel={`Existing order ${orderId} · Buyer ${businessId}`}
        summary={attempt?.summary ?? readiness}
        busy={busy}
        error={error}
        disabled={
          !attempt &&
          !receipt &&
          (query.isError || !readiness?.canPayAdvance || !!approvalError)
        }
        lockedMethod={attempt?.params.method}
        confirmed={receipt}
        onConfirm={confirmAdvance}
        onRefresh={() => {
          setError('');
          void query.refetch();
        }}
      />
    </section>
  );
}
