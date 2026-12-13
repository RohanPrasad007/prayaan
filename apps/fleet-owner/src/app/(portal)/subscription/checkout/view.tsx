import { BRAND_CONFIG } from '@/config/brand';
import React, { useState, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, Link } from '@/lib/navigation';
import { ROUTES } from '@/routes/paths';
import { subscriptionService } from '@/services/subscription.service';
import { ownerService } from '@/services/owner.service';
import { PaymentMethod, Subscription, SimulatedTransaction } from '@/models';
import { OperationBanner } from '@/components/common/OperationBanner';
import { Button } from '@/components/common/Button';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { useAuth } from '@/context/AuthContext';
import {
  createErrorFeedback,
  OperationFeedback,
} from '@/services/operationFeedback';

export const SubscriptionCheckoutPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const userId = session?.user?.userId ?? session?.userId ?? '';
  const businessId = apiOwnerRepository.getActiveBusinessId();
  const enabled = Boolean(userId && businessId);

  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>('UPI');
  const paymentInFlightRef = useRef(false);
  const [feedback, setFeedback] = useState<OperationFeedback<{
    transaction: SimulatedTransaction;
    subscription: Subscription;
  }> | null>(null);

  const workspaceQuery = useQuery({
    queryKey: ['fleet', 'checkout-workspace', userId, businessId],
    queryFn: () => ownerService.getBusinessWorkspace(),
    enabled,
    refetchOnMount: 'always',
  });

  const subscriptionQuery = useQuery({
    queryKey: ['fleet', 'checkout-subscription', userId, businessId],
    queryFn: () => subscriptionService.getCurrentSubscription(),
    enabled,
    refetchOnMount: 'always',
  });

  const workspace = workspaceQuery.data ?? null;
  const currentSub = subscriptionQuery.data ?? null;
  const hasContextError =
    workspaceQuery.isError ||
    subscriptionQuery.isError ||
    (workspaceQuery.isSuccess && !workspace);

  const paymentMutation = useMutation({
    mutationFn: (method: PaymentMethod) =>
      subscriptionService.safeProcessPayment({ method }),
    onSuccess: (res) => {
      setFeedback(res);
      const txRef = res.data?.transaction?.publicRef;
      if (res.success && txRef) {
        void queryClient.invalidateQueries({ queryKey: ['fleet'] });
        navigate(
          `${ROUTES.SUBSCRIPTION_RESULT}?status=CONFIRMED&ref=${encodeURIComponent(txRef)}`,
        );
      } else if (res.code === 'PAYMENT_CANCELLED' && txRef) {
        navigate(
          `${ROUTES.SUBSCRIPTION_RESULT}?status=CANCELLED&ref=${encodeURIComponent(txRef)}`,
        );
      }
    },
    onError: (err: any) => {
      setFeedback(
        createErrorFeedback(err?.message || 'Payment could not be processed.'),
      );
    },
    onSettled: () => {
      paymentInFlightRef.current = false;
    },
  });

  const handlePay = () => {
    if (paymentInFlightRef.current || paymentMutation.isPending) return;
    paymentInFlightRef.current = true;
    setFeedback(null);
    paymentMutation.mutate(selectedMethod);
  };

  const handleRetryContext = () => {
    void Promise.all([workspaceQuery.refetch(), subscriptionQuery.refetch()]);
  };

  return (
    <div className="space-y-6" data-testid="subscription-checkout-page">
      {/* Page Title & Subtitle */}
      <div>
        <div className="mb-2 flex items-center gap-2">
          <Link
            to={ROUTES.SUBSCRIPTION}
            className="font-mono text-[12px] text-ink-muted uppercase underline hover:text-rust"
          >
            ← Back to Subscription Plan
          </Link>
        </div>
        <h1 className="mb-2 font-archivo text-[32px] leading-tight font-extrabold tracking-[0.01em] text-ink uppercase">
          CHECKOUT &amp; PAYMENT AUTHORIZATION
        </h1>
        <p className="font-archivo text-[15px] leading-[1.4] font-medium text-ink-muted">
          Review carrier organization plan and complete billing authorization
          for your fleet workspace.
        </p>
      </div>

      {/* Secure Payment Assurance Banner */}
      <div
        className="flex items-start gap-3 rounded-[3px] border-2 border-[#0F5C2B] bg-[#E3F2E7]/70 p-4"
        data-testid="checkout-demo-disclosure"
      >
        <span className="shrink-0 rounded-[2px] bg-[#0F5C2B] px-2 py-0.5 font-mono text-[12px] font-bold text-white uppercase">
          DEMO PAYMENT
        </span>
        <div className="font-archivo text-[13px] leading-relaxed text-[#0F5C2B]">
          This is a simulated ₹899 subscription. No real money moves and no tax
          invoice is issued. The portal unlocks only after the demo transaction
          is confirmed.
        </div>
      </div>

      {/* Active Subscription Notice */}
      {currentSub?.status === 'ACTIVE' && (
        <div
          className="flex items-start gap-3 rounded-[3px] border-2 border-[#0F5C2B] bg-[#E3F2E7] p-4"
          data-testid="checkout-active-notice"
        >
          <span className="shrink-0 rounded-[2px] bg-[#0F5C2B] px-2 py-0.5 font-mono text-[12px] font-bold text-white uppercase">
            30-DAY PLAN ACTIVE
          </span>
          <div className="font-archivo text-[13px] leading-relaxed text-[#0F5C2B]">
            <strong>Carrier Plan is Active:</strong> Your workspace currently
            holds an active 30-day demo subscription valid until{' '}
            <strong>
              {currentSub?.validUntilDisplay ||
                'the date shown in your account'}
            </strong>
            . Renewal is available after this cycle expires.
          </div>
        </div>
      )}

      {/* Operation Feedback Banner */}
      <OperationBanner
        feedback={feedback}
        onDismiss={() => setFeedback(null)}
      />
      {hasContextError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-rust bg-white p-3 text-ink"
        >
          <span>
            Could not load the fleet workspace or subscription. Reload and try
            again.
          </span>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleRetryContext}
          >
            Retry
          </Button>
        </div>
      )}

      {/* Top 2-Column Grid */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        {/* Left Column: Order Summary Card */}
        <div className="space-y-4 rounded-[3px] border-2 border-ink bg-sand-elevated p-6">
          <div className="border-b-2 border-line pb-2 font-mono text-[11px] font-bold tracking-[0.06em] text-ink-muted uppercase">
            ORDER REVIEW
          </div>

          {/* Carrier Workspace Summary */}
          <div
            className="space-y-1.5 rounded-[2px] border border-line bg-sand-canvas p-4"
            data-testid="checkout-workspace-summary"
          >
            <div className="font-mono text-[10px] font-bold tracking-wider text-ink-muted uppercase">
              SUBSCRIBING CARRIER WORKSPACE
            </div>
            <div
              className="font-archivo text-[18px] font-extrabold text-ink"
              data-testid="driver-fullname"
            >
              {workspace?.name || 'Carrier Fleet Account'}
            </div>
            <div className="font-mono text-[12px] text-ink-muted">
              Workspace ID: {workspace?.id || '—'} · Contact:{' '}
              {workspace?.primaryPhoneE164 || '—'}
            </div>
            <div className="font-mono text-[11px] text-ink-muted">
              Plan: Carrier Fleet Subscription (Monthly) · 30 Days Validity
            </div>
            <div className="pt-1">
              <span className="inline-block rounded-[2px] border border-line bg-sand-canvas px-2 py-0.5 font-mono text-[11px] text-ink-muted">
                Current Status: {currentSub?.status || 'INACTIVE'}
              </span>
            </div>
          </div>

          {/* Line item breakdown */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <span className="font-archivo text-[14px] font-medium text-ink">
                Carrier fleet monthly subscription
              </span>
              <span className="font-mono text-[14px] font-bold text-ink">
                ₹899
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-line pb-3">
              <span className="font-archivo text-[14px] font-medium text-ink-muted">
                Taxes charged in this demo
              </span>
              <span className="font-mono text-[13px] text-ink-muted">
                ₹0 (Inclusive)
              </span>
            </div>
            <div className="flex items-center justify-between pt-1">
              <span className="font-archivo text-[20px] font-extrabold tracking-tight text-ink">
                Total Due
              </span>
              <span
                className="font-archivo text-[20px] font-extrabold text-ink"
                data-testid="checkout-total-amount"
              >
                ₹899
              </span>
            </div>
          </div>

          {/* Demo receipt disclosure */}
          <div className="space-y-3 border-t-2 border-line pt-4">
            <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold tracking-[0.06em] text-ink uppercase">
              DEMO TRANSACTION RECORD
            </div>
            <div className="space-y-1.5 rounded-[2px] border border-line bg-sand-canvas p-3.5 font-archivo text-[12px] text-ink">
              <div className="flex items-center justify-between font-mono text-[11px] text-ink-muted">
                <span>RECORD TYPE</span>
                <span className="font-bold text-ink">DEMO RECEIPT</span>
              </div>
              <div className="flex items-center justify-between font-mono text-[11px] text-ink-muted">
                <span>WORKSPACE STATUS</span>
                <span className="font-bold text-[#0F5C2B]">
                  INSTANT ACTIVATION
                </span>
              </div>
              <p className="border-t border-line pt-1 text-[11.5px] text-ink-muted">
                Your carrier workspace unlocks when the {BRAND_CONFIG.name} API
                confirms the simulated payment. This record is not a tax
                invoice.
              </p>
            </div>
          </div>
        </div>

        {/* Right Column: Payment Method Selection & Authorization */}
        <div className="space-y-6 rounded-[3px] border-2 border-ink bg-sand-elevated p-6">
          <div>
            <div className="mb-4 border-b-2 border-line pb-2 font-mono text-[11px] font-bold tracking-[0.06em] text-ink-muted uppercase">
              SELECT PAYMENT METHOD
            </div>

            <div className="space-y-3" data-testid="payment-method-selector">
              {/* UPI Option */}
              <label
                className={`flex cursor-pointer items-center gap-3.5 rounded-[2px] p-4 transition-all focus-within:ring-2 focus-within:ring-rust ${
                  selectedMethod === 'UPI'
                    ? 'border-2 border-rust bg-[#FDF9F5]'
                    : 'border-2 border-line bg-sand-canvas/40 hover:border-ink-muted'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  value="UPI"
                  checked={selectedMethod === 'UPI'}
                  onChange={() => setSelectedMethod('UPI')}
                  className="sr-only"
                />
                <div
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${
                    selectedMethod === 'UPI'
                      ? 'border-2 border-rust'
                      : 'border border-ink-muted'
                  }`}
                >
                  {selectedMethod === 'UPI' && (
                    <div className="h-2 w-2 rounded-full bg-rust" />
                  )}
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between font-archivo text-[14px] font-bold text-ink">
                    <span>UPI Simulated Transfer</span>
                    <span className="rounded border border-line bg-sand-elevated px-1.5 py-0.5 font-mono text-[11px] text-ink-muted">
                      POPULAR
                    </span>
                  </div>
                  <div className="mt-0.5 font-archivo text-[12px] text-ink-muted">
                    Simulated UPI record; no payment app is contacted
                  </div>
                </div>
              </label>

              {/* Net Banking / NEFT Option */}
              <label
                className={`flex cursor-pointer items-center gap-3.5 rounded-[2px] p-4 transition-all focus-within:ring-2 focus-within:ring-rust ${
                  selectedMethod === 'NET_BANKING'
                    ? 'border-2 border-rust bg-[#FDF9F5]'
                    : 'border-2 border-line bg-sand-canvas/40 hover:border-ink-muted'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  value="NET_BANKING"
                  checked={selectedMethod === 'NET_BANKING'}
                  onChange={() => setSelectedMethod('NET_BANKING')}
                  className="sr-only"
                />
                <div
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${
                    selectedMethod === 'NET_BANKING'
                      ? 'border-2 border-rust'
                      : 'border border-ink-muted'
                  }`}
                >
                  {selectedMethod === 'NET_BANKING' && (
                    <div className="h-2 w-2 rounded-full bg-rust" />
                  )}
                </div>
                <div className="flex-1">
                  <div className="font-archivo text-[14px] font-bold text-ink">
                    RTGS Simulated Transfer
                  </div>
                  <div className="mt-0.5 font-archivo text-[12px] text-ink-muted">
                    Simulated bank transfer; no bank gateway is contacted
                  </div>
                </div>
              </label>
            </div>
          </div>

          <div>
            {currentSub?.status === 'ACTIVE' ? (
              <div className="space-y-3">
                <div className="w-full rounded-[2px] border-2 border-[#0F5C2B] bg-[#E3F2E7] px-4 py-3 text-center font-archivo">
                  <div className="text-[13px] font-bold text-[#0F5C2B] uppercase">
                    30-Day Subscription Active
                  </div>
                  <p className="mt-1 mb-0 font-mono text-[11.5px] text-[#0F5C2B]">
                    Valid until{' '}
                    {currentSub?.validUntilDisplay ||
                      'the date shown in your account'}
                    . Early renewal is disabled.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  onClick={() => navigate(ROUTES.SUBSCRIPTION_BILLING)}
                  className="h-11 w-full text-[13px]"
                >
                  VIEW BILLING &amp; RECEIPTS
                </Button>
              </div>
            ) : (
              <div>
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  isLoading={paymentMutation.isPending}
                  disabled={
                    paymentMutation.isPending ||
                    hasContextError ||
                    !workspace ||
                    !currentSub
                  }
                  onClick={handlePay}
                  data-testid="simulate-pay-btn"
                  className="h-12 w-full text-[14px]"
                >
                  CONFIRM DEMO SUBSCRIPTION — ₹899
                </Button>
                <p className="mt-3 text-center font-archivo text-[11px] text-ink-muted">
                  The {BRAND_CONFIG.name} API records a demo transaction. No
                  real payment or tax invoice is created.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SubscriptionCheckoutPage;
