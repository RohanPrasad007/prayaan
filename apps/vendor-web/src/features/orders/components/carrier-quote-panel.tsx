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
import {
  useWorkflowError,
  useWorkflowLocale,
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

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
const formatMoney = (minor: string | number, locale: string) =>
  `₹${(Number(minor) / 100).toLocaleString(locale)}`;
interface CarrierQuotePanelProps {
  orderId: string;
  buyerBusinessId: string;
  orderLabel?: string;
  buyerLabel?: string;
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
  orderLabel,
  buyerLabel,
  onPaid,
  userId,
  businessId,
}: CarrierQuotePanelProps & { userId: string; businessId: string }) {
  const workflowLocale = useWorkflowLocale();
  const money = (minor: string | number) => formatMoney(minor, workflowLocale);

  const workflowError = useWorkflowError();
  const workflowText = useWorkflowPresentation();

  const vt = useWorkflowMessages();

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
      aria-label={vt('m1dcb4bb8678a')}
    >
      <h2 className="font-space text-lg font-bold">
        {BRAND_CONFIG.name} {vt('me6d9bb342602')}
      </h2>
      <p className="text-sm text-[#475D50]">{vt('mde5e2045748c')} </p>
      <details className="rounded-lg border border-[#D7E4DC] px-3">
        <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium">
          {vt('medff7fe70ee2')}{' '}
        </summary>
        <div className="space-y-2 pb-3 text-sm text-[#475D50]">
          <p className="text-sm">
            {BRAND_CONFIG.name} {vt('mdb721c045561')}{' '}
          </p>
          <p className="text-sm">{vt('m9a41298ef74e')} </p>
        </div>
      </details>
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
            {vt('mc2ad6907b6b1')}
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
          {vt('mf98603405731')}
        </Button>
      </div>
      {current.map((p, i) => (
        <div key={consignmentIds[i]} className="space-y-1 border-t pt-3">
          <p className="text-xs">
            {vt('mb7b3ed2060cd')} {i + 1}
          </p>
          {!p ? (
            <p>{vt('m5e2c7ba06ffa')}</p>
          ) : (
            <>
              <p>
                <strong>{money(p.amount_minor)}</strong> ·{' '}
                {p.accepted_at ? vt('m53d5c99822d7') : vt('m4fcb6bfa0990')}
              </p>
              {!p.accepted_at && p.expires_at && (
                <p className="text-xs">
                  {vt('mad5da656d067')}{' '}
                  {new Date(p.expires_at).toLocaleString(workflowLocale)}
                  {vt('m3cf3b0de004d')}
                </p>
              )}
              {p.pricing_snapshot ? (
                <>
                  <p>
                    {((p.distance_m ?? 0) / 1000).toFixed(1)}{' '}
                    {vt('m6a4c7241a1df')}{' '}
                    {Math.ceil(p.pricing_snapshot.estimatedSeconds / 60)}{' '}
                    {vt('m8bced748ac9f')}
                  </p>
                  <p>
                    {p.pricing_snapshot.tier.id} {vt('m03ebaa589c9b')}{' '}
                    {(p.pricing_snapshot.shareBp / 100).toFixed(2)}
                    {vt('m5b0889045f80')}{' '}
                    {money(p.pricing_snapshot.tier.rateMinorPerKm)}
                    {vt('m1c987975842b')}{' '}
                    {money(p.pricing_snapshot.tier.minimumMinor)}
                  </p>
                  <p className="text-xs">
                    {vt('m50c62a792cb0')}{' '}
                    {p.pricing_snapshot.serviceMinutesPerStop}{' '}
                    {vt('mdcc6d26d49f5')}{' '}
                    {p.pricing_snapshot.travelBufferBp / 100}
                    {vt('m18748748997d')}
                  </p>
                </>
              ) : (
                <p>{vt('m8161b8fb32a7')}</p>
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
          {vt('m3e2581764997')}
        </Button>
      )}
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{workflowError(error)}</AlertDescription>
        </Alert>
      )}
      {notice && <p role="status">{workflowText(notice)}</p>}
      {readiness?.canPayAdvance && (
        <div>
          <p>
            {vt('mb613a15d3e98')} {checkoutMoney(readiness.advanceDueMinor)}.{' '}
            {readiness.requiresCheckoutConsent
              ? vt('m9760d3c45369')
              : vt('mfd8b6ec1a381')}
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
              ? vt('m2f04b52b59af')
              : vt('m10c01150e1dd')}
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
          {vt('mcf3fbd63d208')}
        </Button>
      )}
      <AdvanceReviewDialog
        open={advanceOpen}
        onOpenChange={setAdvanceOpen}
        scope={`${userId}:${businessId}:${orderId}`}
        contextLabel={`${orderLabel || `Order ID ends ${orderId.slice(-8)}`} · ${buyerLabel || `Buyer ID ends ${businessId.slice(-8)}`}`}
        summary={attempt?.summary ?? readiness}
        busy={busy}
        error={workflowError(error)}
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
