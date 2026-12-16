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
import { Field, FieldLabel } from '@/i18n/field';
import { APP_CONFIG } from '@/lib/constants';
import { checkoutMoney } from '@/features/checkout/price-format';
import {
  advanceReviewFingerprint,
  advanceReviewIssue,
  type AdvanceReviewSummary,
} from '../advance-review';
import type { OrderPaymentRecord, PaymentMethodType } from '@/types/payment';
import {
  useWorkflowError,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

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
  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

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
        className="max-h-[90dvh] overflow-y-auto rounded-xl break-words [&_button]:h-auto [&_button]:min-h-11 [&_button]:max-w-full [&_button]:min-w-11 [&_button]:whitespace-normal [&>*]:min-w-0"
      >
        <DialogHeader className="pr-8 text-left">
          <DialogTitle>
            {bankMode ? vt('m59e943aa77a7') : vt('m855ab5fb9aa4')}
          </DialogTitle>
          <DialogDescription className="break-words">
            {contextLabel}
          </DialogDescription>
        </DialogHeader>
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          {bankMode
            ? vt('m8e38277a61d9')
            : APP_CONFIG.simulatedPaymentDisclaimer}
        </p>
        <dl
          aria-label={vt('mfbf67d72074c')}
          className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-x-3 gap-y-3 rounded-xl border border-[#D7E4DC] bg-[#F6FAF7] p-4 [&>dd]:text-right [&>dd]:font-medium [&>dd]:break-words [&>dd]:tabular-nums [&>dt]:text-[#475D50]"
        >
          <dt>{vt('mea23cbcd508e')}</dt>
          <dd>{money(summary?.goodsSubtotalMinor)}</dd>
          <dt>{vt('m8d7d54105c3f')}</dt>
          <dd>{money(summary?.freightTotalMinor)}</dd>
          <dt className="border-t border-[#D7E4DC] pt-3 font-semibold">
            {vt('mc9b3c38247f7')}{' '}
          </dt>
          <dd className="border-t border-[#D7E4DC] pt-3">
            {money(summary?.totalMinor)}
          </dd>
          {!bankMode && (
            <>
              <dt className="border-t border-[#D7E4DC] pt-3 font-semibold">
                {vt('mc7b81cc9d253')}{' '}
              </dt>
              <dd className="border-t border-[#D7E4DC] pt-3 text-xl text-[#104426]">
                {money(summary?.advanceDueMinor)}
              </dd>
              <dt>{vt('m96af269b01a7')}</dt>
              <dd>
                {!issue
                  ? money(
                      (
                        BigInt(summary!.totalMinor!) -
                        BigInt(summary!.advanceDueMinor!)
                      ).toString(),
                    )
                  : vt('mca1844969742')}
              </dd>
            </>
          )}
        </dl>
        {!bankMode && (
          <p>
            {summary?.advanceSchedule === 'UPFRONT_20_TOTAL'
              ? vt('m97cfea345e3c')
              : vt('ma556b2eeb4c9')}{' '}
            {vt('mfb24f401896d')}
          </p>
        )}
        {children}
        {confirmed ? (
          <div role="status">
            {vt('me8d9ac1d6184')}{' '}
            {money(confirmed.amountMinor ?? summary?.advanceDueMinor)} ·{' '}
            {confirmed.method.toUpperCase()} · {confirmed.transactionReference}
            {vt('m21ef5236de1d')}
          </div>
        ) : (
          <>
            {!bankMode && (
              <label className="grid gap-2" htmlFor={`${id}-method`}>
                {vt('m7d0818f4ecd4')}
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
                  <option value="">{vt('m5eb951fd4286')}</option>
                  <option value="upi">{vt('mdb92f4b052f4')}</option>
                  <option value="neft">{vt('me9b1ade66d32')}</option>
                  <option value="rtgs">{vt('md69b16104f3f')}</option>
                </select>
              </label>
            )}
            {lockedMethod && (
              <p role="status">
                {vt('ma1cd235562cf')} {lockedMethod.toUpperCase()}{' '}
                {vt('mee6454897855')}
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
                {bankMode ? vt('mafbb5d7d8cb4') : vt('m4dbb1e21ba42')}
              </FieldLabel>
            </Field>
          </>
        )}
        {issue && !confirmed && <p role="alert">{issue}</p>}
        {error && <p role="alert">{workflowError(error)}</p>}
        <p id={`${id}-help`}>
          {confirmed
            ? vt('m8b1553b82651')
            : approved !== consent
              ? vt('m181a7f6a4a85')
              : !bankMode && !selection
                ? vt('m9ca3200b78aa')
                : vt('m9f5507370913')}
        </p>
        <div className="flex flex-wrap gap-2 border-t border-[#D7E4DC] pt-4">
          <Button
            variant="outline"
            className="min-h-11"
            disabled={busy}
            onClick={() => changeOpen(false)}
          >
            {vt('m19766ed6ccb2')}
          </Button>
          {onRefresh && (
            <Button
              variant="outline"
              className="min-h-11"
              disabled={busy}
              onClick={() => {
                setApproved('');
                onRefresh();
              }}
            >
              {vt('ma6544a902c0b')}
            </Button>
          )}
          <Button
            className="h-auto min-h-11 w-full max-w-full whitespace-normal sm:w-auto"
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
                ? vt('mc8b6323caec3')
                : vt('m1d7db5ff35bc')
              : bankMode
                ? busy
                  ? vt('mf5536b44968d')
                  : vt('m737dd76ce60c')
                : busy
                  ? vt('md9766ca37d82')
                  : vt('mf420553e6fae', {
                      v0: lockedMethod
                        ? vt('m7c3618b7c1da')
                        : vt('meebdd24a77d9'),
                      v1: money(summary?.advanceDueMinor),
                      v2: selection ? ` · ${selection.toUpperCase()}` : '',
                    })}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
