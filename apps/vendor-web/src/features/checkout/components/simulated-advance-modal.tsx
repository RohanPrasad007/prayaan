'use client';
import { requiresMutationReconciliation } from '@vt/api-contract/mutation-outcome';
import { useAuth } from '@/features/auth/auth-context';
import { AdvanceReviewDialog } from '@/features/payments/components/advance-review-dialog';
import {
  advanceReviewIssue,
  advanceReviewFingerprint,
} from '@/features/payments/advance-review';
import type { OrderPaymentRecord, PaymentMethodType } from '@/types/payment';
import type { SimulatePaymentParams } from '@/types/service-contracts';
import { useEffect, useLayoutEffect, useId, useRef, useState } from 'react';
import { ActionHelp } from '@/components/action-help';
import { actionFailure, destinationRequirements } from '../action-guidance';
import { useRouter } from 'next/navigation';
import type {
  VendorCheckoutFreightPreview,
  VendorPaymentReadiness,
} from '@vt/api-contract';
import type { CartState } from '@/types/cart';
import type { CheckoutDestination } from '@/types/service-contracts';
import { orderService, paymentService } from '@/services';
import { orderApiService } from '@/services/api/order-api.service';
import { currentCheckoutConsent } from '../payment-consent';
import { Button } from '@/components/ui/button';
import {
  useWorkflowError,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

export function SimulatedAdvanceModal(
  props: React.ComponentProps<typeof ScopedCheckoutAdvance>,
) {
  const { user, status } = useAuth();
  if (status !== 'authenticated' || !user?.id) return null;
  return (
    <ScopedCheckoutAdvance
      key={`${user.id}:${user.email}:${props.businessId}`}
      {...props}
    />
  );
}
function ScopedCheckoutAdvance({
  cart,
  businessId,
  destination,
  preview,
  compactHelp = false,
  disabled = false,
  disabledReasons = [],
}: {
  cart: CartState;
  businessId: string;
  destination: CheckoutDestination;
  preview: VendorCheckoutFreightPreview | null;
  disabled?: boolean;
  disabledReasons?: readonly string[];
  compactHelp?: boolean;
}) {
  const vt = useWorkflowMessages();
  const workflowError = useWorkflowError();
  const { user } = useAuth();
  const router = useRouter(),
    lock = useRef(false);
  const helpId = useId();
  const [pending, setPending] = useState<{
    scope: string;
    orderId: string;
  } | null>(null);
  const [open, setOpen] = useState(false),
    [bankMode, setBankMode] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [attempt, setAttempt] = useState<{
      params: SimulatePaymentParams;
      summary: VendorPaymentReadiness;
    } | null>(null),
    [receipt, setReceipt] = useState<OrderPaymentRecord | null>(null);
  const [saved, setSaved] = useState<VendorPaymentReadiness | null>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);
  const scope = JSON.stringify({ businessId, items: cart.items, destination });
  const active = useRef(true),
    currentScope = useRef(scope);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  useLayoutEffect(() => {
    currentScope.current = scope;
  }, [scope]);
  const summary = attempt?.summary ?? saved ?? preview;
  const gateReady = Boolean(
    destination.pin &&
    destination.city.trim().length >= 2 &&
    destination.address.trim().length >= 5,
  );
  const expired =
    !preview ||
    !Number.isFinite(Date.parse(preview.observedAt)) ||
    now >= Date.parse(preview.observedAt) + preview.expiresInSeconds * 1000;
  const negotiated = cart.items.some((i) => i.offerId || i.isNegotiated);
  const blockers = [
    ...(busy
      ? [
          'Checkout is being confirmed. Wait for the server response; do not submit again.',
        ]
      : []),
    ...(!businessId
      ? ['Select an authorized buyer business before checkout.']
      : []),
    ...(!cart.items.length
      ? ['Your cart is empty. Add available listings before checkout.']
      : []),
    ...(cart.items.some((i) => i.validationIssue || i.sellerId === businessId)
      ? [
          'Buyer: return to the cart and resolve unavailable prices, invalid quantities or listings owned by this business.',
        ]
      : []),
    ...disabledReasons,
    ...(disabled && !disabledReasons.length
      ? [
          'Refresh the cart and current freight preview before continuing checkout.',
        ]
      : []),
    ...destinationRequirements(destination),
    ...(negotiated
      ? [
          'Checkout each negotiated agreement separately through its priced order; do not combine it with standard checkout.',
        ]
      : []),
    ...(!preview
      ? [
          'Buyer: calculate a current freight preview after confirming the delivery gate.',
        ]
      : preview.buyerBusinessId !== businessId
        ? [
            'This freight preview belongs to another buyer business. Refresh freight for the selected business before checkout.',
          ]
        : expired && !saved
          ? [
              'The freight preview expired. Refresh freight and review the current total before continuing.',
            ]
          : []),
    ...(pending && pending.scope !== scope
      ? [
          'An order was already created for the earlier checkout. Open the saved order before changing the cart or delivery gate.',
        ]
      : []),
  ];
  const canStart =
    blockers.length === 0 &&
    !busy &&
    !disabled &&
    !negotiated &&
    destination.contactConfirmed === true &&
    Boolean(destination.deliveryContact) &&
    gateReady &&
    preview?.buyerBusinessId === businessId &&
    Boolean(summary) &&
    (!expired || Boolean(saved));
  const pay = async (method: PaymentMethodType | undefined) => {
    if (lock.current || (!canStart && !attempt && !receipt) || !summary) return;
    if (
      !attempt &&
      !receipt &&
      !saved &&
      preview &&
      Date.now() >=
        Date.parse(preview.observedAt) + preview.expiresInSeconds * 1000
    ) {
      setError(
        'The freight preview expired. Refresh and review it before paying.',
      );
      return;
    }
    if (pending && pending.scope !== scope) {
      setError(
        'This checkout already created an order. Open it before changing the cart or delivery gate.',
      );
      return;
    }
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      let orderId = pending?.orderId;
      if (!orderId) {
        const order = await orderService.createOrderFromCart({
          cart,
          destination,
          buyerId: businessId,
        });
        orderId = order.orderId;
        if (!active.current || currentScope.current !== scope) return;
        setPending({ scope, orderId });
      }
      const current = await orderApiService.paymentReadiness(orderId);
      if (!active.current || currentScope.current !== scope) return;
      if (!bankMode && !method)
        throw Error('Choose a demo payment method before confirming.');
      if (current.orderId !== orderId)
        throw Error(
          'Readiness belongs to another order. Refresh before paying.',
        );
      if (
        !attempt &&
        !receipt &&
        !bankMode &&
        current.advanceSchedule !== 'UPFRONT_20_TOTAL'
      )
        throw Error(
          'This order uses an older advance schedule. Open its order page to continue with the correct terms.',
        );
      if (
        !attempt &&
        !receipt &&
        (advanceReviewIssue(current, bankMode) ||
          current.goodsSubtotalMinor !== summary.goodsSubtotalMinor ||
          current.freightTotalMinor !== summary.freightTotalMinor ||
          current.totalMinor !== summary.totalMinor ||
          (!bankMode && current.advanceDueMinor !== summary.advanceDueMinor) ||
          (!bankMode &&
            saved &&
            advanceReviewFingerprint(current) !==
              advanceReviewFingerprint(saved)))
      ) {
        setSaved(current);

        setError(
          'The saved order price changed. Review the current total and approve it before paying.',
        );
        return;
      }
      if (bankMode) {
        setOpen(false);
        router.replace(`/orders/${orderId}`);
        return;
      }
      let record = receipt;
      if (!record) {
        const params = attempt?.params ?? {
          orderId,
          method: method!,
          simulateFailure: false,
          checkoutConsent: currentCheckoutConsent(current),
        };
        if (!attempt) {
          setSaved(current);
          setAttempt({ params, summary: current });
        }
        try {
          record = await paymentService.simulateOrderAdvancePayment(params);
        } catch (reason) {
          if (
            active.current &&
            currentScope.current === scope &&
            typeof (reason as { status?: number }).status === 'number' &&
            (reason as { status: number }).status >= 400 &&
            (reason as { status: number }).status < 500 &&
            !requiresMutationReconciliation(reason)
          ) {
            setAttempt(null);
            setSaved(current);
          }
          throw reason;
        }
        if (!active.current || currentScope.current !== scope) return;
        if (record.status !== 'simulated_success')
          throw Error(
            'The API did not confirm the simulated advance. The order remains unpaid.',
          );
        setReceipt(record);
      }
      if (!active.current || currentScope.current !== scope) return;
      if (record.status !== 'simulated_success')
        throw Error(
          'The API did not confirm the simulated advance. The order remains unpaid.',
        );
      await orderApiService.finishCheckoutAttempt({
        cart,
        destination,
        buyerId: businessId,
      });
      if (!active.current || currentScope.current !== scope) return;
      setOpen(false);
      router.replace(`/orders/${orderId}`);
    } catch (reason) {
      const e = reason as {
        code?: string;
        details?: { orderId?: string };
        message?: string;
      };
      if (e.code === 'NEGOTIATED_ORDER_EXISTS' && e.details?.orderId) {
        if (!active.current || currentScope.current !== scope) return;
        router.replace(`/orders/${e.details.orderId}`);
        return;
      }
      if (!active.current || currentScope.current !== scope) return;
      setError(actionFailure(reason));
    } finally {
      lock.current = false;
      if (active.current) setBusy(false);
    }
  };
  return (
    <>
      <Button
        className="min-h-11 w-full whitespace-normal"
        disabled={busy || (!canStart && !attempt && !receipt)}
        aria-describedby={helpId}
        onClick={() => {
          setBankMode(false);
          setError('');
          setOpen(true);
        }}
      >
        {vt('m2f04b52b59af')}
      </Button>
      <Button
        variant="outline"
        className="min-h-11 w-full whitespace-normal"
        disabled={!canStart || busy || !!attempt || !!receipt}
        aria-describedby={helpId}
        onClick={() => {
          setBankMode(true);
          setError('');
          setOpen(true);
        }}
      >
        {vt('m347ea0bb3ed4')}
      </Button>
      {compactHelp ? (
        <div
          id={helpId}
          role="status"
          className="space-y-2 text-xs text-[#526A5B]"
        >
          <p>{blockers[0] ?? vt('mb7754e3d1f7a')}</p>
          {blockers.length > 1 && (
            <details>
              <summary className="cursor-pointer py-1">
                {vt('m0f93e50070d7')}
                {blockers.length})
              </summary>
              <ul className="mt-2 list-inside list-disc space-y-1">
                {blockers.slice(1).map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            </details>
          )}
        </div>
      ) : (
        <ActionHelp
          id={helpId}
          reasons={blockers}
          ready={vt('m0ad6ffab11e7')}
        />
      )}
      <AdvanceReviewDialog
        open={open}
        onOpenChange={setOpen}
        scope={scope}
        contextLabel={
          pending
            ? `Saved order ${pending.orderId}`
            : `Checkout · ${user?.businesses?.find((b) => b.id === businessId)?.name || (user?.business?.id === businessId ? user.business.name : '') || 'Selected Buyer business'}`
        }
        summary={summary}
        bankMode={bankMode}
        busy={busy}
        disabled={
          (!canStart && !attempt && !receipt) ||
          (pending !== null && pending.scope !== scope)
        }
        error={workflowError(error)}
        lockedMethod={attempt?.params.method}
        confirmed={receipt}
        onConfirm={pay}
      >
        <p className="rounded-lg border border-[#D7E4DC] p-3 text-sm text-[#526A5B]">
          {vt('m23aa6b51ec22')}{' '}
          {destination.deliveryContact?.contactName ?? vt('mbc1c29a467ae')} ·{' '}
          {destination.deliveryContact?.contactPhone ?? vt('m4c764a2e572b')}
          {vt('m914c356f29c2')}{' '}
        </p>
        {bankMode && <p>{vt('m9a8eee9e75fc')}</p>}
        {pending && pending.scope === scope && (
          <a href={`/orders/${pending.orderId}`}>{vt('m1b20c56743dc')}</a>
        )}
      </AdvanceReviewDialog>
    </>
  );
}
