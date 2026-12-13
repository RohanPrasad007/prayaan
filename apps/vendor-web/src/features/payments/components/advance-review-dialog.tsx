'use client';
import { useId, useRef, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@vt/ui/components/button';
import { Checkbox } from '@vt/ui/components/checkbox';
import { Field, FieldLabel } from '@vt/ui/components/field';
import { APP_CONFIG } from '@/lib/constants';
import { checkoutMoney } from '@/features/checkout/price-format';
import {
  advanceReviewFingerprint,
  advanceReviewIssue,
  type AdvanceReviewSummary,
} from '../advance-review';
import type { OrderPaymentRecord, PaymentMethodType } from '@/types/payment';
type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  scope: string;
  contextLabel: string;
  summary: AdvanceReviewSummary | null;
  bankMode?: boolean;
  busy?: boolean;
  disabled?: boolean;
  error?: string;
  lockedMethod?: PaymentMethodType;
  confirmed?: OrderPaymentRecord | null;
  onConfirm: (method: PaymentMethodType | undefined) => Promise<void>;
  onRefresh?: () => void;
  children?: React.ReactNode;
};
export function AdvanceReviewDialog(props: Props) {
  return props.open ? (
    <OpenAdvanceReviewDialog
      key={`${props.scope}:${props.bankMode}`}
      {...props}
    />
  ) : null;
}
function OpenAdvanceReviewDialog({
  open,
  onOpenChange,
  scope,
  contextLabel,
  summary,
  bankMode = false,
  busy = false,
  disabled = false,
  error = '',
  lockedMethod,
  confirmed,
  onConfirm,
  onRefresh,
  children,
}: Props) {
  const [method, setMethod] = useState<PaymentMethodType | ''>(''),
    [approved, setApproved] = useState('');
  const selection = lockedMethod ?? method;
  const consent = JSON.stringify([
    scope,
    bankMode,
    selection,
    advanceReviewFingerprint(summary),
  ]);
  const id = useId(),
    lock = useRef(false);
  const opener = useRef<HTMLElement | null>(
    typeof document !== 'undefined' &&
      document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null,
  );
  const issue = advanceReviewIssue(summary, bankMode);
  const money = (v: string | undefined) =>
    typeof v === 'string' && /^\d+$/.test(v) ? checkoutMoney(v) : 'Unavailable';
  const changeOpen = (value: boolean) => {
    if (busy || lock.current) return;
    setApproved('');
    setMethod('');
    onOpenChange(value);
  };
  const confirm = async () => {
    if (
      lock.current ||
      busy ||
      disabled ||
      (!confirmed &&
        (issue || approved !== consent || (!bankMode && !selection)))
    )
      return;
    lock.current = true;
    try {
      await onConfirm(selection || undefined);
    } finally {
      lock.current = false;
      setApproved('');
    }
  };
  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (opener.current?.isConnected) opener.current.focus();
        }}
        className="max-h-[90dvh] overflow-y-auto"
      >
        <DialogHeader>
          <DialogTitle>
            {bankMode ? 'Review direct bank order' : 'Review simulated advance'}
          </DialogTitle>
          <DialogDescription>{contextLabel}</DialogDescription>
        </DialogHeader>
        <p>
          {bankMode
            ? 'Create or reopen a priced order for direct-bank records. Transfer in your own bank; full required payee-confirmed credit remains separate. No transfer or simulated advance is recorded here.'
            : APP_CONFIG.simulatedPaymentDisclaimer}
        </p>
        <dl className="grid grid-cols-2 gap-2 [&>dd]:break-words">
          <dt>Goods Subtotal</dt>
          <dd>{money(summary?.goodsSubtotalMinor)}</dd>
          <dt>Freight</dt>
          <dd>{money(summary?.freightTotalMinor)}</dd>
          <dt>Total</dt>
          <dd>{money(summary?.totalMinor)}</dd>
          {!bankMode && (
            <>
              <dt>Advance Due</dt>
              <dd>{money(summary?.advanceDueMinor)}</dd>
              <dt>Remaining scheduled balance</dt>
              <dd>
                {!issue
                  ? money(
                      (
                        BigInt(summary!.totalMinor!) -
                        BigInt(summary!.advanceDueMinor!)
                      ).toString(),
                    )
                  : 'Unavailable'}
              </dd>
            </>
          )}
        </dl>
        {!bankMode && (
          <p>
            {summary?.advanceSchedule === 'UPFRONT_20_TOTAL'
              ? 'This order uses the 20% advance on the full goods-plus-freight total.'
              : 'This historical order retains its recorded advance schedule; the amount above is not recalculated as 20%.'}{' '}
            These method labels simulate a record; they do not initiate UPI or a
            bank transfer.
          </p>
        )}
        {children}
        {confirmed ? (
          <div role="status">
            Advance confirmed by the API:{' '}
            {money(confirmed.amountMinor ?? summary?.advanceDueMinor)} ·{' '}
            {confirmed.method.toUpperCase()} · {confirmed.transactionReference}.
            Refresh the saved order status; do not submit another advance.
          </div>
        ) : (
          <>
            {!bankMode && (
              <label className="grid gap-2" htmlFor={`${id}-method`}>
                Demo payment method
                <select
                  id={`${id}-method`}
                  className="min-h-11 w-full rounded border bg-background p-3"
                  value={selection}
                  disabled={busy || !!lockedMethod}
                  onChange={(e) => {
                    setMethod(e.target.value as PaymentMethodType | '');
                    setApproved('');
                  }}
                >
                  <option value="">Choose UPI, NEFT or RTGS</option>
                  <option value="upi">UPI (Demo)</option>
                  <option value="neft">NEFT (Demo)</option>
                  <option value="rtgs">RTGS (Demo)</option>
                </select>
              </label>
            )}
            {lockedMethod && (
              <p role="status">
                The original {lockedMethod.toUpperCase()} request may have
                committed. Retry that same request to reconcile it; changing the
                method is blocked until its outcome is known.
              </p>
            )}
            <Field orientation="horizontal">
              <Checkbox
                id={`${id}-consent`}
                checked={approved === consent}
                disabled={busy}
                onCheckedChange={(v) => setApproved(v === true ? consent : '')}
              />
              <FieldLabel htmlFor={`${id}-consent`}>
                {bankMode
                  ? 'I approve opening this priced order for direct-bank records. I understand full required credit is separate from the demo20% advance.'
                  : 'I approve this displayed total, freight and advance using the selected demo method.'}
              </FieldLabel>
            </Field>
          </>
        )}
        {issue && !confirmed && <p role="alert">{issue}</p>}
        {error && <p role="alert">{error}</p>}
        <p id={`${id}-help`}>
          {confirmed
            ? 'Refresh the confirmed payment status without making another payment.'
            : approved !== consent
              ? 'Review the displayed amounts, choose a method and tick the explicit consent. Changed terms or method require fresh approval.'
              : !bankMode && !selection
                ? 'Choose an explicit demo payment method before confirming.'
                : 'Only your explicit confirmation submits this action.'}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => changeOpen(false)}
          >
            Cancel
          </Button>
          {onRefresh && (
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => {
                setApproved('');
                onRefresh();
              }}
            >
              Refresh current price
            </Button>
          )}
          <Button
            className="h-auto min-h-11 whitespace-normal"
            disabled={
              busy ||
              disabled ||
              (!confirmed &&
                (!!issue || approved !== consent || (!bankMode && !selection)))
            }
            aria-describedby={`${id}-help`}
            onClick={() => void confirm()}
          >
            {confirmed
              ? busy
                ? 'Refreshing confirmed advance…'
                : 'Refresh confirmed advance status'
              : bankMode
                ? busy
                  ? 'Opening bank-record order…'
                  : 'Create or open order for direct bank records'
                : busy
                  ? 'Confirming advance…'
                  : `${lockedMethod ? 'Retry original' : 'Confirm'} simulated advance ${money(summary?.advanceDueMinor)}${selection ? ` · ${selection.toUpperCase()}` : ''}`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
